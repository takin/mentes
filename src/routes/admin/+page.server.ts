import { fail } from '@sveltejs/kit';
import { checkParentPin, PIN_PATTERN, setParentPin } from '#lib/server/settings';
import { resolveChannel, syncAll, syncChannel } from '#lib/server/youtube';
import type { Category, Channel } from '#lib/server/types';
import type { Actions, PageServerLoad } from './$types';
import { env } from '#lib/server/env';

const AVATARS = ['#e50914', '#8e44ad', '#f5b301', '#1f8ef1', '#2ecc71', '#e67e22', '#16a085'];

export const load: PageServerLoad = async ({}) => {
	const db = env.DB;
	const [categories, channels, profiles, links, rejected] = await db.batch([
		db.prepare('SELECT * FROM categories ORDER BY sort, name'),
		db.prepare(
			`SELECT ch.*, cat.name AS category_name,
			   (SELECT COUNT(*) FROM videos v WHERE v.channel_id = ch.id AND v.status = 'approved') AS approved,
			   (SELECT COUNT(*) FROM videos v WHERE v.channel_id = ch.id AND v.status = 'rejected') AS rejected
			 FROM channels ch JOIN categories cat ON cat.id = ch.category_id ORDER BY cat.sort, ch.name`
		),
		db.prepare('SELECT id, name, avatar, is_kid, is_admin FROM profiles ORDER BY id'),
		db.prepare('SELECT profile_id, category_id FROM profile_categories'),
		db.prepare(
			`SELECT v.id, v.title, v.reject_reason, ch.name AS channel_name FROM videos v
			 JOIN channels ch ON ch.id = v.channel_id WHERE v.status = 'rejected' ORDER BY v.created_at DESC LIMIT 40`
		)
	]);
	const linkMap = new Map<number, number[]>();
	for (const l of links.results as { profile_id: number; category_id: number }[]) {
		linkMap.set(l.profile_id, [...(linkMap.get(l.profile_id) ?? []), l.category_id]);
	}
	return {
		hasApiKey: !!env.YOUTUBE_API_KEY && env.YOUTUBE_API_KEY !== 'unset',
		categories: categories.results as Category[],
		channels: channels.results as (Channel & { category_name: string; approved: number; rejected: number })[],
		profiles: (profiles.results as { id: number; name: string; avatar: string; is_kid: number; is_admin: number }[]).map((p) => ({
			...p,
			categoryIds: linkMap.get(p.id) ?? []
		})),
		rejected: rejected.results as { id: string; title: string; reject_reason: string; channel_name: string }[]
	};
};

const num = (v: FormDataEntryValue | null) => (v === null || v === '' ? null : Math.max(0, Math.floor(Number(v))));
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'category';

