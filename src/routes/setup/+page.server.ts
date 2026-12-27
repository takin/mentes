import { fail, redirect } from '@sveltejs/kit';
import { equal } from '#lib/server/security';
import { hasParentPin, PIN_PATTERN, setParentPin } from '#lib/server/settings';
import type { Actions, PageServerLoad } from './$types';
import { env } from '#lib/server/env';

export const load: PageServerLoad = async ({}) => {
	if (await hasParentPin(env.DB)) redirect(303, '/profiles');
};

export const actions: Actions = {
	default: async ({ request }) => {
		const db = env.DB;
		if (await hasParentPin(db)) redirect(303, '/profiles');
		const form = await request.formData();
		// The first visitor of a fresh deployment could otherwise choose the PIN, so require the setup key.
		if (!env.SETUP_KEY || !equal(String(form.get('key') ?? ''), env.SETUP_KEY)) {
			return fail(403, { error: 'Wrong setup key.' });
		}
		const pin = String(form.get('pin') ?? '');
		if (!PIN_PATTERN.test(pin)) return fail(400, { error: 'PIN must be 4 to 8 digits.' });
		if (pin !== String(form.get('confirm') ?? '')) return fail(400, { error: 'PINs do not match.' });
		await setParentPin(db, pin);
		redirect(303, '/profiles');
	}
};
