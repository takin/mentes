import { json } from '@sveltejs/kit';
import { getVideo } from '#lib/server/content';
import type { RequestHandler } from './$types';
import { env } from '#lib/server/env';

export const POST: RequestHandler = async ({ request, locals }) => {
	const profile = locals.profile;
	if (!profile) return json({ ok: false }, { status: 401 });
	const body = (await request.json().catch(() => null)) as { id?: string; position?: number } | null;
	const position = Math.floor(Number(body?.position));
	if (!body?.id || !Number.isFinite(position) || position < 0) return json({ ok: false }, { status: 400 });
	const db = env.DB;
	// Only record progress for videos this profile is allowed to see.
	if (!(await getVideo(db, profile, body.id))) return json({ ok: false }, { status: 404 });
	await db
		.prepare(
			`INSERT INTO history (profile_id, video_id, position, watched_at) VALUES (?, ?, ?, datetime('now'))
			 ON CONFLICT(profile_id, video_id) DO UPDATE SET position = excluded.position, watched_at = excluded.watched_at`
		)
		.bind(profile.id, body.id, position)
		.run();
	return json({ ok: true });
};
