// Categories come in a new random order on every visit. The order follows from a seed, so that the
// next page continues it and a background refresh (refreshAll, e.g. after adding to a list) keeps it.
import type { RequestEvent } from '@sveltejs/kit';

/** Seeds are 1 up to this prime; the shuffle in content.ts calculates modulo it. */
export const SHUFFLE_PRIME = 1_000_003;
const COOKIE = 'shuffle';

const valid = (s: string | null | undefined) => {
	const n = Number(s);
	return Number.isInteger(n) && n > 0 && n < SHUFFLE_PRIME ? n : null;
};

export function seedFor({ url, cookies, isDataRequest }: Pick<RequestEvent, 'url' | 'cookies' | 'isDataRequest'>): number {
	const fromUrl = valid(url.searchParams.get('seed'));
	if (fromUrl) return fromUrl;
	// Only a refresh of the page on screen finds its own path here. A full reload gets a new order.
	const [path, seed] = (isDataRequest && cookies.get(COOKIE)?.split(' ')) || [];
	return (path === url.pathname && valid(seed)) || 1 + Math.floor(Math.random() * (SHUFFLE_PRIME - 1));
}

/** Call in an `$effect` with the seed on screen. Leaving the page forgets it, so coming back shuffles again. */
export function keepOrder(path: string, seed: number) {
	const cookie = `${COOKIE}=${encodeURIComponent(`${path} ${seed}`)}`;
	document.cookie = `${cookie}; path=/; samesite=lax`;
	return () => {
		// The next page may have stored its own by now.
		if (document.cookie.split('; ').includes(cookie)) document.cookie = `${COOKIE}=; path=/; max-age=0`;
	};
}
