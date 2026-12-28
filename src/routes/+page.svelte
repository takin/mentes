<script lang="ts">
	import Hero from '#lib/components/Hero.svelte';
	import Row from '#lib/components/Row.svelte';
	import { keepOrder } from '#lib/shuffle';
	import { page } from '$app/state';
	let { data } = $props();
	$effect(() => keepOrder(page.url.pathname, data.seed));
	const progress = $derived(new Map(Object.entries(data.progress)));
</script>

<svelte:head><title>Mentes</title></svelte:head>
{#if data.hero}
	<main>
		<Hero video={data.hero.video} label={data.hero.label} description={data.hero.description} />
		<div class="rows">
			<Row title="Continue Watching" videos={data.resume} {progress} />
			<Row title="New Videos" videos={data.fresh} {progress} />
			{#each data.sections as s (s.slug)}
				<Row title={s.name} href="/category/{s.slug}" videos={s.videos} {progress} />
			{/each}
		</div>
	</main>
{:else}
	<main class="page-pad">
		<div class="page-head"><h1>Nothing to watch yet</h1></div>
		<p class="empty">
			No videos have been approved for this profile.
			{#if data.profile?.is_admin}Add channels in <a href="/admin">Manage</a> and run a sync.{:else}Ask a parent to add some channels.{/if}
		</p>
	</main>
{/if}

<style>
	main { padding-bottom: 3rem; }
	.rows { position: relative; z-index: 2; margin-top: clamp(-9rem, -7.5vw, -4rem); }
	@media (max-width: 800px) { .rows { margin-top: 0; } }
</style>
