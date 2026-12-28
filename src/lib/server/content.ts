// All content queries go through here so every one is scoped to the profile's allowed categories.
import { FRESH_MS } from '#lib/format';
import { SHUFFLE_PRIME } from '#lib/shuffle';
import type { Category, Profile, VideoCard } from './types';

type Scope = { sql: string; params: (string | number)[] };

/** SQL fragment restricting videos (aliased `v`) to what `profile` may see. */
function scope(profile: Profile): Scope {
	if (profile.is_admin) return { sql: `v.status = 'approved'`, params: [] };
	return {
		sql: `v.status = 'approved' AND v.category_id IN (
			SELECT category_id FROM profile_categories WHERE profile_id = ? UNION SELECT id FROM categories WHERE everyone = 1)`,
		params: [profile.id]
	};
}

const CARD_COLS = `v.id, v.title, v.thumbnail, v.duration, v.published_at, v.category_id, v.channel_id, c.name AS channel_name`;

export async function allowedCategories(db: D1Database, profile: Profile): Promise<Category[]> {
	const sql = profile.is_admin
		? `SELECT * FROM categories ORDER BY sort, name`
		: `SELECT c.* FROM categories c WHERE c.everyone = 1
		   OR c.id IN (SELECT category_id FROM profile_categories WHERE profile_id = ?) ORDER BY c.sort, c.name`;
	const stmt = db.prepare(sql);
	const res = await (profile.is_admin ? stmt : stmt.bind(profile.id)).all<Category>();
	return res.results;
}

// SQLite's random() can't be seeded, so scramble the row number instead: x³ + seed²·x modulo a prime.
const X = `((v.rowid + r.seed) % ${SHUFFLE_PRIME})`;
const SHUFFLED = `(${X} * ${X} % ${SHUFFLE_PRIME} + r.seed * r.seed % ${SHUFFLE_PRIME}) * ${X} % ${SHUFFLE_PRIME}, v.rowid`;

/** A category's videos in a random order that is the same for the same seed. */
export async function shuffledByCategory(
	db: D1Database,
	profile: Profile,
	categoryId: number,
	seed: number,
	limit = 20,
	offset = 0
): Promise<VideoCard[]> {
	const s = scope(profile);
	const res = await db
		.prepare(
			`SELECT ${CARD_COLS} FROM (SELECT CAST(? AS INTEGER) AS seed) r, videos v JOIN channels c ON c.id = v.channel_id
			 WHERE ${s.sql} AND v.category_id = ? ORDER BY ${SHUFFLED} LIMIT ? OFFSET ?`
		)
		.bind(seed, ...s.params, categoryId, limit, offset)
		.all<VideoCard>();
	return res.results;
}

/** Recently published videos from all of the profile's categories, newest first. */
export async function newVideos(db: D1Database, profile: Profile, limit = 20): Promise<VideoCard[]> {
	const s = scope(profile);
	const res = await db
		.prepare(
			`SELECT ${CARD_COLS} FROM videos v JOIN channels c ON c.id = v.channel_id
			 WHERE ${s.sql} AND v.published_at > ? ORDER BY v.published_at DESC LIMIT ?`
		)
		// YouTube's dates have no milliseconds, which only matters within the oldest second.
		.bind(...s.params, new Date(Date.now() - FRESH_MS).toISOString(), limit)
		.all<VideoCard>();
	return res.results;
}

export async function getVideo(db: D1Database, profile: Profile, id: string) {
	const s = scope(profile);
	return db
		.prepare(
			`SELECT ${CARD_COLS}, v.description, cat.name AS category_name, cat.slug AS category_slug
			 FROM videos v JOIN channels c ON c.id = v.channel_id JOIN categories cat ON cat.id = v.category_id
			 WHERE ${s.sql} AND v.id = ?`
		)
		.bind(...s.params, id)
		.first<VideoCard & { description: string; category_name: string; category_slug: string }>();
}

