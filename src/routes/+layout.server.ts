import { allowedCategories } from '#lib/server/content';
import type { LayoutServerLoad } from './$types';
import { env } from '#lib/server/env';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.profile) return { profile: null, categories: [] };
	const profile = locals.profile;
	const { id, name, avatar, is_kid, is_admin } = profile;
	return { profile: { id, name, avatar, is_kid, is_admin }, categories: await allowedCategories(env.DB, profile) };
};
