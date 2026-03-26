/**
 * index.js – Application entry point
 *
 * Startup sequence:
 *  1. Load environment variables from .env
 *  2. Initialise the database (create tables/indexes if absent)
 *  3. Start the MQTT subscriber
 *  4. Start the Express HTTP server
 *
 * Graceful shutdown is handled on SIGTERM / SIGINT.
 */

'use strict';

// Load .env before any other module reads process.env
require('dotenv').config();

const app            = require('./app');
const db             = require('./db');
const mqttSubscriber = require('./mqtt-subscriber');

const PORT = parseInt(process.env.PORT || '3001', 10);

// ------------------------------------------------------------------ startup --

async function main() {
  console.log('=== BeeMonitor Backend ===');

  // 1. Initialise database schema
  console.log('[Startup] Initialising database schema…');
  try {
    await db.initSchema();
  } catch (err) {
    console.error('[Startup] FATAL: Could not initialise database:', err.message);
    console.error('           Make sure PostgreSQL is running and credentials are correct.');
    process.exit(1);
  }

  // 2. Start MQTT subscriber
  console.log('[Startup] Starting MQTT subscriber…');
  try {
    mqttSubscriber.start();
  } catch (err) {
    // MQTT errors are not fatal – the HTTP API can still serve cached data
    console.error('[Startup] MQTT subscriber failed to start:', err.message);
  }

  // 3. Start Express server
  const server = app.listen(PORT, () => {
    console.log(`[Startup] HTTP server listening on http://localhost:${PORT}`);
    console.log(`[Startup] Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log('[Startup] Ready.');
  });

  // ---------------------------------------------------------------- shutdown --

  let isShuttingDown = false;

  async function shutdown(signal) {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`\n[Shutdown] ${signal} received – shutting down gracefully…`);

    // Stop accepting new HTTP connections
    server.close(() => {
      console.log('[Shutdown] HTTP server closed.');
    });

    // Disconnect MQTT
    mqttSubscriber.stop();

    // Close database pool
    try {
      await db.pool.end();
      console.log('[Shutdown] Database pool closed.');
    } catch (err) {
      console.error('[Shutdown] Error closing DB pool:', err.message);
    }

    console.log('[Shutdown] Done.');
    process.exit(0);
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));

  // Catch unhandled promise rejections so the process doesn't silently fail
  process.on('unhandledRejection', (reason) => {
    console.error('[Process] Unhandled rejection:', reason);
  });

  process.on('uncaughtException', (err) => {
    console.error('[Process] Uncaught exception:', err);
    shutdown('uncaughtException');
  });
}

main();