export async function relatedVideos(db: D1Database, profile: Profile, video: VideoCard, limit = 20) {
	const s = scope(profile);
	const res = await db
		.prepare(
			`SELECT ${CARD_COLS} FROM videos v JOIN channels c ON c.id = v.channel_id
			 WHERE ${s.sql} AND v.category_id = ? AND v.id != ?
			 ORDER BY (v.channel_id = ?) DESC, v.published_at DESC LIMIT ?`
		)
		.bind(...s.params, video.category_id, video.id, video.channel_id, limit)
		.all<VideoCard>();
	return res.results;
}

export async function continueWatching(db: D1Database, profile: Profile, limit = 20) {
	const s = scope(profile);
	const res = await db
		.prepare(
			`SELECT ${CARD_COLS}, h.position FROM history h
			 JOIN videos v ON v.id = h.video_id JOIN channels c ON c.id = v.channel_id
			 WHERE h.profile_id = ? AND ${s.sql} AND h.position > 5 AND h.position < v.duration - 30
			 ORDER BY h.watched_at DESC LIMIT ?`
		)
		.bind(profile.id, ...s.params, limit)
		.all<VideoCard>();
	return res.results;
}

export async function progressFor(db: D1Database, profileId: number, videoIds: string[]) {
	if (!videoIds.length) return new Map<string, number>();
	// One JSON parameter: D1 allows at most 100 per query, and the home page can show more videos than that.
	const res = await db
		.prepare(`SELECT video_id, position FROM history WHERE profile_id = ? AND video_id IN (SELECT value FROM json_each(?))`)
		.bind(profileId, JSON.stringify(videoIds))
		.all<{ video_id: string; position: number }>();
	return new Map(res.results.map((r) => [r.video_id, r.position]));
}

/** Turns free text into a safe FTS5 prefix query, or null if nothing searchable. */
export function toFtsQuery(input: string): string | null {
	const tokens = input.match(/[\p{L}\p{N}]+/gu)?.slice(0, 8);
	return tokens?.length ? tokens.map((t) => `"${t}"*`).join(' ') : null;
}

export async function searchVideos(db: D1Database, profile: Profile, q: string, limit = 48) {
	const fts = toFtsQuery(q);
	if (!fts) return [];
	const s = scope(profile);
	const res = await db
		.prepare(
			`SELECT ${CARD_COLS} FROM videos_fts f
			 JOIN videos v ON v.rowid = f.rowid JOIN channels c ON c.id = v.channel_id
			 WHERE videos_fts MATCH ? AND ${s.sql} ORDER BY rank LIMIT ?`
		)
		.bind(fts, ...s.params, limit)
		.all<VideoCard>();
	return res.results;
}

/** The profile's lists. `has` says whether `videoId` is already in each one. */
export async function playlistsFor(db: D1Database, profileId: number, videoId = '') {
	const res = await db
		.prepare(
			`SELECT p.id, p.name,
			   EXISTS (SELECT 1 FROM playlist_items pi WHERE pi.playlist_id = p.id AND pi.video_id = ?) AS has
			 FROM playlists p WHERE p.profile_id = ? ORDER BY p.name`
		)
		.bind(videoId, profileId)
		.all<{ id: number; name: string; has: number }>();
	return res.results;
}

export async function playlistVideos(db: D1Database, profile: Profile, playlistId: number) {
	const s = scope(profile);
	const res = await db
		.prepare(
			`SELECT ${CARD_COLS} FROM playlist_items pi
			 JOIN playlists p ON p.id = pi.playlist_id AND p.profile_id = ?
			 JOIN videos v ON v.id = pi.video_id JOIN channels c ON c.id = v.channel_id
			 WHERE pi.playlist_id = ? AND ${s.sql} ORDER BY pi.added_at DESC`
		)
		.bind(profile.id, playlistId, ...s.params)
		.all<VideoCard>();
	return res.results;
}
