import { allowedCategories } from '#lib/server/content';
import type { LayoutServerLoad } from './$types';
import { env } from '#lib/server/env';

export const load: LayoutServerLoad = async ({ locals }) => {
	const profile = locals.profile;
	if (!profile) return { profile: null, categories: [] };
	return { profile, categories: await allowedCategories(env.DB, profile) };
};
