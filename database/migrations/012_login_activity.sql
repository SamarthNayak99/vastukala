ALTER TABLE visitor_accounts
 ADD COLUMN IF NOT EXISTS last_login_at timestamptz,
 ADD COLUMN IF NOT EXISTS login_count integer NOT NULL DEFAULT 0;

