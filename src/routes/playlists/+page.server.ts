import { playlistVideos, playlistsFor } from '#lib/server/content';
import type { Actions, PageServerLoad } from './$types';
import { env } from '#lib/server/env';

export const load: PageServerLoad = async ({ locals }) => {
	const db = env.DB;
	const profile = locals.profile!;
	const lists = await playlistsFor(db, profile.id);
	const withVideos = await Promise.all(lists.map(async (l) => ({ ...l, videos: await playlistVideos(db, profile, l.id) })));
	return { lists: withVideos };
};

export const actions: Actions = {
	delete: async ({ request, locals }) => {
		const id = Number((await request.formData()).get('id'));
		await env.DB.prepare('DELETE FROM playlists WHERE id = ? AND profile_id = ?').bind(id, locals.profile!.id).run();
	}
};
