CREATE TABLE IF NOT EXISTS condition_photos (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 building_id integer NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
 viewpoint text NOT NULL CHECK (length(viewpoint) BETWEEN 1 AND 120),
 taken_on date NOT NULL CHECK (taken_on >= DATE '1826-01-01'),
 credit text NOT NULL CHECK (length(credit) BETWEEN 1 AND 80),
 observation text NOT NULL CHECK (length(observation) BETWEEN 3 AND 500),
 photo bytea NOT NULL CHECK (octet_length(photo) BETWEEN 1 AND 1000000),
 consent_at timestamptz NOT NULL DEFAULT now(),
 withdrawal_hash text NOT NULL UNIQUE,
 revision integer NOT NULL DEFAULT 1,
 review text CHECK (length(review) BETWEEN 3 AND 500),
 published_at timestamptz,
 CHECK (published_at IS NULL OR review IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS condition_photos_timeline
 ON condition_photos (building_id,viewpoint,taken_on,id) WHERE published_at IS NOT NULL;
