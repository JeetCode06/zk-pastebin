CREATE TABLE IF NOT EXISTS pastes (
    id text PRIMARY KEY,
    ciphertext text NOT NULL,
    iv text NOT NULL,
    burn boolean NOT NULL DEFAULT false,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pastes_expires_idx ON pastes (expires_at);
