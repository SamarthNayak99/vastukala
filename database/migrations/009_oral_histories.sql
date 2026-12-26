CREATE TABLE IF NOT EXISTS oral_histories (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 site_id integer NOT NULL REFERENCES sites(id) ON DELETE RESTRICT,
 title text NOT NULL CHECK (length(title) BETWEEN 3 AND 140),
 speaker text NOT NULL CHECK (length(speaker) BETWEEN 1 AND 80),
 role text NOT NULL CHECK (role IN ('Resident','Artisan','Historian','Other')),
 language text NOT NULL CHECK (length(language) BETWEEN 2 AND 3),
 transcript text NOT NULL CHECK (length(transcript) BETWEEN 20 AND 6000),
 translations jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(translations) = 'object'),
 voice bytea,
 voice_consent boolean NOT NULL,
 consent_at timestamptz NOT NULL DEFAULT now(),
 withdrawal_hash text NOT NULL UNIQUE,
 published_at timestamptz,
 revision integer NOT NULL DEFAULT 1,
 CHECK (voice_consent = (voice IS NOT NULL)),
 CHECK (voice IS NULL OR (octet_length(voice) BETWEEN 2 AND 1280000 AND octet_length(voice)%2 = 0))
);
CREATE INDEX IF NOT EXISTS oral_histories_published ON oral_histories (site_id,id DESC) WHERE published_at IS NOT NULL;
