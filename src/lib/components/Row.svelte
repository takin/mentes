<script lang="ts">
	import Card from './Card.svelte';
	import Icon from './Icon.svelte';
	import type { VideoCard } from '#lib/server/types';
	import { ui } from '#lib/ui.svelte';

	let {
		title,
		href = null,
		videos,
		progress = new Map<string, number>(),
		onremove
	}: {
		title: string;
		href?: string | null;
		videos: VideoCard[];
		progress?: Map<string, number>;
		/** Shows a remove button on every card. */
		onremove?: (video: VideoCard) => void;
	} = $props();

	let scroller = $state<HTMLDivElement>();
	let pages = $state(1);
	let current = $state(0);
	let atStart = $state(true);
	let atEnd = $state(true);

	function measure() {
		if (!scroller) return;
		const { scrollLeft, clientWidth, scrollWidth } = scroller;
		const max = scrollWidth - clientWidth;
		atStart = scrollLeft < 8;
		atEnd = scrollLeft > max - 8;
		pages = max < 8 ? 1 : Math.ceil(scrollWidth / clientWidth);
		current = atEnd ? pages - 1 : Math.min(pages - 1, Math.round(scrollLeft / clientWidth));
	}
	function onscroll() {
		ui.preview = null;
		measure();
	}

	$effect(() => {
		videos.length;
		if (!scroller) return;
		const ro = new ResizeObserver(measure);
		ro.observe(scroller);
		return () => ro.disconnect();
	});

	function turn(dir: 1 | -1) {
		if (!scroller) return;
		const pad = parseFloat(getComputedStyle(scroller).paddingLeft);
		scroller.scrollBy({ left: dir * (scroller.clientWidth - 2 * pad), behavior: 'smooth' });
	}
</script>

{#if videos.length}
	<section class="row">
		<div class="head">
			<h2>
				{#if href}<a {href}>{title}<span class="explore">Explore all</span><span class="chev"><Icon name="right" size={14} /></span></a>{:else}{title}{/if}
			</h2>
			{#if pages > 1}
				<div class="dots" aria-hidden="true">
					{#each { length: pages } as _, i (i)}<span class={{ on: i === current }}></span>{/each}
				</div>
			{/if}
		</div>
		<div class="wrap">
			<button class="arrow left" aria-label="Previous in {title}" disabled={atStart} onclick={() => turn(-1)}><Icon name="left" size={40} /></button>
			<div class="scroller" bind:this={scroller} {onscroll}>
				{#each videos as v (v.id)}
					<div class="cell">
						<Card video={v} progress={progress.get(v.id)} onremove={onremove && (() => onremove(v))} />
						{#if onremove}
							<button class="remove" aria-label="Remove {v.title} from {title}" title="Remove from {title}" onclick={() => onremove(v)}><span><Icon name="close" size={14} /></span></button>
						{/if}
					</div>
				{/each}
			</div>
			<button class="arrow right" aria-label="Next in {title}" disabled={atEnd} onclick={() => turn(1)}><Icon name="right" size={40} /></button>
		</div>
	</section>
{/if}

<style>
	.row { margin-bottom: clamp(1.75rem, 3vw, 2.75rem); }
	.head { display: flex; align-items: end; justify-content: space-between; padding: 0 var(--pad); margin-bottom: 0.25rem; }
	h2 { font-size: clamp(1.05rem, 1.5vw, 1.45rem); font-weight: 600; color: #e5e5e5; }
	h2 a { display: inline-flex; align-items: center; transition: color 0.2s; }
	h2 a:hover { color: #fff; }
	.explore { font-size: 0.8rem; max-width: 0; opacity: 0; overflow: hidden; white-space: nowrap; translate: -0.5rem 0; transition: max-width 0.5s var(--ease), opacity 0.4s, translate 0.5s var(--ease); }
	.chev { margin-left: 0.4rem; opacity: 0; transition: opacity 0.2s; }
	.row:hover .chev, h2 a:focus-visible .chev { opacity: 1; }
	h2 a:hover .explore, h2 a:focus-visible .explore { max-width: 7rem; opacity: 1; translate: 0.7rem 0; }
	h2 a:hover .chev { margin-left: 1rem; }
	.dots { display: flex; gap: 2px; opacity: 0; transition: opacity 0.3s; }
	.dots span { width: 0.8rem; height: 2px; background: #4d4d4d; transition: background-color 0.3s; }
	.dots .on { background: #aaa; }
	.row:hover .dots { opacity: 1; }

	.wrap { position: relative; }
	.scroller { --n: 6; display: flex; gap: var(--gap); overflow-x: auto; overscroll-behavior-x: contain; padding: 0.35rem var(--pad); scroll-snap-type: x mandatory; scroll-padding: 0 var(--pad); scrollbar-width: none; }
	.scroller::-webkit-scrollbar { display: none; }
	.cell { position: relative; flex: 0 0 calc((100% - (var(--n) - 1) * var(--gap)) / var(--n)); min-width: 0; scroll-snap-align: start; }
	@media (max-width: 1400px) { .scroller { --n: 5; } }
	@media (max-width: 1100px) { .scroller { --n: 4; } }
	@media (max-width: 800px) { .scroller { --n: 3.25; --gap: 0.5rem; } }
	@media (max-width: 560px) { .scroller { --n: 2.2; } }

	/* The tap area is larger than the visible disc. */
	.remove { position: absolute; top: 0; right: 0; display: grid; place-items: center; width: 2.75rem; height: 2.75rem; padding: 0; border: 0; background: none; transition: opacity 0.2s; }
	.remove span { display: grid; place-items: center; width: 1.75rem; height: 1.75rem; border-radius: 50%; background: rgba(20, 20, 20, 0.85); transition: background-color 0.2s; }
	.remove:hover span { background: var(--red); }
	@media (hover: hover) {
		.remove { opacity: 0; }
		.cell:hover .remove, .remove:focus-visible { opacity: 1; }
	}

	.arrow { position: absolute; z-index: 5; top: 0; bottom: 0; width: calc(var(--pad) - var(--gap)); padding: 0; border: 0; display: grid; place-items: center; background: rgba(20, 20, 20, 0.5); opacity: 0; transition: opacity 0.25s, background-color 0.25s; }
	.arrow.left { left: 0; }
	.arrow.right { right: 0; }
	.arrow :global(svg) { transition: transform 0.2s var(--ease-out); }
	.arrow:hover { background: rgba(20, 20, 20, 0.75); }
	.arrow:hover :global(svg) { transform: scale(1.25); }
	.wrap:hover .arrow, .arrow:focus-visible { opacity: 1; }
	.wrap .arrow:disabled { opacity: 0; pointer-events: none; }
	@media (hover: none) { .arrow, .dots { display: none; } }
</style>
