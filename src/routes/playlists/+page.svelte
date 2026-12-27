<script lang="ts">
	import { enhance } from '$app/forms';
	import Row from '#lib/components/Row.svelte';
	import { removeFromList } from '#lib/ui.svelte';
	let { data } = $props();
</script>

<svelte:head><title>My Lists · Mentes</title></svelte:head>
<main class="page-pad">
	<div class="page-head"><h1>My Lists</h1></div>
	{#each data.lists as l (l.id)}
		<section>
			{#if l.videos.length}<Row title={l.name} videos={l.videos} onremove={(v) => removeFromList(v.id, l.id)} />{:else}<h2>{l.name}</h2><p class="empty">This list is empty.</p>{/if}
			<form
				method="POST"
				action="?/delete"
				onsubmit={(e) => !confirm(`Delete the list “${l.name}”? The videos stay in your library.`) && e.preventDefault()}
				{@attach enhance()}
			>
				<span class="muted">{l.videos.length} video{l.videos.length === 1 ? '' : 's'}</span>
				<input type="hidden" name="id" value={l.id} />
				<button type="submit" aria-label="Delete list {l.name}">Delete list</button>
			</form>
		</section>
	{:else}
		<p class="empty">No lists yet. Hover a video and press +, or open one and choose “My Lists”.</p>
	{/each}
</main>

<style>
	section { margin-bottom: 2.5rem; }
	section :global(.row) { margin-bottom: 0.5rem; }
	h2 { padding: 0 var(--pad); font-size: 1.3rem; }
	form { display: flex; align-items: center; gap: 1rem; padding: 0 var(--pad); font-size: 0.875rem; }
	button { min-height: 2.75rem; padding: 0; border: 0; background: none; color: var(--soft); text-decoration: underline; text-underline-offset: 3px; }
	button:hover { color: #ff7a70; }
</style>
