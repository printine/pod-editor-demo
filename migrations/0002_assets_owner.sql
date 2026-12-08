-- Each "My images" entry belongs to one anonymous visitor (lib/visitor.ts).
-- Rows created before this migration have no owner and are no longer listed.
ALTER TABLE assets ADD COLUMN owner TEXT;

CREATE INDEX IF NOT EXISTS assets_owner_created_at ON assets (owner, created_at DESC);
