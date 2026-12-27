-- Videos and playlists the parent picked by hand from a YouTube search.
-- Their channels get a row with active = 0: never synced, not listed in Manage.
CREATE TABLE picks (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	kind TEXT NOT NULL CHECK (kind IN ('video', 'playlist')),
	youtube_id TEXT NOT NULL UNIQUE,
	title TEXT NOT NULL,
	channel_name TEXT NOT NULL,
	thumbnail TEXT NOT NULL,
	category_id INTEGER NOT NULL REFERENCES categories(id),
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- NULL = came in through a channel sync.
ALTER TABLE videos ADD COLUMN pick_id INTEGER REFERENCES picks(id) ON DELETE CASCADE;
CREATE INDEX videos_pick ON videos (pick_id);
