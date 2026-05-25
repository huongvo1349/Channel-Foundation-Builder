-- Supabase Schema for Channel Foundation Builder License Server

-- Enable UUID extension if not enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Create LICENSES table
CREATE TABLE IF NOT EXISTS licenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    license_key TEXT UNIQUE NOT NULL,
    email TEXT NOT NULL,
    plan TEXT NOT NULL CHECK (plan IN ('pro', 'agency')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'expired')),
    max_devices INTEGER NOT NULL DEFAULT 1,
    expires_at TIMESTAMPTZ, -- NULL means lifetime/permanent
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index on license_key for fast lookup
CREATE INDEX IF NOT EXISTS idx_licenses_key ON licenses(license_key);

-- 2. Create LICENSE_DEVICES table
CREATE TABLE IF NOT EXISTS license_devices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    license_key TEXT NOT NULL REFERENCES licenses(license_key) ON DELETE CASCADE,
    device_id TEXT NOT NULL,
    device_name TEXT,
    activated_at TIMESTAMPTZ DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (license_key, device_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_license_devices_key ON license_devices(license_key);
CREATE INDEX IF NOT EXISTS idx_license_devices_device ON license_devices(device_id);

-- 3. Create LICENSE_EVENTS table (for logging)
CREATE TABLE IF NOT EXISTS license_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    license_key TEXT NOT NULL,
    event_type TEXT NOT NULL, -- 'created', 'activated', 'checked', 'revoked', 'expired'
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_license_events_key ON license_events(license_key);
