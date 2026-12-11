CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_expiry ON sessions (expires);

CREATE TABLE progress (
  subject TEXT PRIMARY KEY,
  snapshot TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1
);
