import { error, fail } from '@sveltejs/kit';
import { getVideo, playlistsFor, progressFor, relatedVideos } from '#lib/server/content';
import { watchState } from '#lib/server/watch';
import type { Actions, PageServerLoad } from './$types';
import { env } from '#lib/server/env';

export const load: PageServerLoad = async ({ params, locals }) => {
	const db = env.DB;
	const profile = locals.profile!;
	const video = await getVideo(db, profile, params.id);
	if (!video) error(404, 'Video not found');
	const [related, playlists, progress] = await Promise.all([
		relatedVideos(db, profile, video),
		playlistsFor(db, profile.id, video.id),
		progressFor(db, profile.id, [video.id])
	]);
	return {
		video,
		related,
		playlists,
		start: progress.get(video.id) ?? 0,
		remainingMs: watchState(profile).remainingMs,
		playerDomain: profile.player_domain
	};
};

export const actions: Actions = {
	addToList: async ({ request, params, locals }) => {
		const db = env.DB;
		const profile = locals.profile!;
		if (!(await getVideo(db, profile, params.id))) error(404, 'Video not found');
		const form = await request.formData();
		const newName = String(form.get('new_name') ?? '').trim().slice(0, 60);
		let playlistId = Number(form.get('playlist'));
		if (newName) {
			const existing = await db
				.prepare('SELECT id FROM playlists WHERE profile_id = ? AND name = ?')
				.bind(profile.id, newName)
				.first<{ id: number }>();
			playlistId =
				existing?.id ??
				(await db.prepare('INSERT INTO playlists (profile_id, name) VALUES (?, ?)').bind(profile.id, newName).run()).meta
					.last_row_id;
		}
		const owned = await db
			.prepare('SELECT id, name FROM playlists WHERE id = ? AND profile_id = ?')
			.bind(playlistId, profile.id)
			.first<{ id: number; name: string }>();
		if (!owned) return fail(400, { error: 'Pick a list or name a new one.' });
		await db.prepare('INSERT OR IGNORE INTO playlist_items (playlist_id, video_id) VALUES (?, ?)').bind(owned.id, params.id).run();
		return { id: owned.id, name: owned.name };
	},

	// No check that the video is still allowed: a list owner may always tidy up their own list.
	removeFromList: async ({ request, params, locals }) => {
		const db = env.DB;
		const owned = await db
			.prepare('SELECT id, name FROM playlists WHERE id = ? AND profile_id = ?')
			.bind(Number((await request.formData()).get('playlist')), locals.profile!.id)
			.first<{ id: number; name: string }>();
		if (!owned) return fail(404, { error: 'That list no longer exists.' });
		await db.prepare('DELETE FROM playlist_items WHERE playlist_id = ? AND video_id = ?').bind(owned.id, params.id).run();
		return { id: owned.id, name: owned.name };
	}
};
