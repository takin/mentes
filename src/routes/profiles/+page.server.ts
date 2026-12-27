import { fail, redirect } from '@sveltejs/kit';
import { PROFILE_COOKIE } from '../../hooks.server';
import { sign } from '#lib/server/security';
import { checkParentPin } from '#lib/server/settings';
import type { Profile } from '#lib/server/types';
import type { Actions, PageServerLoad } from './$types';
import { env } from '#lib/server/env';

export const load: PageServerLoad = async ({ locals }) => {
	const rows = await env.DB.prepare(
		'SELECT id, name, avatar, is_kid, is_admin FROM profiles ORDER BY is_kid DESC, id'
	).all<Pick<Profile, 'id' | 'name' | 'avatar' | 'is_kid' | 'is_admin'>>();
	return { profiles: rows.results, currentId: locals.profile?.id ?? null, currentIsKid: !!locals.profile?.is_kid };
};

export const actions: Actions = {
	select: async ({ request, locals, cookies, url }) => {
		const db = env.DB;
		const form = await request.formData();
		const id = Number(form.get('profile'));
		const target = await db.prepare('SELECT id, is_kid FROM profiles WHERE id = ?').bind(id).first<{ id: number; is_kid: number }>();
		if (!target) return fail(404, { error: 'Profile not found.', profile: id });

		// A switch needs the parent PIN when the target is an adult profile, or when the current
		// profile is a kids one (so kids can't switch out). Opening a kids profile from an adult
		// profile, or on a fresh device, is free.
		const needsPin = target.id !== locals.profile?.id && (!target.is_kid || !!locals.profile?.is_kid);
		if (needsPin) {
			const result = await checkParentPin(db, String(form.get('pin') ?? ''));
			if (!result.ok) {
				return fail(403, {
					profile: id,
					needsPin: true,
					error: result.reason === 'locked' ? `Too many attempts. Try again in ${result.minutesLeft} min.` : 'Wrong PIN.'
				});
			}
		}
		const secret = env.SESSION_SECRET;
		cookies.set(PROFILE_COOKIE, await sign(String(target.id), secret), {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: url.protocol === 'https:',
			maxAge: 60 * 60 * 24 * 365
		});
		redirect(303, '/');
	}
};
