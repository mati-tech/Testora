-- T-08: shared PostgreSQL-backed throttling for registration and login.
-- Bucket identifiers are one-way hashes; raw email addresses and IP addresses are not stored.
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket_hash TEXT PRIMARY KEY CHECK (bucket_hash ~ '^[a-f0-9]{64}$'),
  window_started_at TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL CHECK (request_count > 0),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_rate_limits_expires
  ON auth_rate_limits (expires_at);
