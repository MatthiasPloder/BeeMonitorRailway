/**
 * routes/hives.js – REST API for hive data
 *
 * Mounted at /api/hives in app.js.
 *
 * Endpoints
 * ---------
 * GET /api/hives                        – list all hives with latest measurement
 * GET /api/hives/:id/latest             – latest measurement for a hive
 * GET /api/hives/:id/data               – historical measurements (with pagination)
 * GET /api/hives/:id/daily              – daily aggregates (avg weight, min/max temp…)
 * GET /api/hives/:id/weight-delta       – weight change per hour/day (trend analysis)
 */

'use strict';

const { Router } = require('express');
const db         = require('../db');

const router = Router();

// ------------------------------------------------------------------ helpers --

/** Parse an ISO date string; return null if invalid. */
function parseDate(str) {
  if (!str) return null;
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

/** Clamp a number between min and max. */
function clamp(value, min, max) {
  return Math.min(Math.max(Number(value) || min, min), max);
}

/** Send a 400 JSON error. */
function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

// -------------------------------------------------------- GET /api/hives ----
/**
 * Returns all known hives joined with their most recent measurement.
 * Hives with no data yet still appear (all sensor fields will be null).
 */
router.get('/', async (_req, res, next) => {
  try {
    const result = await db.query(`
      SELECT
        h.id,
        h.name,
        h.location,
        h.created_at,
        latest.timestamp,
        latest.weight,
        latest.temp_inside,
        latest.temp_outside,
        latest.battery_voltage,
        latest.battery_pct
      FROM hives h
      LEFT JOIN LATERAL (
        SELECT *
        FROM hive_data d
        WHERE d.hive_id = h.id
        ORDER BY d.timestamp DESC
        LIMIT 1
      ) latest ON TRUE
      ORDER BY h.id
    `);

    res.json({ hives: result.rows });
  } catch (err) {
    next(err);
  }
});

// ------------------------------------------------- GET /api/hives/:id/latest
/**
 * Returns the single most recent measurement for a specific hive.
 */
router.get('/:id/latest', async (req, res, next) => {
  const { id } = req.params;

  try {
    const result = await db.query(
      `SELECT
         hive_id, timestamp, weight,
         temp_inside, temp_outside,
         battery_voltage, battery_pct
       FROM hive_data
       WHERE hive_id = $1
       ORDER BY timestamp DESC
       LIMIT 1`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: `No data found for hive "${id}"` });
    }

    res.json({ data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// --------------------------------------------------- GET /api/hives/:id/data
/**
 * Returns historical measurements for a hive.
 *
 * Query params:
 *   from    – ISO datetime (inclusive lower bound)
 *   to      – ISO datetime (inclusive upper bound)
 *   limit   – max rows to return (default 500, max 5000)
 */
router.get('/:id/data', async (req, res, next) => {
  const { id }    = req.params;
  const { from, to, limit: limitParam } = req.query;

  const limit = clamp(limitParam ?? 500, 1, 5000);
  const from_date = parseDate(from);
  const to_date   = parseDate(to);

  // Build dynamic WHERE clauses
  const conditions = ['hive_id = $1'];
  const params     = [id];

  if (from_date) {
    params.push(from_date);
    conditions.push(`timestamp >= $${params.length}`);
  }
  if (to_date) {
    params.push(to_date);
    conditions.push(`timestamp <= $${params.length}`);
  }

  params.push(limit);
  const limitPlaceholder = `$${params.length}`;

  const sql = `
    SELECT
      hive_id, timestamp, weight,
      temp_inside, temp_outside,
      battery_voltage, battery_pct
    FROM hive_data
    WHERE ${conditions.join(' AND ')}
    ORDER BY timestamp DESC
    LIMIT ${limitPlaceholder}
  `;

  try {
    const result = await db.query(sql, params);
    res.json({
      hive_id: id,
      count:   result.rowCount,
      data:    result.rows,
    });
  } catch (err) {
    next(err);
  }
});

// -------------------------------------------------- GET /api/hives/:id/daily
/**
 * Returns daily aggregated statistics.
 *
 * Query params:
 *   from  – ISO date  (default: `days` ago)
 *   to    – ISO date  (default: today)
 *   days  – shortcut: last N days (default 30, ignored when from/to provided)
 */
router.get('/:id/daily', async (req, res, next) => {
  const { id }                       = req.params;
  const { from, to, days: daysParam } = req.query;

  const days     = clamp(daysParam ?? 30, 1, 365);
  const from_date = parseDate(from) ?? new Date(Date.now() - days * 86400000);
  const to_date   = parseDate(to)   ?? new Date();

  try {
    const result = await db.query(
      `SELECT
         DATE_TRUNC('day', timestamp AT TIME ZONE 'UTC') AS day,
         COUNT(*)                              AS measurements,
         ROUND(AVG(weight)::numeric, 3)        AS avg_weight,
         ROUND(MIN(weight)::numeric, 3)        AS min_weight,
         ROUND(MAX(weight)::numeric, 3)        AS max_weight,
         ROUND(AVG(temp_inside)::numeric, 2)   AS avg_temp_inside,
         ROUND(MIN(temp_inside)::numeric, 2)   AS min_temp_inside,
         ROUND(MAX(temp_inside)::numeric, 2)   AS max_temp_inside,
         ROUND(AVG(temp_outside)::numeric, 2)  AS avg_temp_outside,
         ROUND(MIN(temp_outside)::numeric, 2)  AS min_temp_outside,
         ROUND(MAX(temp_outside)::numeric, 2)  AS max_temp_outside,
         ROUND(AVG(battery_voltage)::numeric, 3) AS avg_battery_voltage,
         ROUND(AVG(battery_pct)::numeric, 1)   AS avg_battery_pct
       FROM hive_data
       WHERE hive_id = $1
         AND timestamp >= $2
         AND timestamp <= $3
       GROUP BY day
       ORDER BY day DESC`,
      [id, from_date, to_date]
    );

    res.json({
      hive_id:  id,
      from:     from_date.toISOString(),
      to:       to_date.toISOString(),
      count:    result.rowCount,
      data:     result.rows,
    });
  } catch (err) {
    next(err);
  }
});

// ----------------------------------------------- GET /api/hives/:id/weight-delta
/**
 * Returns weight change (delta) between consecutive measurements.
 * Useful for detecting foraging activity and swarm events.
 *
 * Query params:
 *   from  – ISO datetime
 *   to    – ISO datetime
 *   granularity – 'hour' | 'day' (default: 'hour')
 *
 * The delta is the difference between the first and last weight
 * reading within each time bucket.
 */
router.get('/:id/weight-delta', async (req, res, next) => {
  const { id }                              = req.params;
  const { from, to, granularity = 'hour' } = req.query;

  // Validate granularity to prevent SQL injection
  const allowed = ['hour', 'day'];
  if (!allowed.includes(granularity)) {
    return badRequest(res, `granularity must be one of: ${allowed.join(', ')}`);
  }

  const from_date = parseDate(from) ?? new Date(Date.now() - 7 * 86400000);
  const to_date   = parseDate(to)   ?? new Date();

  try {
    const result = await db.query(
      `SELECT
         DATE_TRUNC($1, timestamp AT TIME ZONE 'UTC') AS bucket,
         COUNT(*)                                      AS measurements,
         ROUND(MIN(weight)::numeric, 3)                AS weight_start,
         ROUND(MAX(weight)::numeric, 3)                AS weight_end,
         ROUND((
           (LAST_VALUE(weight) OVER w) -
           (FIRST_VALUE(weight) OVER w)
         )::numeric, 3)                                AS weight_delta,
         ROUND(AVG(weight)::numeric, 3)                AS avg_weight
       FROM hive_data
       WHERE hive_id = $2
         AND timestamp >= $3
         AND timestamp <= $4
         AND weight IS NOT NULL
       WINDOW w AS (
         PARTITION BY DATE_TRUNC($1, timestamp AT TIME ZONE 'UTC')
         ORDER BY timestamp
         ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
       )
       GROUP BY bucket, weight_delta
       ORDER BY bucket DESC`,
      [granularity, id, from_date, to_date]
    );

    // Deduplicate rows (WINDOW function may produce one row per observation)
    const seen    = new Set();
    const deduped = result.rows.filter((row) => {
      const key = row.bucket.toISOString();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    res.json({
      hive_id:     id,
      granularity,
      from:        from_date.toISOString(),
      to:          to_date.toISOString(),
      count:       deduped.length,
      data:        deduped,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
