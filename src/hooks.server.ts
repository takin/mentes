import { error, redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { env } from '#lib/server/env';
import { unsign } from '#lib/server/security';
import { hasParentPin } from '#lib/server/settings';
import type { Profile } from '#lib/server/types';
import { watchState } from '#lib/server/watch';

export const PROFILE_COOKIE = 'mentes_profile';
let pinKnownSet = false; // once the parent PIN exists it never goes away, so cache the answer

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.profile = null;
	const path = event.url.pathname;

	if (!pinKnownSet) pinKnownSet = await hasParentPin(env.DB);
	if (!pinKnownSet && path !== '/setup') redirect(303, '/setup');

	const token = event.cookies.get(PROFILE_COOKIE);
	const id = token ? await unsign(token, env.SESSION_SECRET) : null;
	if (id) {
		event.locals.profile = await env.DB.prepare(
			'SELECT id, name, avatar, is_kid, is_admin, watch_limit, cooldown, watched_ms, reported_at, time_up_at, player_domain FROM profiles WHERE id = ?'
		)
			.bind(Number(id))
			.first<Profile>();
	}
	const open = path === '/setup' || path === '/profiles' || path.startsWith('/profiles/');
	if (!event.locals.profile && !open) redirect(303, '/profiles');

	// Form actions run before any layout load, so admin/+layout.server.ts alone doesn't protect them.
	if (event.route.id?.startsWith('/admin') && event.request.method !== 'GET' && !event.locals.profile?.is_admin) {
		error(403, 'Admins only');
	}

	// Out of viewing time: everything but switching profile and Manage waits for the cooldown.
	const usable = open || path === '/standby' || path.startsWith('/api/') || event.route.id?.startsWith('/admin');
	if (event.locals.profile && !usable && watchState(event.locals.profile).standbyMs) redirect(303, '/standby');

	return resolve(event);
};
