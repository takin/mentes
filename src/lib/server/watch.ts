// Viewing time per profile: playing time adds up until the limit, then the profile is on standby
// until its cooldown has passed, which resets the time. Not playing anything for that long resets it too.
import type { Profile } from './types';

const MINUTE = 60_000;

export type WatchState = {
	/** Playing time left, or null when unlimited. */
	remainingMs: number | null;
	/** How much longer the profile is on standby; 0 when it may watch. */
	standbyMs: number;
};

type Limits = Pick<Profile, 'watch_limit' | 'cooldown' | 'watched_ms' | 'reported_at' | 'time_up_at'>;

export function watchState(p: Limits, now = Date.now()): WatchState {
	if (p.watch_limit === null) return { remainingMs: null, standbyMs: 0 };
	const limit = p.watch_limit * MINUTE;
	const cooldown = (p.cooldown ?? 0) * MINUTE;
	if (p.time_up_at === null) {
		const rested = p.reported_at !== null && p.reported_at + cooldown <= now;
		return { remainingMs: rested ? limit : Math.max(0, limit - p.watched_ms), standbyMs: 0 };
	}
	const standbyMs = p.time_up_at + cooldown - now;
	// A finished cooldown or break is only written back by the next report or save, but counts as reset right away.
	return standbyMs > 0 ? { remainingMs: 0, standbyMs } : { remainingMs: limit, standbyMs: 0 };
}

/** `since` is when the current stretch of playing began, so that stretch isn't mistaken for a break. */
const resetIfCooledDown = (db: D1Database, id: number, since: number) =>
	db
		.prepare(
			`UPDATE profiles SET watched_ms = 0, time_up_at = NULL
			 WHERE id = ? AND COALESCE(time_up_at, reported_at) + COALESCE(cooldown, 0) * ${MINUTE} <= ?`
		)
		.bind(id, since);

const markTimeUp = (db: D1Database, id: number, now: number) =>
	db
		.prepare(`UPDATE profiles SET time_up_at = ? WHERE id = ? AND time_up_at IS NULL AND watched_ms >= watch_limit * ${MINUTE}`)
		.bind(now, id);

/** Adds playing time and returns what is left. */
export async function addWatched(db: D1Database, id: number, playedMs: number): Promise<WatchState> {
	const now = Date.now();
	const results = await db.batch<Limits>([
		resetIfCooledDown(db, id, now - playedMs),
		// Never more than the time since the last report, so two devices playing at once don't count double.
		// Reports without playing time leave reported_at alone: a paused player is still a break.
		db
			.prepare(
				`UPDATE profiles SET watched_ms = watched_ms + MAX(0, MIN(?1, ?2 - COALESCE(reported_at, 0))), reported_at = ?2
				 WHERE id = ?3 AND ?1 > 0 AND watch_limit IS NOT NULL AND time_up_at IS NULL`
			)
			.bind(playedMs, now, id),
		markTimeUp(db, id, now),
		db.prepare('SELECT watch_limit, cooldown, watched_ms, reported_at, time_up_at FROM profiles WHERE id = ?').bind(id)
	]);
	return watchState(results[3].results[0], now);
}

/** Statements that change a profile's limits, keeping the time already used. Removing the limit clears it. */
export function setLimits(db: D1Database, id: number, limit: number | null, cooldown: number | null) {
	const now = Date.now();
	return [
		resetIfCooledDown(db, id, now), // under the old cooldown, so a longer one can't bring back a finished standby
		db.prepare('UPDATE profiles SET watch_limit = ?, cooldown = ? WHERE id = ?').bind(limit, cooldown, id),
		db.prepare('UPDATE profiles SET watched_ms = 0, time_up_at = NULL WHERE id = ? AND watch_limit IS NULL').bind(id),
		db.prepare(`UPDATE profiles SET time_up_at = NULL WHERE id = ? AND watched_ms < watch_limit * ${MINUTE}`).bind(id),
		markTimeUp(db, id, now)
	];
}

const MAX_MINUTES = 7 * 24 * 60;

/** Reads the two limit fields of the profile form. */
export function parseLimits(form: FormData): { limit: number | null; cooldown: number | null } | { error: string } {
	const read = (name: string) => {
		const text = String(form.get(name) ?? '').trim();
		return text ? Number(text) : null;
	};
	const limit = read('watch_limit');
	const cooldown = read('cooldown');
	for (const n of [limit, cooldown]) {
		if (n !== null && !(Number.isInteger(n) && n >= 1 && n <= MAX_MINUTES)) {
			return { error: `Times must be whole minutes, from 1 to ${MAX_MINUTES}.` };
		}
	}
	if (limit !== null && cooldown === null) return { error: 'Set a cooldown too, so the viewing time can reset.' };
	return { limit, cooldown };
}
