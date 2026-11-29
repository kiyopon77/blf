BEGIN;

ALTER TYPE user_role RENAME TO user_role_old;
CREATE TYPE user_role AS ENUM ('super_admin', 'admin', 'rm');
ALTER TABLE users ALTER COLUMN role DROP DEFAULT;
ALTER TABLE users ALTER COLUMN role TYPE user_role USING (
    CASE WHEN role::text = 'admin' THEN 'super_admin' ELSE role::text END
)::user_role;
ALTER TABLE users ALTER COLUMN role SET DEFAULT 'rm';
DROP TYPE user_role_old;

ALTER TABLE society ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS user_societies (
    user_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    society_id INT NOT NULL REFERENCES society(society_id) ON DELETE RESTRICT,
    PRIMARY KEY (user_id, society_id)
);

INSERT INTO user_societies (user_id, society_id)
SELECT user_id, society_id FROM users WHERE society_id IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE TYPE hold_status AS ENUM ('ACTIVE', 'EXPIRED', 'CONVERTED', 'CANCELLED');
CREATE TABLE floor_holds (
    hold_id SERIAL PRIMARY KEY,
    floor_id INT NOT NULL REFERENCES floors(floor_id) ON DELETE RESTRICT,
    customer_name VARCHAR(100) NOT NULL,
    broker_id INT REFERENCES brokers(broker_id) ON DELETE RESTRICT,
    created_by INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    status hold_status NOT NULL DEFAULT 'ACTIVE',
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX uq_floor_active_hold ON floor_holds(floor_id) WHERE status = 'ACTIVE';
CREATE INDEX idx_floor_holds_expiry ON floor_holds(status, expires_at);

ALTER TABLE sales ALTER COLUMN broker_id DROP NOT NULL;

COMMIT;
