-- AB&BP Online — Cloudflare D1 replay storage schema
-- No automatic expiration is configured; rows stay until manually deleted.
CREATE TABLE IF NOT EXISTS replays (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  game_version TEXT NOT NULL,
  replay_data TEXT NOT NULL
);
