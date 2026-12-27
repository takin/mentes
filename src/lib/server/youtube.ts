import type { Category, Channel, Pick } from './types';

const API = 'https://www.googleapis.com/youtube/v3';

async function yt<T>(path: string, params: Record<string, string>, apiKey: string): Promise<T> {
	if (!apiKey || apiKey === 'unset') throw new Error('YOUTUBE_API_KEY is not set');
	const url = new URL(API + path);
	for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
	url.searchParams.set('key', apiKey);
	const res = await fetch(url);
	if (!res.ok) {
		const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
		// Some messages contain links, e.g. "exceeded your <a href=…>quota</a>".
		const message = (body?.error?.message ?? res.statusText).replace(/<[^>]+>/g, '');
		throw new Error(`YouTube API ${res.status}: ${message}`);
	}
	return res.json() as Promise<T>;
}

export function parseDuration(iso: string): number {
	const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso);
	if (!m) return 0;
	const [, d, h, min, s] = m.map((x) => Number(x ?? 0));
	return d * 86400 + h * 3600 + min * 60 + s;
}

/** Accepts a channel id (UC…), @handle, or a youtube.com channel / @handle URL. */
export function parseChannelInput(input: string): { id: string } | { handle: string } | null {
	const s = input.trim();
	if (/^UC[\w-]{22}$/.test(s)) return { id: s };
	const byId = /youtube\.com\/channel\/(UC[\w-]{22})/.exec(s);
	if (byId) return { id: byId[1] };
	const byHandle = /(?:youtube\.com\/)?@([\w.\-]+)/.exec(s);
	if (byHandle) return { handle: byHandle[1] };
	return null;
}

type ChannelItem = {
	id: string;
	snippet: { title: string; thumbnails?: Record<string, { url: string }> };
	contentDetails: { relatedPlaylists: { uploads: string } };
};

export async function resolveChannel(input: string, apiKey: string) {
	const parsed = parseChannelInput(input);
	if (!parsed) throw new Error('Could not read a channel id or @handle from that input');
	const params: Record<string, string> = { part: 'snippet,contentDetails' };
	if ('id' in parsed) params.id = parsed.id;
	else params.forHandle = parsed.handle;
	const data = await yt<{ items?: ChannelItem[] }>('/channels', params, apiKey);
	const item = data.items?.[0];
	if (!item) throw new Error('Channel not found');
	return {
		youtube_id: item.id,
		name: item.snippet.title,
		thumbnail: item.snippet.thumbnails?.default?.url ?? null,
		uploads_playlist_id: item.contentDetails.relatedPlaylists.uploads
	};
}

type VideoItem = {
	id: string;
	snippet: {
		channelId: string;
		channelTitle: string;
		title: string;
		description: string;
		publishedAt: string;
		liveBroadcastContent: string;
		defaultAudioLanguage?: string;
		defaultLanguage?: string;
		thumbnails: Record<string, { url: string }>;
	};
	contentDetails: { duration: string };
	status: { privacyStatus: string; embeddable: boolean; madeForKids?: boolean };
};

/** Why the video can't be played here at all, whatever the category's rules say. */
function unplayable(v: VideoItem): string | null {
	if (v.status.privacyStatus !== 'public') return 'not public';
	if (!v.status.embeddable) return 'embedding disabled';
	if (v.snippet.liveBroadcastContent !== 'none') return 'live or upcoming';
	return null;
}

/** Returns a reason the video must be rejected for this category, or null if it passes. */
export function evaluate(v: VideoItem, rules: Category): string | null {
	const blocked = unplayable(v);
	if (blocked) return blocked;
	const duration = parseDuration(v.contentDetails.duration);
	if (duration < rules.min_duration) return `shorter than ${rules.min_duration}s`;
	if (rules.max_duration && duration > rules.max_duration) return `longer than ${rules.max_duration}s`;
	if (rules.require_made_for_kids && !v.status.madeForKids) return 'not marked made for kids';
	const lang = (v.snippet.defaultAudioLanguage ?? v.snippet.defaultLanguage)?.slice(0, 2).toLowerCase();
	if (rules.language && lang && lang !== rules.language.toLowerCase()) return `language ${lang}`;
	const text = `${v.snippet.title} ${v.snippet.description}`.toLowerCase();
	for (const word of rules.blocklist.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean)) {
		if (text.includes(word)) return `blocked word "${word}"`;
	}
	return null;
}

function chunk<T>(arr: T[], n: number): T[][] {
	const out: T[][] = [];
	for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
	return out;
}

