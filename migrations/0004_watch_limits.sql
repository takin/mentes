-- Viewing time per profile. Counting happens in src/lib/server/watch.ts.
ALTER TABLE profiles ADD COLUMN watch_limit INTEGER;                    -- minutes; NULL = unlimited
ALTER TABLE profiles ADD COLUMN cooldown INTEGER;                       -- minutes on standby before the time resets
ALTER TABLE profiles ADD COLUMN watched_ms INTEGER NOT NULL DEFAULT 0;  -- playing time used since the last reset
ALTER TABLE profiles ADD COLUMN reported_at INTEGER;                    -- epoch ms of the last playing time report
ALTER TABLE profiles ADD COLUMN time_up_at INTEGER;                     -- epoch ms the limit was reached; NULL = time left
