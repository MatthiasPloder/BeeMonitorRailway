/**
 * app.js – Express application factory
 *
 * Configures middleware and mounts routers.
 * Exported separately from index.js so it can be imported in tests
 * without starting the server or MQTT connection.
 */

'use strict';

const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');

const hivesRouter = require('./routes/hives');

const app = express();

// ---------------------------------------------------------------- Security --
// helmet sets sensible HTTP security headers
app.use(helmet());

// ------------------------------------------------------------------- CORS ---
// Allow all origins during development; tighten in production via environment
app.use(cors({
  origin:  process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ----------------------------------------------------------------- Logging --
const logFormat = process.env.NODE_ENV === 'production' ? 'combined' : 'dev';
app.use(morgan(logFormat));

// --------------------------------------------------------------- Body parse --
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// ------------------------------------------------------------------ Routes --

// Health check – useful for Docker HEALTHCHECK and load balancer probes
app.get('/health', (_req, res) => {
  res.json({
    status:    'ok',
    service:   'beemonitor-backend',
    timestamp: new Date().toISOString(),
  });
});

// API routes
app.use('/api/hives', hivesRouter);

// 404 handler – catch unmatched routes
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ---------------------------------------------------------- Error handling --
// Must have four parameters so Express recognises it as an error handler
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[APP] Unhandled error:', err);

  const status  = err.status || err.statusCode || 500;
  const message = process.env.NODE_ENV === 'production'
    ? 'Internal server error'
    : err.message;

  res.status(status).json({ error: message });
});

module.exports = app;
