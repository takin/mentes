import { allowedCategories, continueWatching, getVideo, newVideos, progressFor, shuffledByCategory } from '#lib/server/content';
import { seedFor } from '#lib/shuffle';
import type { PageServerLoad } from './$types';
import { env } from '#lib/server/env';

export const load: PageServerLoad = async (event) => {
	const db = env.DB;
	const profile = event.locals.profile!;
	const seed = seedFor(event);
	const categories = await allowedCategories(db, profile);
	const [resume, fresh, ...rows] = await Promise.all([
		continueWatching(db, profile),
		newVideos(db, profile),
		...categories.map((c) => shuffledByCategory(db, profile, c.id, seed))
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
	const shown = [...resume, ...fresh, ...sections.flatMap((s) => s.videos)].map((v) => v.id);
	const progress = Object.fromEntries(await progressFor(db, profile.id, shown));
	return { resume, fresh, sections, hero, progress, seed };
};
