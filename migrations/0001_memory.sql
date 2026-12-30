CREATE TABLE IF NOT EXISTS events (
  seq INTEGER PRIMARY KEY,
  project TEXT NOT NULL,
  key TEXT NOT NULL,
  version INTEGER NOT NULL CHECK(version>0),
  kind TEXT NOT NULL,
  body TEXT NOT NULL,
  source TEXT NOT NULL,
  client TEXT NOT NULL,
  updated_utc TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  archived INTEGER NOT NULL CHECK(archived IN (0,1)),
  UNIQUE(project,key,version)
);
CREATE INDEX IF NOT EXISTS recent ON events(project,seq DESC);
CREATE VIEW IF NOT EXISTS latest AS SELECT * FROM events AS e WHERE NOT EXISTS
  (SELECT 1 FROM events AS newer WHERE newer.project=e.project AND newer.key=e.key AND newer.version>e.version);
