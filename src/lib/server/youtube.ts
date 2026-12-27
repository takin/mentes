import type { Category, Channel } from './types';

const API = 'https://www.googleapis.com/youtube/v3';

async function yt<T>(path: string, params: Record<string, string>, apiKey: string): Promise<T> {
	if (!apiKey || apiKey === 'unset') throw new Error('YOUTUBE_API_KEY is not set');
	const url = new URL(API + path);
	for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
	url.searchParams.set('key', apiKey);
	const res = await fetch(url);
	if (!res.ok) {
		const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
		throw new Error(`YouTube API ${res.status}: ${body?.error?.message ?? res.statusText}`);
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

/** Returns a reason the video must be rejected for this category, or null if it passes. */
export function evaluate(v: VideoItem, rules: Category): string | null {
	if (v.status.privacyStatus !== 'public') return 'not public';
	if (!v.status.embeddable) return 'embedding disabled';
	if (v.snippet.liveBroadcastContent !== 'none') return 'live or upcoming';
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

/** Pulls new uploads for one channel, filters them, and stores them. Returns counts. */
export async function syncChannel(
	db: D1Database,
	apiKey: string,
	channel: Channel,
	rules: Category,
	maxPages = channel.last_synced_at ? 1 : 4
) {
	try {
		const ids: string[] = [];
		let pageToken: string | undefined;
		for (let page = 0; page < maxPages; page++) {
			const params: Record<string, string> = {
				part: 'contentDetails',
				playlistId: channel.uploads_playlist_id,
				maxResults: '50'
			};
			if (pageToken) params.pageToken = pageToken;
			const data = await yt<{
				items: { contentDetails: { videoId: string } }[];
				nextPageToken?: string;
			}>('/playlistItems', params, apiKey);
			ids.push(...data.items.map((i) => i.contentDetails.videoId));
			pageToken = data.nextPageToken;
			if (!pageToken) break;
		}

		const known = new Set<string>();
		for (const part of chunk(ids, 50)) {
			const res = await db
				.prepare(`SELECT id FROM videos WHERE id IN (${part.map(() => '?').join(',')})`)
				.bind(...part)
				.all<{ id: string }>();
			res.results.forEach((r) => known.add(r.id));
		}
		const fresh = ids.filter((id) => !known.has(id));

		let approved = 0;
		let rejected = 0;
		const insert = db.prepare(
			`INSERT OR IGNORE INTO videos
			 (id, channel_id, category_id, title, description, thumbnail, duration, published_at, status, reject_reason)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
		);
		for (const part of chunk(fresh, 50)) {
			const data = await yt<{ items: VideoItem[] }>(
				'/videos',
				{ part: 'snippet,contentDetails,status', id: part.join(',') },
				apiKey
			);
			const stmts = data.items.map((v) => {
				const reason = evaluate(v, rules);
				reason ? rejected++ : approved++;
				const t = v.snippet.thumbnails;
				const thumb = (t.maxres ?? t.standard ?? t.high ?? t.medium ?? t.default)?.url ?? '';
				return insert.bind(
					v.id,
					channel.id,
					channel.category_id,
					v.snippet.title,
					v.snippet.description.slice(0, 2000),
					thumb,
					parseDuration(v.contentDetails.duration),
					v.snippet.publishedAt,
					reason ? 'rejected' : 'approved',
					reason
				);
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
