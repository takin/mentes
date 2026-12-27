import { json } from '@sveltejs/kit';
import { getVideo } from '#lib/server/content';
import { addWatched } from '#lib/server/watch';
import type { RequestHandler } from './$types';
import { env } from '#lib/server/env';

/** Reports playing time since the last call, plus the position in the video when it changed. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const profile = locals.profile;
	if (!profile) return json({ ok: false }, { status: 401 });
	const body = (await request.json().catch(() => null)) as { id?: string; position?: number; played?: number } | null;
	const position = Math.floor(Number(body?.position ?? 0));
	const played = Math.round(Number(body?.played ?? 0));
	if (!body?.id || !Number.isFinite(position) || position < 0 || !Number.isFinite(played) || played < 0) {
		return json({ ok: false }, { status: 400 });
	}
	const db = env.DB;
	const watch = await addWatched(db, profile.id, played);
	if (body.position === undefined) return json({ ok: true, watch });
	// Only record progress for videos this profile is allowed to see.
	if (!(await getVideo(db, profile, body.id))) return json({ ok: false, watch }, { status: 404 });
	await db
		.prepare(
			`INSERT INTO history (profile_id, video_id, position, watched_at) VALUES (?, ?, ?, datetime('now'))
			 ON CONFLICT(profile_id, video_id) DO UPDATE SET position = excluded.position, watched_at = excluded.watched_at`
		)
		.bind(profile.id, body.id, position)
		.run();
	return json({ ok: true, watch });
};
