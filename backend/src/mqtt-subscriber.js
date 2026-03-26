/**
 * mqtt-subscriber.js – MQTT client for BeeMonitor
 *
 * Connects to the configured broker, subscribes to beemonitor/+/data,
 * parses and validates incoming JSON payloads, and persists them to
 * PostgreSQL via the shared db module.
 *
 * Reconnection is handled automatically by the mqtt library (reconnectPeriod).
 */

'use strict';

const mqtt = require('mqtt');
const db   = require('./db');

// ------------------------------------------------------------------ config --

const BROKER       = process.env.MQTT_BROKER || 'mqtt://broker.hivemq.com:1883';
const TOPIC        = process.env.MQTT_TOPIC  || 'beemonitor/+/data';
const CLIENT_ID    = `beemonitor-backend-${process.pid}`;

// ------------------------------------------------------------------ helpers --

/**
 * Validate an incoming payload object.
 * Returns { valid: true } or { valid: false, reason: string }.
 *
 * Expected payload shape (from SPECS.md):
 * {
 *   hive_id:      string   (required)
 *   timestamp:    number   (Unix epoch seconds, required)
 *   weight:       float    (kg)
 *   temp_inside:  float    (°C)
 *   temp_outside: float    (°C)
 *   battery:      float    (V)  – stored as battery_voltage
 *   battery_pct:  integer  (%)
 * }
 */
function validatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, reason: 'Payload is not an object' };
  }
  if (!payload.hive_id || typeof payload.hive_id !== 'string') {
    return { valid: false, reason: 'Missing or invalid hive_id' };
  }
  if (!payload.timestamp || typeof payload.timestamp !== 'number') {
    return { valid: false, reason: 'Missing or invalid timestamp' };
  }
  return { valid: true };
}

/**
 * Upsert the hive into the hives registry table so it appears in /api/hives
 * even if no metadata was ever registered manually.
 */
async function ensureHiveExists(hiveId) {
  await db.query(
    `INSERT INTO hives (id) VALUES ($1) ON CONFLICT (id) DO NOTHING`,
    [hiveId]
  );
}

/**
 * Persist one measurement row.
 */
async function saveMeasurement(payload) {
  const {
    hive_id,
    timestamp,
    weight       = null,
    temp_inside  = null,
    temp_outside = null,
    battery      = null,   // field name in the device payload
    battery_pct  = null,
  } = payload;

  // Convert Unix epoch (seconds) to a JS Date for PostgreSQL TIMESTAMPTZ
  const ts = new Date(timestamp * 1000);

  await db.query(
    `INSERT INTO hive_data
       (hive_id, timestamp, weight, temp_inside, temp_outside, battery_voltage, battery_pct)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [hive_id, ts, weight, temp_inside, temp_outside, battery, battery_pct]
  );
}

// --------------------------------------------------------- MQTT client setup --

let client = null;

function start() {
  console.log(`[MQTT] Connecting to ${BROKER}  (topic: ${TOPIC})`);

  client = mqtt.connect(BROKER, {
    clientId:        CLIENT_ID,
    clean:           true,
    reconnectPeriod: 5000,   // ms between reconnect attempts
    connectTimeout:  15000,
  });

  // ---- connected -------------------------------------------------------
  client.on('connect', () => {
    console.log(`[MQTT] Connected. Subscribing to "${TOPIC}"…`);
    client.subscribe(TOPIC, { qos: 1 }, (err) => {
      if (err) {
        console.error('[MQTT] Subscription error:', err.message);
      } else {
        console.log(`[MQTT] Subscribed to "${TOPIC}"`);
      }
    });
  });

  // ---- incoming message ------------------------------------------------
  client.on('message', async (topic, messageBuffer) => {
    const raw = messageBuffer.toString();
    console.log(`[MQTT] Message on "${topic}": ${raw.slice(0, 200)}`);

    // 1. Parse JSON
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch (err) {
      console.warn('[MQTT] Failed to parse JSON:', err.message);
      return;
    }

    // 2. Validate
    const { valid, reason } = validatePayload(payload);
    if (!valid) {
      console.warn(`[MQTT] Invalid payload: ${reason}`, payload);
      return;
    }

    // 3. Persist
    try {
      await ensureHiveExists(payload.hive_id);
      await saveMeasurement(payload);
      console.log(
        `[MQTT] Saved | hive=${payload.hive_id} ` +
        `weight=${payload.weight}kg ` +
        `t_in=${payload.temp_inside}°C ` +
        `t_out=${payload.temp_outside}°C ` +
        `bat=${payload.battery}V (${payload.battery_pct}%)`
      );
    } catch (err) {
      console.error('[MQTT] DB write error:', err.message);
    }
  });

  // ---- reconnecting ----------------------------------------------------
  client.on('reconnect', () => {
    console.log('[MQTT] Reconnecting…');
  });

  // ---- offline ---------------------------------------------------------
  client.on('offline', () => {
    console.warn('[MQTT] Client is offline.');
  });

  // ---- error -----------------------------------------------------------
  client.on('error', (err) => {
    console.error('[MQTT] Client error:', err.message);
  });

  // ---- close -----------------------------------------------------------
  client.on('close', () => {
    console.log('[MQTT] Connection closed.');
  });
}

function stop() {
  if (client) {
    client.end(true);
    client = null;
    console.log('[MQTT] Client stopped.');
  }
}

module.exports = { start, stop };
