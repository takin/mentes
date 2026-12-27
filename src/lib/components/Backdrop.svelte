<script lang="ts">
	import type { VideoCard } from '#lib/server/types';
	let { video }: { video: VideoCard } = $props();

	// Not every upload has a maxres image. YouTube then answers 404 with a 120px grey picture, which
	// browsers happily "load", so the size has to be checked as well as the error event.
	let failedId = $state('');
	const src = $derived(failedId === video.id ? video.thumbnail : `https://i.ytimg.com/vi/${video.id}/maxresdefault.jpg`);

	const check = (img: HTMLImageElement) => {
		if (img.complete && img.naturalWidth <= 120) failedId = video.id;
	};
</script>

<img {src} alt="" onload={(e) => check(e.currentTarget as HTMLImageElement)} onerror={() => (failedId = video.id)} {@attach check} />

<style>
	img { width: 100%; height: 100%; object-fit: cover; }
</style>
