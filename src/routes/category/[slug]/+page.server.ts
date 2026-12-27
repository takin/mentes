import { error } from '@sveltejs/kit';
import { allowedCategories, latestByCategory, progressFor } from '#lib/server/content';
import type { PageServerLoad } from './$types';
import { env } from '#lib/server/env';

const PAGE = 48;

export const load: PageServerLoad = async ({ params, url, locals }) => {
	const db = env.DB;
	const profile = locals.profile!;
	const category = (await allowedCategories(db, profile)).find((c) => c.slug === params.slug);
	if (!category) error(404, 'Category not found');
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const videos = await latestByCategory(db, profile, category.id, PAGE + 1, (page - 1) * PAGE);
	const progress = Object.fromEntries(await progressFor(db, profile.id, videos.map((v) => v.id)));
	return { category, videos: videos.slice(0, PAGE), hasMore: videos.length > PAGE, page, progress };
};