type Thumbnails = Record<string, { url: string }>;
const largest = (t: Thumbnails) => (t.maxres ?? t.standard ?? t.high ?? t.medium ?? t.default)?.url ?? '';
const smaller = (t: Thumbnails) => (t.medium ?? t.high ?? t.default)?.url ?? '';

async function playlistVideoIds(playlistId: string, maxPages: number, apiKey: string): Promise<string[]> {
	const ids: string[] = [];
	let pageToken: string | undefined;
	for (let page = 0; page < maxPages; page++) {
		const params: Record<string, string> = { part: 'contentDetails', playlistId, maxResults: '50' };
		if (pageToken) params.pageToken = pageToken;
		const data = await yt<{
			items: { contentDetails: { videoId: string } }[];
			nextPageToken?: string;
		}>('/playlistItems', params, apiKey);
		ids.push(...data.items.map((i) => i.contentDetails.videoId));
		pageToken = data.nextPageToken;
		if (!pageToken) break;
	}
	return [...new Set(ids)];
}

/** Details for up to 50 videos. Deleted and private ones are left out by YouTube. */
async function fetchVideos(ids: string[], apiKey: string): Promise<VideoItem[]> {
	if (!ids.length) return [];
	const params = { part: 'snippet,contentDetails,status', id: ids.join(',') };
	return (await yt<{ items: VideoItem[] }>('/videos', params, apiKey)).items;
}

async function withoutKnown(db: D1Database, ids: string[]): Promise<string[]> {
	const known = new Set<string>();
	for (const part of chunk(ids, 50)) {
		const res = await db
			.prepare(`SELECT id FROM videos WHERE id IN (${part.map(() => '?').join(',')})`)
			.bind(...part)
			.all<{ id: string }>();
		res.results.forEach((r) => known.add(r.id));
	}
	return ids.filter((id) => !known.has(id));
}

/** Its channel row must exist by the time this runs. `pickId` is null for videos from a channel sync. */
function insertVideo(
	db: D1Database,
	v: VideoItem,
	categoryId: number,
	reason: string | null,
	pickId: number | null,
	channelYoutubeId = v.snippet.channelId
) {
	return db
		.prepare(
			`INSERT OR IGNORE INTO videos
			 (id, channel_id, category_id, title, description, thumbnail, duration, published_at, status, reject_reason, pick_id)
			 VALUES (?, (SELECT id FROM channels WHERE youtube_id = ?), ?, ?, ?, ?, ?, ?, ?, ?, ?)`
		)
		.bind(
			v.id,
			channelYoutubeId,
			categoryId,
			v.snippet.title,
			v.snippet.description.slice(0, 2000),
			largest(v.snippet.thumbnails),
			parseDuration(v.contentDetails.duration),
			v.snippet.publishedAt,
			reason ? 'rejected' : 'approved',
			reason,
			pickId
		);
}

/** Pulls new uploads for one channel, filters them, and stores them. Returns counts. */
export async function syncChannel(
	db: D1Database,
	apiKey: string,
	channel: Channel,
	rules: Category,
	maxPages = channel.last_synced_at ? 1 : 4
) {
	try {
		const fresh = await withoutKnown(db, await playlistVideoIds(channel.uploads_playlist_id, maxPages, apiKey));
		let approved = 0;
		let rejected = 0;
		for (const part of chunk(fresh, 50)) {
			const stmts = (await fetchVideos(part, apiKey)).map((v) => {
				const reason = evaluate(v, rules);
				reason ? rejected++ : approved++;
				return insertVideo(db, v, channel.category_id, reason, null, channel.youtube_id);
			});
			if (stmts.length) await db.batch(stmts);
		}
		await db
			.prepare(`UPDATE channels SET last_synced_at = datetime('now'), last_error = NULL WHERE id = ?`)
			.bind(channel.id)
			.run();
		return { approved, rejected };
	} catch (e) {
		const message = e instanceof Error ? e.message : String(e);
		await db.prepare(`UPDATE channels SET last_error = ? WHERE id = ?`).bind(message, channel.id).run();
		throw e;
	}
}

export async function activeChannelIds(db: D1Database): Promise<number[]> {
	const res = await db.prepare(`SELECT id FROM channels WHERE active = 1 ORDER BY id`).all<{ id: number }>();
	return res.results.map((r) => r.id);
}

/** Syncs one channel by id with its category's rules. Returns null if the channel is gone or inactive. */
export async function syncChannelById(db: D1Database, apiKey: string, id: number) {
	const channel = await db.prepare(`SELECT * FROM channels WHERE id = ? AND active = 1`).bind(id).first<Channel>();
	if (!channel) return null;
	const rules = await db.prepare(`SELECT * FROM categories WHERE id = ?`).bind(channel.category_id).first<Category>();
	return rules ? syncChannel(db, apiKey, channel, rules) : null;
}

