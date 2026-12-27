import { searchVideos } from '#lib/server/content';
import type { PageServerLoad } from './$types';
import { env } from '#lib/server/env';

export const load: PageServerLoad = async ({ url, locals }) => {
	const q = (url.searchParams.get('q') ?? '').slice(0, 100);
	return { q, videos: q ? await searchVideos(env.DB, locals.profile!, q) : [] };
};
