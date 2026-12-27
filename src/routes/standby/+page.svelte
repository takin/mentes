<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import Icon from '#lib/components/Icon.svelte';
	import { formatDuration } from '#lib/format';

	let { data } = $props();
	let left = $derived(data.standbyMs);

	// Refreshing leaves this page once the server says the cooldown is over. The regular check
	// picks up a parent changing the limit in the meantime.
	$effect(() => {
		const end = Date.now() + data.standbyMs;
		let next = Date.now() + 30000;
		const timer = setInterval(() => {
			left = Math.max(0, end - Date.now());
			if ((left && Date.now() < next) || !navigator.onLine) return;
			next = Date.now() + 30000;
			refreshAll();
		}, 1000);
		return () => clearInterval(timer);
	});
</script>

<svelte:head><title>Standby · Mentes</title></svelte:head>
<main>
	<Icon name="moon" size={56} />
	<h1>Standby</h1>
	<p>Viewing time is up. You can watch again in</p>
	<p class="clock" role="timer">{formatDuration(Math.ceil(left / 1000))}</p>
	<div class="actions">
		<a class="btn" href="/profiles">Switch profile</a>
		{#if data.profile?.is_admin}<a class="btn" href="/admin?tab=profiles">Manage</a>{/if}
	</div>
</main>

<style>
	main { min-height: 100dvh; display: grid; align-content: center; justify-items: center; gap: 1rem; padding: 2rem var(--pad); background: #000; text-align: center; }
	main > :global(svg) { color: var(--muted); }
	h1 { font-size: clamp(2rem, 5vw, 3.5rem); font-weight: 800; }
	p { color: var(--muted); }
	.clock { color: #fff; font-size: clamp(3rem, 12vw, 7rem); font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
	.actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.75rem; margin-top: 1.5rem; }
</style>
