BEGIN;

ALTER TABLE brokers ADD COLUMN IF NOT EXISTS pan_encrypted TEXT;
ALTER TABLE brokers ADD COLUMN IF NOT EXISTS pan_hash VARCHAR(64);
ALTER TABLE brokers ADD COLUMN IF NOT EXISTS aadhaar_encrypted TEXT;
ALTER TABLE brokers ADD COLUMN IF NOT EXISTS aadhaar_hash VARCHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS uq_brokers_pan_hash ON brokers (pan_hash) WHERE pan_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_brokers_aadhaar_hash ON brokers (aadhaar_hash) WHERE aadhaar_hash IS NOT NULL;

ALTER TABLE customers ADD COLUMN IF NOT EXISTS pan_encrypted TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS pan_hash VARCHAR(64);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS aadhaar_encrypted TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS aadhaar_hash VARCHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS uq_customers_pan_hash ON customers (pan_hash) WHERE pan_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_customers_aadhaar_hash ON customers (aadhaar_hash) WHERE aadhaar_hash IS NOT NULL;

COMMIT;
