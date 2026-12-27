<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import AddToList from '#lib/components/AddToList.svelte';
	import Card from '#lib/components/Card.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Player from '#lib/components/Player.svelte';
	import { formatRuntime, isFresh, timeAgo } from '#lib/format';

	let { data } = $props();
	let expanded = $state(false);
	let cameFromApp = false;

	const start = $derived(data.start > 5 && data.start < data.video.duration - 30 ? data.start : 0);
	const long = $derived(data.video.description.length > 320 || data.video.description.split('\n').length > 4);

	afterNavigate((nav) => {
		cameFromApp ||= nav.from !== null;
		expanded = false;
	});
	function back(e: MouseEvent) {
		if (!cameFromApp) return; // opened directly: follow the link home
		e.preventDefault();
		history.back();
	}
</script>

<svelte:head><title>{data.video.title} · Mentes</title></svelte:head>
<main>
	<header>
		<a class="back" href="/" onclick={back}><Icon name="back" size={28} /><span>Back to browse</span></a>
		<a class="brand" href="/">MENTES</a>
	</header>
	<div class="player">
		{#key data.video.id}<Player videoId={data.video.id} title={data.video.title} {start} remainingMs={data.remainingMs} domain={data.playerDomain} />{/key}
	</div>
	<div class="info">
		<div class="lead">
			<h1>{data.video.title}</h1>
			<p class="facts">
				{#if isFresh(data.video.published_at)}<span class="fresh">New</span>{/if}
				<span>{timeAgo(data.video.published_at)}</span>
				<span class="pill">{formatRuntime(data.video.duration)}</span>
			</p>
			{#key data.video.id}<AddToList videoId={data.video.id} playlists={data.playlists} />{/key}
			{#if data.video.description}
				<div class={['desc', { clamp: long && !expanded }]}>{data.video.description}</div>
				{#if long}<button class="more" aria-expanded={expanded} onclick={() => (expanded = !expanded)}>{expanded ? 'Show less' : 'Show more'}</button>{/if}
			{/if}
		</div>
		<dl>
			<div><dt>Channel:</dt> <dd>{data.video.channel_name}</dd></div>
			<div><dt>Category:</dt> <dd><a class="link" href="/category/{data.video.category_slug}">{data.video.category_name}</a></dd></div>
		</dl>
	</div>
	{#if data.related.length}
		<h2>More Like This</h2>
		<div class="grid">{#each data.related as v (v.id)}<Card video={v} />{/each}</div>
	{/if}
</main>

<style>
	main { --bar: 3.75rem; padding-bottom: 4rem; }
	header { display: flex; align-items: center; justify-content: space-between; height: var(--bar); padding: 0 var(--pad); background: #000; }
	.back { display: flex; align-items: center; gap: 0.75rem; min-height: 2.75rem; font-weight: 600; }
	.back :global(svg) { transition: transform 0.25s var(--ease-out); }
	.back:hover :global(svg) { transform: translateX(-4px); }
	.player { width: 100%; height: min(56.25vw, calc(100dvh - var(--bar))); background: #000; }
	.player :global(iframe) { display: block; width: 100%; height: 100%; border: 0; }
	.info { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 1fr); gap: 1.5rem 3rem; padding: 2rem var(--pad) 3rem; }
	.lead { display: grid; gap: 1.1rem; justify-items: start; }
	h1 { font-size: clamp(1.5rem, 3vw, 2.6rem); font-weight: 800; letter-spacing: -0.01em; }
	h2 { padding: 0 var(--pad); margin-bottom: 1rem; font-size: 1.45rem; }
	.desc { max-width: 75ch; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--soft); line-height: 1.6; }
	.clamp { display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
	.more { min-height: 2.75rem; margin-top: -0.75rem; padding: 0; border: 0; background: none; font-weight: 600; }
	.more:hover { text-decoration: underline; }
	dl { margin: 0; display: grid; gap: 0.6rem; align-content: start; font-size: 0.95rem; }
	dt { display: inline; color: var(--muted); }
	dd { display: inline; margin: 0; }
	@media (max-width: 800px) { .info { grid-template-columns: minmax(0, 1fr); padding-top: 1.25rem; } }
</style>
