-- BeeMonitor PostgreSQL Schema
-- Run automatically on server startup if tables don't exist

-- -------------------------------------------------------
-- hive_data: stores every MQTT measurement
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS hive_data (
    id               SERIAL PRIMARY KEY,
    hive_id          VARCHAR(50)   NOT NULL,
    timestamp        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    weight           FLOAT,
    temp_inside      FLOAT,
    temp_outside     FLOAT,
    battery_voltage  FLOAT,
    battery_pct      INT,
    created_at       TIMESTAMPTZ   DEFAULT NOW()
);

-- Index for filtering by hive
CREATE INDEX IF NOT EXISTS idx_hive_data_hive_id
    ON hive_data(hive_id);

-- Index for time-range queries
CREATE INDEX IF NOT EXISTS idx_hive_data_timestamp
    ON hive_data(timestamp);

-- Composite index for the most common query pattern: hive + ordered time
CREATE INDEX IF NOT EXISTS idx_hive_data_hive_timestamp
    ON hive_data(hive_id, timestamp DESC);

-- -------------------------------------------------------
-- hives: registry of known hives (auto-populated or manual)
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS hives (
    id         VARCHAR(50)  PRIMARY KEY,
    name       VARCHAR(100),
    location   VARCHAR(200),
    created_at TIMESTAMPTZ  DEFAULT NOW()
);
