<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	let { data } = $props();
</script>

<svelte:head><title>{data.q ? `${data.q} · ` : ''}Search · Mentes</title></svelte:head>
<main class="page-pad">
	{#if data.videos.length}
		<div class="page-head"><h1>Results for “{data.q}”</h1></div>
		<div class="grid">{#each data.videos as v (v.id)}<Card video={v} />{/each}</div>
	{:else if data.q}
		<div class="page-head"><h1>No matches for “{data.q}”</h1></div>
		<p class="empty">Try fewer or different words, or <a href="/">browse from the home page</a>.</p>
	{:else}
		<div class="page-head"><h1>Search</h1></div>
		<p class="empty">Type a title or topic in the search box above.</p>
	{/if}
</main>