/** Syncs every active channel in turn. Fine for a handful; the cron worker fans out via a queue instead. */
export async function syncAll(db: D1Database, apiKey: string) {
	const summary = { approved: 0, rejected: 0, failed: [] as string[] };
	for (const id of await activeChannelIds(db)) {
		try {
			const r = await syncChannelById(db, apiKey, id);
			summary.approved += r?.approved ?? 0;
			summary.rejected += r?.rejected ?? 0;
		} catch {
			summary.failed.push(String(id));
		}
	}
	return summary;
}

export type FoundVideo = {
	kind: 'video';
	id: string;
	title: string;
	channel: string;
	thumbnail: string;
	duration: number;
	published_at: string;
	/** Category it is already in through a channel or playlist, if any. */
	added: string | null;
	/** Category id → the rule it breaks there. */
	breaks: Record<number, string>;
};
export type FoundPlaylist = {
	kind: 'playlist';
	id: string;
	title: string;
	channel: string;
	thumbnail: string;
	count: number;
};

type PlaylistItem = {
	id: string;
	snippet: { title: string; channelTitle: string; thumbnails: Thumbnails };
	contentDetails: { itemCount: number };
};

async function fetchPlaylists(ids: string[], apiKey: string): Promise<PlaylistItem[]> {
	if (!ids.length) return [];
	const params = { part: 'snippet,contentDetails', id: ids.join(','), maxResults: '50' };
	return (await yt<{ items?: PlaylistItem[] }>('/playlists', params, apiKey)).items ?? [];
}

/** Keyword search on YouTube. Costs about 100 quota units a call, so only run it when someone asks. */
export async function searchYouTube(
	db: D1Database,
	apiKey: string,
	kind: Pick['kind'],
	q: string,
	language: string | null
): Promise<(FoundVideo | FoundPlaylist)[]> {
	const params: Record<string, string> = { part: 'id', type: kind, q, maxResults: '25', safeSearch: 'strict' };
	if (kind === 'video') params.videoEmbeddable = 'true';
	if (language) params.relevanceLanguage = language;
	const found = await yt<{ items: { id: { videoId?: string; playlistId?: string } }[] }>('/search', params, apiKey);
	const ids = found.items.map((i) => i.id.videoId ?? i.id.playlistId).filter((id) => id !== undefined);
	if (!ids.length) return [];
	// The lookups below don't promise to keep the search ranking.
	const ranked = <T extends { id: string }>(items: T[]) => items.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));

	if (kind === 'playlist') {
		return ranked(await fetchPlaylists(ids, apiKey))
			.filter((p) => p.contentDetails.itemCount > 0)
			.map((p) => ({
				kind,
				id: p.id,
				title: p.snippet.title,
				channel: p.snippet.channelTitle,
				thumbnail: smaller(p.snippet.thumbnails),
				count: p.contentDetails.itemCount
			}));
	}

	const [videos, categories, known] = await Promise.all([
		fetchVideos(ids, apiKey),
		db.prepare('SELECT * FROM categories').all<Category>(),
		db
			.prepare(
				`SELECT v.id, c.name FROM videos v JOIN categories c ON c.id = v.category_id
				 WHERE v.status = 'approved' AND v.id IN (${ids.map(() => '?').join(',')})
				   AND NOT EXISTS (SELECT 1 FROM picks p WHERE p.id = v.pick_id AND p.youtube_id = v.id)`
			)
			.bind(...ids)
			.all<{ id: string; name: string }>()
	]);
	const added = new Map(known.results.map((r) => [r.id, r.name]));
	return ranked(videos)
		.filter((v) => !unplayable(v))
		.map((v) => {
			const breaks: Record<number, string> = {};
			for (const c of categories.results) {
				const reason = evaluate(v, c);
				if (reason) breaks[c.id] = reason;
			}
			return {
				kind,
				id: v.id,
				title: v.snippet.title,
				channel: v.snippet.channelTitle,
				thumbnail: smaller(v.snippet.thumbnails),
				duration: parseDuration(v.contentDetails.duration),
				published_at: v.snippet.publishedAt,
				added: added.get(v.id) ?? null,
				breaks
			};
		});
}

