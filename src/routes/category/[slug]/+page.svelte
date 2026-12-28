<script lang="ts">
	import Card from '#lib/components/Card.svelte';
	import { keepOrder } from '#lib/shuffle';
	import { page } from '$app/state';
	let { data } = $props();
	$effect(() => keepOrder(page.url.pathname, data.seed));
</script>

<svelte:head><title>{data.category.name} · Mentes</title></svelte:head>
<main class="page-pad">
	<div class="page-head">
		<h1>{data.category.name}</h1>
		{#if data.page > 1}<span class="muted">Page {data.page}</span>{/if}
	</div>
	{#if data.videos.length}
		<div class="grid">
			{#each data.videos as v (v.id)}<Card video={v} progress={data.progress[v.id]} />{/each}
		</div>
	{:else}
		<p class="empty">No videos in this category yet.</p>
	{/if}
	{#if data.hasMore || data.page > 1}
		<nav class="pager" aria-label="Pages">
			{#if data.page > 1}<a class="btn" href="?page={data.page - 1}&seed={data.seed}">Previous</a>{/if}
			{#if data.hasMore}<a class="btn" href="?page={data.page + 1}&seed={data.seed}">Next page</a>{/if}
		</nav>
	{/if}
</main>
