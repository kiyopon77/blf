-- Metadata required by the Inventory Sheet UI.
-- This migration is additive and safe for existing rows.
ALTER TABLE plots
ADD COLUMN IF NOT EXISTS plc VARCHAR(100);

ALTER TABLE floors
ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMP;

ALTER TABLE floors
ADD COLUMN IF NOT EXISTS roof_rights_info VARCHAR(255);

