CREATE TABLE categories (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	slug TEXT NOT NULL UNIQUE,
	name TEXT NOT NULL,
	sort INTEGER NOT NULL DEFAULT 0,
	min_duration INTEGER NOT NULL DEFAULT 60,   -- seconds; drops Shorts
	max_duration INTEGER,                       -- seconds; NULL = no limit
	blocklist TEXT NOT NULL DEFAULT '',         -- comma separated words checked in title/description
	language TEXT,                              -- e.g. 'en'; NULL = any
	require_made_for_kids INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE channels (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	youtube_id TEXT NOT NULL UNIQUE,
	name TEXT NOT NULL,
	thumbnail TEXT,
	category_id INTEGER NOT NULL REFERENCES categories(id),
	uploads_playlist_id TEXT NOT NULL,
	active INTEGER NOT NULL DEFAULT 1,
	last_synced_at TEXT,
	last_error TEXT
);

CREATE TABLE videos (
	id TEXT PRIMARY KEY,                        -- YouTube video id
	channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
	category_id INTEGER NOT NULL REFERENCES categories(id),
	title TEXT NOT NULL,
	description TEXT NOT NULL DEFAULT '',
	thumbnail TEXT NOT NULL,
	duration INTEGER NOT NULL,
	published_at TEXT NOT NULL,
	status TEXT NOT NULL CHECK (status IN ('approved', 'rejected')),
	reject_reason TEXT,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX videos_feed ON videos (category_id, status, published_at DESC);
CREATE INDEX videos_channel ON videos (channel_id);

CREATE VIRTUAL TABLE videos_fts USING fts5(title, description, content='videos', content_rowid='rowid');
CREATE TRIGGER videos_ai AFTER INSERT ON videos BEGIN
	INSERT INTO videos_fts(rowid, title, description) VALUES (new.rowid, new.title, new.description);
END;
CREATE TRIGGER videos_ad AFTER DELETE ON videos BEGIN
	INSERT INTO videos_fts(videos_fts, rowid, title, description) VALUES ('delete', old.rowid, old.title, old.description);
END;
CREATE TRIGGER videos_au AFTER UPDATE ON videos BEGIN
	INSERT INTO videos_fts(videos_fts, rowid, title, description) VALUES ('delete', old.rowid, old.title, old.description);
	INSERT INTO videos_fts(rowid, title, description) VALUES (new.rowid, new.title, new.description);
END;

CREATE TABLE profiles (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	name TEXT NOT NULL,
	avatar TEXT NOT NULL DEFAULT '#e50914',     -- background colour of the avatar tile
	is_kid INTEGER NOT NULL DEFAULT 0,
	is_admin INTEGER NOT NULL DEFAULT 0,
	player_domain TEXT NOT NULL DEFAULT 'www.youtube.com' CHECK (player_domain IN ('www.youtube.com', 'www.youtube-nocookie.com'))
);

CREATE TABLE profile_categories (
	profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
	category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
	PRIMARY KEY (profile_id, category_id)
);

CREATE TABLE history (
	profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
	video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
	position INTEGER NOT NULL DEFAULT 0,        -- seconds
	watched_at TEXT NOT NULL DEFAULT (datetime('now')),
	PRIMARY KEY (profile_id, video_id)
);

CREATE TABLE playlists (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
	name TEXT NOT NULL
);

CREATE TABLE playlist_items (
	playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
	video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
	added_at TEXT NOT NULL DEFAULT (datetime('now')),
	PRIMARY KEY (playlist_id, video_id)
);

CREATE TABLE settings (
	key TEXT PRIMARY KEY,
	value TEXT NOT NULL
);
