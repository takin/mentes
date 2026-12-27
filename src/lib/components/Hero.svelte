<script lang="ts">
	import Backdrop from './Backdrop.svelte';
	import Icon from './Icon.svelte';
	import { blurb, formatRuntime, isFresh } from '#lib/format';
	import type { VideoCard } from '#lib/server/types';
	import { openInfo } from '#lib/ui.svelte';
	let { video, label, description = '' }: { video: VideoCard; label: string; description?: string } = $props();
	const text = $derived(blurb(description, 200));
</script>

<section class="hero">
	<div class="art"><Backdrop {video} /></div>
	<div class="body">
		<p class="kicker">{label}</p>
		<h1>{video.title}</h1>
		<p class="facts">
			{#if isFresh(video.published_at)}<span class="fresh">New</span>{/if}
			<span>{video.channel_name}</span><span class="pill">{formatRuntime(video.duration)}</span>
		</p>
		{#if text}<p class="text">{text}</p>{/if}
		<div class="actions">
			<a class="btn primary" href="/watch/{video.id}"><Icon name="play" />Play</a>
			<button class="btn" onclick={() => openInfo(video)}><Icon name="info" />More Info</button>
		</div>
	</div>
</section>

<style>
	.hero { position: relative; height: clamp(30rem, 48vw, 88vh); overflow: hidden; display: flex; align-items: flex-end; }
	/* The art sits to the right and dissolves into the page, so text baked into a thumbnail never fights the title. */
	.art { position: absolute; inset: 0 0 0 auto; width: 76%; overflow: hidden; clip-path: inset(0 0 0 3px); animation: fade-in 0.9s ease both; mask-image: linear-gradient(to right, transparent 8%, rgba(0, 0, 0, 0.12) 32%, #000 64%), linear-gradient(to top, transparent 2%, #000 42%); mask-composite: intersect; mask-repeat: no-repeat; }
	.art :global(img) { object-position: center 25%; animation: drift 14s var(--ease-out) both; }
	@keyframes drift { from { scale: 1.07; } }
	.body { position: relative; width: min(38rem, 46vw); margin-left: var(--pad); padding-bottom: clamp(7rem, 11vw, 12rem); display: grid; gap: 0.9rem; justify-items: start; }
	.body > * { animation: rise 0.7s var(--ease-out) both; }
	.body > :nth-child(2) { animation-delay: 0.06s; }
	.body > :nth-child(3) { animation-delay: 0.12s; }
	.body > :nth-child(4) { animation-delay: 0.18s; }
	.body > :nth-child(5) { animation-delay: 0.24s; }
	.kicker { color: var(--soft); font-weight: 600; }
	h1 { font-size: clamp(1.9rem, 3.9vw, 4rem); font-weight: 800; letter-spacing: -0.02em; line-height: 1.04; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; padding-bottom: 0.08em; text-shadow: 0 2px 16px rgba(0, 0, 0, 0.5); }
	.text { color: #fff; font-size: clamp(0.95rem, 1.2vw, 1.2rem); display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5); }
	.actions { display: flex; gap: 0.75rem; margin-top: 0.3rem; }
	.actions .btn { min-height: 3rem; font-size: 1.1rem; }
	@media (max-width: 800px) {
		.hero { height: auto; display: block; }
		.art { position: relative; width: 100%; aspect-ratio: 4 / 3; mask-image: linear-gradient(to top, transparent, #000 55%); mask-repeat: no-repeat; }
		.body { width: auto; margin: -4.5rem var(--pad) 0; padding-bottom: 2rem; }
		.text { -webkit-line-clamp: 2; line-clamp: 2; }
		.actions { width: 100%; gap: 0.5rem; }
		.actions .btn { flex: 1; font-size: 1rem; padding-inline: 0.5rem; }
	}
</style>
