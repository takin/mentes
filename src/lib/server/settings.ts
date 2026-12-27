import { hashPin, verifyPin } from './security';

export async function getSetting(db: D1Database, key: string): Promise<string | null> {
	const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>();
	return row?.value ?? null;
}

export async function setSetting(db: D1Database, key: string, value: string) {
	await db
		.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
		.bind(key, value)
		.run();
}

export const PIN_PATTERN = /^\d{4,8}$/;
const MAX_FAILS = 5;
const LOCK_MINUTES = 5;

export async function setParentPin(db: D1Database, pin: string) {
	await setSetting(db, 'parent_pin', await hashPin(pin));
}

export async function hasParentPin(db: D1Database): Promise<boolean> {
	return (await getSetting(db, 'parent_pin')) !== null;
}

export type PinResult = { ok: true } | { ok: false; reason: 'invalid' | 'locked'; minutesLeft?: number };

/** Checks the household parent PIN, with a lockout after repeated failures. */
export async function checkParentPin(db: D1Database, pin: string): Promise<PinResult> {
	const lockedUntil = Number((await getSetting(db, 'pin_locked_until')) ?? 0);
	if (lockedUntil > Date.now()) {
		return { ok: false, reason: 'locked', minutesLeft: Math.ceil((lockedUntil - Date.now()) / 60000) };
	}
	const stored = await getSetting(db, 'parent_pin');
	if (stored && (await verifyPin(pin, stored))) {
		await setSetting(db, 'pin_fails', '0');
		return { ok: true };
	}
	const fails = Number((await getSetting(db, 'pin_fails')) ?? 0) + 1;
	if (fails >= MAX_FAILS) {
		await setSetting(db, 'pin_fails', '0');
		await setSetting(db, 'pin_locked_until', String(Date.now() + LOCK_MINUTES * 60000));
		return { ok: false, reason: 'locked', minutesLeft: LOCK_MINUTES };
	}
	await setSetting(db, 'pin_fails', String(fails));
	return { ok: false, reason: 'invalid' };
}
