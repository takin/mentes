-- 1 = every profile may watch, including ones added later. 0 = only those in profile_categories.
ALTER TABLE categories ADD COLUMN everyone INTEGER NOT NULL DEFAULT 0;
