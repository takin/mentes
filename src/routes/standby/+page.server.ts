import { redirect } from '@sveltejs/kit';
import { watchState } from '#lib/server/watch';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { standbyMs } = watchState(locals.profile!);
	if (!standbyMs) redirect(303, '/');
	return { standbyMs };
};