/** Videos need a channel row. One that isn't followed is stored inactive, so it is never synced. */
function ensureChannel(db: D1Database, v: VideoItem, categoryId: number) {
	return db
		.prepare(
			`INSERT INTO channels (youtube_id, name, category_id, uploads_playlist_id, active) VALUES (?, ?, ?, ?, 0)
			 ON CONFLICT(youtube_id) DO NOTHING`
		)
		.bind(v.snippet.channelId, v.snippet.channelTitle, categoryId, v.snippet.channelId.replace(/^UC/, 'UU'));
}

const insertPick = `INSERT INTO picks (kind, youtube_id, title, channel_name, thumbnail, category_id) VALUES (?, ?, ?, ?, ?, ?)
	ON CONFLICT(youtube_id) DO UPDATE SET title = excluded.title, category_id = excluded.category_id`;

/** Adds one video. Picking it by hand overrules the category's rules, as long as it can be played. */
export async function addVideo(db: D1Database, apiKey: string, id: string, category: Category): Promise<string> {
	const existing = await db
		.prepare(`SELECT c.name FROM videos v JOIN categories c ON c.id = v.category_id WHERE v.id = ? AND v.status = 'approved'`)
		.bind(id)
		.first<{ name: string }>();
	if (existing) throw new Error(`That video is already in ${existing.name}.`);
	const [v] = await fetchVideos([id], apiKey);
	if (!v) throw new Error('YouTube no longer has that video.');
	const blocked = unplayable(v);
	if (blocked) throw new Error(`That video can't be added: ${blocked}.`);
	const { title, channelTitle, thumbnails } = v.snippet;
	await db.batch([
		ensureChannel(db, v, category.id),
		db.prepare(insertPick).bind('video', id, title, channelTitle, smaller(thumbnails), category.id),
		insertVideo(db, v, category.id, null, null),
		// Also covers a video that an earlier sync had filtered out.
		db
			.prepare(
				`UPDATE videos SET status = 'approved', reject_reason = NULL, category_id = ?,
				   pick_id = (SELECT id FROM picks WHERE youtube_id = ?) WHERE id = ?`
			)
			.bind(category.id, id, id)
	]);
	return title;
}

const PLAYLIST_PAGES = 4;

/** Adds a playlist's videos that pass the category's rules. Running it again picks up new ones. */
export async function addPlaylist(db: D1Database, apiKey: string, id: string, category: Category) {
	const existing = await db
		.prepare(`SELECT p.category_id, c.name FROM picks p JOIN categories c ON c.id = p.category_id WHERE p.youtube_id = ?`)
		.bind(id)
		.first<{ category_id: number; name: string }>();
	if (existing && existing.category_id !== category.id) {
		throw new Error(`That playlist is already in ${existing.name}. Remove it there first to move it.`);
	}
	const [playlist] = await fetchPlaylists([id], apiKey);
	if (!playlist) throw new Error('YouTube no longer has that playlist, or it is private.');
	const { title, channelTitle, thumbnails } = playlist.snippet;
	const ids = await playlistVideoIds(id, PLAYLIST_PAGES, apiKey);
	const fresh = await withoutKnown(db, ids);
	if (!fresh.length && !existing) throw new Error('Mentes already has every video in that playlist.');

	await db.prepare(insertPick).bind('playlist', id, title, channelTitle, smaller(thumbnails), category.id).run();
	const pick = await db.prepare('SELECT id FROM picks WHERE youtube_id = ?').bind(id).first<{ id: number }>();
	let approved = 0;
	let rejected = 0;
	for (const part of chunk(fresh, 50)) {
		const videos = await fetchVideos(part, apiKey);
		const channels = new Map(videos.map((v) => [v.snippet.channelId, v]));
		const stmts = [
			...[...channels.values()].map((v) => ensureChannel(db, v, category.id)),
			...videos.map((v) => {
				const reason = evaluate(v, category);
				reason ? rejected++ : approved++;
				return insertVideo(db, v, category.id, reason, pick!.id);
			})
		];
		if (stmts.length) await db.batch(stmts);
	}
	const truncated = playlist.contentDetails.itemCount > PLAYLIST_PAGES * 50;
	return { title, approved, rejected, known: ids.length - fresh.length, limit: truncated ? PLAYLIST_PAGES * 50 : null };
}

/** Removes a pick with the videos it brought in, plus channel rows nothing uses any more. */
export async function removePick(db: D1Database, id: number) {
	await db.batch([
		db.prepare('DELETE FROM picks WHERE id = ?').bind(id),
		db.prepare('DELETE FROM channels WHERE active = 0 AND NOT EXISTS (SELECT 1 FROM videos v WHERE v.channel_id = channels.id)')
	]);
}
