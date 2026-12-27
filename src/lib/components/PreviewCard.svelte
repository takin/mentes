<script lang="ts">
	import { untrack } from 'svelte';
	import { expoOut } from 'svelte/easing';
	import Icon from './Icon.svelte';
	import { formatRuntime, isFresh, timeAgo } from '#lib/format';
	import { addToList, openInfo, QUICK_LIST, ui } from '#lib/ui.svelte';

	let { p }: { p: NonNullable<typeof ui.preview> } = $props();
	let added = $state(false);
	// Measured once: the closing animation still needs it after the shared state is cleared.
	const place = untrack(() => {
		const { left, top, width, height } = p.box;
		const w = Math.max(300, width * 1.45);
		const edge = 24;
		const x = Math.min(Math.max(left + width / 2 - w / 2, edge), document.documentElement.clientWidth - w - edge);
		// Centre the picture over the card; the panel then unfolds downwards.
		const y = Math.max(scrollY + 8, top + height / 2 - ((w * 9) / 16) * 0.62);
		return { w, x, y, dx: left - x, dy: top - y, from: width / w };
	});

	/** Grows out of the card it belongs to. Transform and opacity only, so it stays on the compositor. */
	function grow(_: Element, { dx, dy, from, duration }: { dx: number; dy: number; from: number; duration: number }) {
		return {
			duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duration,
			easing: expoOut,
			css: (t: number, u: number) =>
				`transform: translate(${dx * u}px, ${dy * u}px) scale(${from + (1 - from) * t}); opacity: ${Math.min(1, t * 2.5)}`
		};
	}
</script>

<div
	class="preview"
	role="presentation"
	style:left="{place.x}px"
	style:top="{place.y}px"
	style:width="{place.w}px"
	onpointerleave={() => (ui.preview = null)}
	in:grow|global={{ ...place, duration: 420 }}
	out:grow|global={{ ...place, duration: 240 }}
>
	<a class="pic" href="/watch/{p.video.id}" tabindex="-1" aria-label="Play {p.video.title}"><img src={p.video.thumbnail} alt="" /></a>
	{#if p.pct > 0}<div class="bar"><span style:width="{p.pct}%"></span></div>{/if}
	<div class="info">
		<div class="actions">
			<a class="round solid" href="/watch/{p.video.id}" aria-label="Play"><Icon name="play" size={20} /></a>
			{#if p.onremove}
				<button class="round" aria-label="Remove from this list" title="Remove from this list" onclick={() => { const remove = p.onremove; ui.preview = null; remove?.(); }}><Icon name="minus" size={20} /></button>
			{:else}
				<button
					class="round"
					aria-label="Add to {QUICK_LIST}"
					title="Add to {QUICK_LIST}"
					onclick={async () => (added = !!(await addToList(p.video.id, { name: QUICK_LIST })))}
				><Icon name={added ? 'check' : 'plus'} size={20} /></button>
			{/if}
			<button class="round more" aria-label="More info" title="More info" onclick={() => openInfo(p.video)}><Icon name="down" size={20} /></button>
		</div>
		<strong>{p.video.title}</strong>
		<p class="facts">
			{#if isFresh(p.video.published_at)}<span class="fresh">New</span>{/if}
			<span class="pill">{formatRuntime(p.video.duration)}</span><span>{timeAgo(p.video.published_at)}</span>
		</p>
		<p class="muted">{p.video.channel_name}</p>
	</div>
</div>

<style>
	.preview { position: absolute; z-index: 40; transform-origin: 0 0; border-radius: 6px; overflow: hidden; background: var(--sheet); box-shadow: 0 12px 36px rgba(0, 0, 0, 0.75); will-change: transform; }
	.pic { display: block; aspect-ratio: 16 / 9; background: #000; }
	img { width: 100%; height: 100%; object-fit: cover; }
	.bar { height: 4px; background: #5a5a5a; }
	.bar span { display: block; height: 100%; background: var(--red); }
	.info { padding: 1rem; display: grid; gap: 0.55rem; font-size: 0.9rem; }
	.actions { display: flex; gap: 0.5rem; }
	.more { margin-left: auto; }
	strong { font-size: 1rem; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
</style>