export const actions: Actions = {
	addChannel: async ({ request }) => {
		const db = env.DB;
		const form = await request.formData();
		const categoryId = Number(form.get('category_id'));
		const category = await db.prepare('SELECT * FROM categories WHERE id = ?').bind(categoryId).first<Category>();
		if (!category) return fail(400, { error: 'Choose a category.' });
		try {
			const info = await resolveChannel(String(form.get('input') ?? ''), env.YOUTUBE_API_KEY);
			const res = await db
				.prepare(
					`INSERT INTO channels (youtube_id, name, thumbnail, category_id, uploads_playlist_id) VALUES (?, ?, ?, ?, ?)
					 ON CONFLICT(youtube_id) DO NOTHING`
				)
				.bind(info.youtube_id, info.name, info.thumbnail, categoryId, info.uploads_playlist_id)
				.run();
			if (!res.meta.changes) return fail(400, { error: `${info.name} is already added.` });
			const channel = await db.prepare('SELECT * FROM channels WHERE youtube_id = ?').bind(info.youtube_id).first<Channel>();
			const r = await syncChannel(db, env.YOUTUBE_API_KEY, channel!, category);
			return { message: `Added ${info.name}: ${r.approved} approved, ${r.rejected} rejected.` };
		} catch (e) {
			return fail(400, { error: e instanceof Error ? e.message : 'Could not add channel.' });
		}
	},

	syncAll: async ({}) => {
		try {
			const r = await syncAll(env.DB, env.YOUTUBE_API_KEY);
			const failed = r.failed.length ? ` Failed: ${r.failed.join(', ')}.` : '';
			return { message: `Sync done: ${r.approved} new approved, ${r.rejected} rejected.${failed}` };
		} catch (e) {
			return fail(500, { error: e instanceof Error ? e.message : 'Sync failed.' });
		}
	},

	syncChannel: async ({ request }) => {
		const db = env.DB;
		const id = Number((await request.formData()).get('id'));
		const channel = await db.prepare('SELECT * FROM channels WHERE id = ?').bind(id).first<Channel>();
		if (!channel) return fail(404, { error: 'Channel not found.' });
		const category = await db.prepare('SELECT * FROM categories WHERE id = ?').bind(channel.category_id).first<Category>();
		try {
			const r = await syncChannel(db, env.YOUTUBE_API_KEY, channel, category!);
			return { message: `${channel.name}: ${r.approved} approved, ${r.rejected} rejected.` };
		} catch (e) {
			return fail(500, { error: e instanceof Error ? e.message : 'Sync failed.' });
		}
	},

	removeChannel: async ({ request }) => {
		const id = Number((await request.formData()).get('id'));
		await env.DB.prepare('DELETE FROM channels WHERE id = ?').bind(id).run();
		return { message: 'Channel and its videos removed.' };
	},

	saveCategory: async ({ request }) => {
		const db = env.DB;
		const f = await request.formData();
		const name = String(f.get('name') ?? '').trim();
		if (!name) return fail(400, { error: 'Category needs a name.' });
		const id = Number(f.get('id')) || null;
		const vals = [
			name,
			num(f.get('min_duration')) ?? 0,
			num(f.get('max_duration')),
			String(f.get('blocklist') ?? '').trim(),
			String(f.get('language') ?? '').trim().toLowerCase() || null,
			f.get('require_made_for_kids') ? 1 : 0
		];
		if (id) {
			await db
				.prepare(`UPDATE categories SET name=?, min_duration=?, max_duration=?, blocklist=?, language=?, require_made_for_kids=? WHERE id=?`)
				.bind(...vals, id)
				.run();
		} else {
			const slug = slugify(name);
			const clash = await db.prepare('SELECT 1 FROM categories WHERE slug = ?').bind(slug).first();
			await db
				.prepare(`INSERT INTO categories (name, min_duration, max_duration, blocklist, language, require_made_for_kids, slug, sort) VALUES (?,?,?,?,?,?,?,(SELECT COALESCE(MAX(sort),0)+1 FROM categories))`)
				.bind(...vals, clash ? `${slug}-${Date.now() % 10000}` : slug)
				.run();
		}
		return { message: `Saved ${name}. New rules apply to videos synced from now on.` };
	},

	deleteCategory: async ({ request }) => {
		const db = env.DB;
		const id = Number((await request.formData()).get('id'));
		const used = await db.prepare('SELECT 1 FROM channels WHERE category_id = ?').bind(id).first();
		if (used) return fail(400, { error: 'Remove or move this category’s channels first.' });
		await db.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
		return { message: 'Category deleted.' };
	},

	addProfile: async ({ request }) => {
		const db = env.DB;
		const f = await request.formData();
		const name = String(f.get('name') ?? '').trim().slice(0, 30);
		if (!name) return fail(400, { error: 'Profile needs a name.' });
		const count = (await db.prepare('SELECT COUNT(*) AS n FROM profiles').first<{ n: number }>())!.n;
		await db
			.prepare('INSERT INTO profiles (name, avatar, is_kid) VALUES (?, ?, ?)')
			.bind(name, AVATARS[count % AVATARS.length], f.get('is_kid') ? 1 : 0)
			.run();
		return { message: `Profile ${name} created. Tick the categories it may watch below.` };
	},

	saveProfile: async ({ request }) => {
		const db = env.DB;
		const f = await request.formData();
		const id = Number(f.get('id'));
		const profile = await db.prepare('SELECT is_admin FROM profiles WHERE id = ?').bind(id).first<{ is_admin: number }>();
		if (!profile) return fail(404, { error: 'Profile not found.' });
		const cats = f.getAll('categories').map(Number).filter(Number.isInteger);
		const stmts = [
			db.prepare('UPDATE profiles SET name = ?, is_kid = ? WHERE id = ?').bind(
				String(f.get('name') ?? '').trim().slice(0, 30) || 'Profile',
				profile.is_admin ? 0 : f.get('is_kid') ? 1 : 0,
				id
			),
			db.prepare('DELETE FROM profile_categories WHERE profile_id = ?').bind(id),
			...cats.map((c) => db.prepare('INSERT OR IGNORE INTO profile_categories (profile_id, category_id) SELECT ?, id FROM categories WHERE id = ?').bind(id, c))
		];
		await db.batch(stmts);
		return { message: 'Profile saved.' };
	},

	deleteProfile: async ({ request, locals }) => {
		const db = env.DB;
		const id = Number((await request.formData()).get('id'));
		if (id === locals.profile!.id) return fail(400, { error: 'You cannot delete the profile you are using.' });
		await db.prepare('DELETE FROM profiles WHERE id = ? AND is_admin = 0').bind(id).run();
		return { message: 'Profile deleted.' };
	},

	changePin: async ({ request }) => {
		const db = env.DB;
		const f = await request.formData();
		const next = String(f.get('new_pin') ?? '');
		if (!PIN_PATTERN.test(next)) return fail(400, { error: 'New PIN must be 4 to 8 digits.' });
		const check = await checkParentPin(db, String(f.get('current_pin') ?? ''));
		if (!check.ok) return fail(403, { error: check.reason === 'locked' ? 'Too many attempts. Try later.' : 'Current PIN is wrong.' });
		await setParentPin(db, next);
		return { message: 'PIN changed.' };
	}
};
