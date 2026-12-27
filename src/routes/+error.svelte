<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head><title>{page.status} · Mentes</title></svelte:head>
<main>
	<h1>{page.status === 404 ? 'Lost your way?' : 'Something went wrong'}</h1>
	<p>
		{#if page.status === 404}We can't find that page. There's plenty more to watch on the home page.
		{:else if page.status === 403}This page is only for the parent profile.
		{:else}{page.error?.message ?? 'Please try again.'}{/if}
	</p>
	<a class="btn primary" href="/">Mentes Home</a>
	<span class="code">Error <strong>{page.status}</strong></span>
</main>

<style>
	main { min-height: 100dvh; display: grid; place-content: center; justify-items: center; gap: 1.5rem; padding: 2rem; text-align: center; background: radial-gradient(circle at 50% 40%, #2b2b2b, #0b0b0b 70%); }
	h1 { font-size: clamp(2rem, 5vw, 3.75rem); }
	p { max-width: 36rem; font-size: 1.15rem; color: var(--soft); }
	.code { padding-left: 0.8rem; border-left: 2px solid var(--red); color: var(--soft); }
</style>
