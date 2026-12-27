import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

// Every /admin route is adult-admin only. The profile is already verified by hooks.server.ts.
export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.profile?.is_admin) error(403, 'Admins only');
};
