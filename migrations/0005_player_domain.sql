-- player_domain was unused and still had its old default everywhere. Start every profile on the player
-- that works with youtube.com blocked; Manage > Profiles turns on the regular one for YouTube Premium.
UPDATE profiles SET player_domain = 'www.youtube-nocookie.com';
