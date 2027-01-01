-- Visitor credentials are separate from collection staff and the public DBMS Lab.
CREATE TABLE IF NOT EXISTS visitor_accounts (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 email text NOT NULL UNIQUE CHECK (email = lower(trim(email)) AND length(email) BETWEEN 3 AND 254),
 display_name text NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 70),
 bio text NOT NULL DEFAULT '' CHECK (length(bio) <= 280),
 password_hash text,
 google_subject text UNIQUE,
 recovery_hash text,
 session_version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (num_nonnulls(password_hash, google_subject) = 1),
 CHECK (password_hash IS NOT NULL OR recovery_hash IS NULL)
);

CREATE TABLE IF NOT EXISTS visitor_bookmarks (
 visitor_id integer NOT NULL REFERENCES visitor_accounts ON DELETE CASCADE,
 building_id integer NOT NULL REFERENCES buildings ON DELETE CASCADE,
 saved_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (visitor_id, building_id)
);
CREATE INDEX IF NOT EXISTS visitor_bookmarks_building ON visitor_bookmarks(building_id);
