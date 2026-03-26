/**
 * db.js – PostgreSQL connection pool
 *
 * Uses pg.Pool so connections are reused across requests and MQTT messages.
 * The exported `query` helper wraps pool.query for convenience.
 */

'use strict';

const { Pool } = require('pg');

// Build pool from environment variables (set in .env or Docker environment)
const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME     || 'beemonitor',
  user:     process.env.DB_USER     || 'beemonitor',
  password: process.env.DB_PASSWORD || 'beemonitor123',

  // Pool tuning
  max:              10,   // max simultaneous connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// Log pool-level errors (e.g., DB restart) without crashing the process
pool.on('error', (err) => {
  console.error('[DB] Unexpected pool error:', err.message);
});

/**
 * Execute a parameterised SQL query.
 *
 * @param {string}  text   – SQL with $1, $2 … placeholders
 * @param {Array}   [params] – bound parameter values
 * @returns {Promise<import('pg').QueryResult>}
 */
async function query(text, params) {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    if (process.env.NODE_ENV !== 'production') {
      console.debug(`[DB] query (${duration}ms): ${text.slice(0, 80)}`);
    }
    return result;
  } catch (err) {
    console.error('[DB] Query error:', err.message, '\nSQL:', text);
    throw err;
  }
}

/**
 * Run the schema SQL to create tables and indexes if they don't already exist.
 * Called once on server startup.
 */
async function initSchema() {
  const fs   = require('fs');
  const path = require('path');
  const sql  = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const client = await pool.connect();
  try {
    await client.query(sql);
    console.log('[DB] Schema initialised successfully.');
  } finally {
    client.release();
  }
}

module.exports = { query, initSchema, pool };
