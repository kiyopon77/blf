-- HOLDs now remain active until their sale is completed or cancelled.
ALTER TABLE floor_holds ALTER COLUMN expires_at DROP NOT NULL;

UPDATE floor_holds
SET expires_at = NULL
WHERE status = 'ACTIVE';

UPDATE floors
SET hold_expires_at = NULL;

DROP INDEX IF EXISTS idx_floor_holds_expiry;
