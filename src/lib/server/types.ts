export type Profile = {
	id: number;
	name: string;
	avatar: string;
	is_kid: number;
	is_admin: number;
	watch_limit: number | null;
	cooldown: number | null;
	watched_ms: number;
	reported_at: number | null;
	time_up_at: number | null;
};

export type Category = {
	id: number;
	slug: string;
	name: string;
	sort: number;
	min_duration: number;
	max_duration: number | null;
	blocklist: string;
	language: string | null;
	require_made_for_kids: number;
};

export type Channel = {
	id: number;
	youtube_id: string;
	name: string;
	thumbnail: string | null;
	category_id: number;
	uploads_playlist_id: string;
	active: number;
	last_synced_at: string | null;
	last_error: string | null;
};

export type VideoCard = {
	id: string;
	title: string;
	thumbnail: string;
	duration: number;
	published_at: string;
	category_id: number;
	channel_id: number;
	channel_name: string;
	position?: number | null;
};

/** A video or playlist added by hand from a YouTube search. */
export type Pick = {
	id: number;
	kind: 'video' | 'playlist';
	youtube_id: string;
	title: string;
	channel_name: string;
	thumbnail: string;
	category_id: number;
};
