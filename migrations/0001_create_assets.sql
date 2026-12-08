-- "My images": one row per image a shopper uploaded (lib/storage/cloudflare.ts).
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  file TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS assets_created_at ON assets (created_at DESC);
