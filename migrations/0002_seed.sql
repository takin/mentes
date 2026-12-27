INSERT INTO categories (slug, name, sort, min_duration, max_duration, language) VALUES
	('science-for-kids', 'Science for Kids', 1, 120, 3600, 'en'),
	('programming', 'Programming', 2, 180, NULL, NULL);

INSERT INTO profiles (name, avatar, is_kid, is_admin) VALUES
	('Parent', '#e50914', 0, 1),
	('Wife', '#8e44ad', 0, 0),
	('Kids', '#f5b301', 1, 0);

-- Wife sees everything; Kids only see Science for Kids. Parent is admin and sees all categories.
INSERT INTO profile_categories (profile_id, category_id)
	SELECT p.id, c.id FROM profiles p, categories c WHERE p.name = 'Wife';
INSERT INTO profile_categories (profile_id, category_id)
	SELECT p.id, c.id FROM profiles p, categories c WHERE p.name = 'Kids' AND c.slug = 'science-for-kids';
