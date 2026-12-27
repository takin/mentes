<script lang="ts">
	import { formatRuntime, isFresh } from '#lib/format';
	import type { VideoCard } from '#lib/server/types';
	import { ui } from '#lib/ui.svelte';

	let { video, progress = null, onremove }: { video: VideoCard; progress?: number | null; onremove?: () => void } = $props();
	const pct = $derived(progress && video.duration ? Math.min(100, (progress / video.duration) * 100) : 0);

	let thumb: HTMLDivElement;
	let timer: ReturnType<typeof setTimeout> | undefined;

	// Wait for the pointer to settle, so sweeping across a row doesn't set off every card.
	function enter(e: PointerEvent) {
		if (e.pointerType !== 'mouse' || innerWidth < 800) return;
		clearTimeout(timer);
		timer = setTimeout(() => {
			const r = thumb.getBoundingClientRect();
			ui.preview = { video, pct, box: { left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height }, onremove };
		}, 380);
	}
	const cancel = () => clearTimeout(timer);
	$effect(() => cancel);

	// Fade images in, but only ones that weren't already there when the page arrived.
	const fade = (img: HTMLImageElement) => {
		if (img.complete) return;
		img.classList.add('loading');
		const done = () => img.classList.remove('loading');
		img.addEventListener('load', done, { once: true });
		img.addEventListener('error', done, { once: true });
	};
</script>

<a class="card" href="/watch/{video.id}" onpointerenter={enter} onpointerleave={cancel} onpointerdown={cancel}>
	<div class="thumb" bind:this={thumb}>
		<img src={video.thumbnail} alt="" loading="lazy" decoding="async" {@attach fade} />
		{#if isFresh(video.published_at)}<span class="new">New</span>{/if}
		{#if pct > 0}<span class="bar"><span style:width="{pct}%"></span></span>{/if}
	</div>
	<span class="title">{video.title}</span>
	<span class="sub">{video.channel_name} · {formatRuntime(video.duration)}</span>
</a>

<style>
	.card { display: block; min-width: 0; }
	.card:focus-visible { outline: none; }
	.card:focus-visible .thumb { outline: 3px solid #fff; outline-offset: 2px; }
	.thumb { position: relative; aspect-ratio: 16 / 9; overflow: hidden; border-radius: var(--radius); background: #232323; }
	.thumb:has(:global(.loading)) { animation: shimmer 1.6s ease-in-out infinite; }
	img { width: 100%; height: 100%; object-fit: cover; transition: opacity 0.35s ease; }
	img:global(.loading) { opacity: 0; }
	.new { position: absolute; left: 50%; bottom: 0; translate: -50% 0; background: var(--red); font-size: 0.7rem; font-weight: 700; line-height: 1; padding: 0.3rem 0.5rem; border-radius: 3px 3px 0 0; }
	.bar { position: absolute; inset: auto 0 0; height: 4px; background: rgba(90, 90, 90, 0.9); }
	.bar span { display: block; height: 100%; background: var(--red); }
	.new:has(+ .bar) { display: none; }
	.title, .sub { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-right: 0.5rem; }
	.title { margin-top: 0.5rem; font-size: 0.875rem; font-weight: 500; color: #e5e5e5; }
	.sub { font-size: 0.78rem; color: var(--muted); }
</style>
