CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE devices (
    device_id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    model VARCHAR(64) NOT NULL,
    device_type VARCHAR(32) NOT NULL,
    location VARCHAR(100),
    interface VARCHAR(32),
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE sensor_weights (
    weight_id SERIAL PRIMARY KEY,
    device_id VARCHAR(32) REFERENCES devices(device_id) ON DELETE CASCADE,
    metric VARCHAR(64) NOT NULL,
    base_weight NUMERIC(5,4) NOT NULL CHECK (base_weight >= 0 AND base_weight <= 1),
    warning_threshold DOUBLE PRECISION,
    critical_threshold DOUBLE PRECISION,
    is_veto_sensor BOOLEAN DEFAULT false,
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE sensor_readings (
    reading_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    device_id VARCHAR(32) REFERENCES devices(device_id),
    measured_at TIMESTAMPTZ NOT NULL,
    metric VARCHAR(64) NOT NULL,
    value_numeric DOUBLE PRECISION,
    unit VARCHAR(16),
    raw_value INTEGER,
    quality VARCHAR(24) NOT NULL,
    source VARCHAR(32) NOT NULL
);

CREATE INDEX idx_readings_device_time ON sensor_readings (device_id, measured_at DESC);

CREATE TABLE telemetry_batches (
    batch_id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    received_at TIMESTAMPTZ DEFAULT now(),
    source_device VARCHAR(32) NOT NULL,
    protocol_version VARCHAR(16) NOT NULL,
    sequence_number BIGINT NOT NULL,
    payload_hash CHAR(64) NOT NULL,
    processing_status VARCHAR(24) DEFAULT 'processed',
    UNIQUE (source_device, sequence_number)
);

CREATE TABLE controller_states (
    state_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    recorded_at TIMESTAMPTZ DEFAULT now(),
    selected_profile VARCHAR(24) NOT NULL,
    thermal_state VARCHAR(24) NOT NULL,
    fan_command SMALLINT NOT NULL,
    buzzer_state BOOLEAN NOT NULL,
    led_state VARCHAR(16) NOT NULL
);

CREATE TABLE events (
    event_id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    device_id VARCHAR(32) REFERENCES devices(device_id) NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    event_type VARCHAR(48) NOT NULL,
    severity VARCHAR(16) NOT NULL,
    risk_score NUMERIC(5,2),
    description TEXT NOT NULL,
    payload_json JSONB,
    encrypted_audit BYTEA,
    acknowledged_at TIMESTAMPTZ NULL
);
