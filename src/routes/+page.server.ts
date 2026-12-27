import { allowedCategories, continueWatching, getVideo, latestByCategory, progressFor } from '#lib/server/content';
import type { PageServerLoad } from './$types';
import { env } from '#lib/server/env';

export const load: PageServerLoad = async ({ locals }) => {
	const db = env.DB;
	const profile = locals.profile!;
	const categories = await allowedCategories(db, profile);
	const [resume, ...rows] = await Promise.all([
		continueWatching(db, profile),
		...categories.map((c) => latestByCategory(db, profile, c.id, 20))
	]);
	const sections = categories.map((c, i) => ({ slug: c.slug, name: c.name, videos: rows[i] })).filter((s) => s.videos.length);
	const top = sections[0];
	const hero = top
		? {
				video: top.videos[0],
				label: top.name,
				description: (await getVideo(db, profile, top.videos[0].id))?.description ?? ''
			}
		: null;
	const shown = [...resume, ...sections.flatMap((s) => s.videos)].map((v) => v.id);
	const progress = Object.fromEntries(await progressFor(db, profile.id, shown));
	return { resume, sections, hero, progress };
};
