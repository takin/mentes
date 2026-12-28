import { error } from '@sveltejs/kit';
import { allowedCategories, progressFor, shuffledByCategory } from '#lib/server/content';
import { seedFor } from '#lib/shuffle';
import type { PageServerLoad } from './$types';
import { env } from '#lib/server/env';

const PAGE = 48;

export const load: PageServerLoad = async (event) => {
	const { params, url, locals } = event;
	const db = env.DB;
	const profile = locals.profile!;
	const category = (await allowedCategories(db, profile)).find((c) => c.slug === params.slug);
	if (!category) error(404, 'Category not found');
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const seed = seedFor(event);
	const videos = await shuffledByCategory(db, profile, category.id, seed, PAGE + 1, (page - 1) * PAGE);
	const progress = Object.fromEntries(await progressFor(db, profile.id, videos.map((v) => v.id)));
	return { category, videos: videos.slice(0, PAGE), hasMore: videos.length > PAGE, page, progress, seed };
};
