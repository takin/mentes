import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

// Every /admin page is adult-admin only; hooks.server.ts does the same for form actions. The profile is already verified by hooks.server.ts.
export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.profile?.is_admin) error(403, 'Admins only');
};
