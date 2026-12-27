<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let reason = $state<string | null>(null);

	const label = (r: string) => {
		const s = r.replace(/(\d+)s$/, (_, n) => `${+(n / 60).toFixed(1)} min`);
		return s[0].toUpperCase() + s.slice(1);
	};
	const reasons = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const r of data.rejected) counts.set(r.reject_reason, (counts.get(r.reject_reason) ?? 0) + 1);
		return [...counts].sort((a, b) => b[1] - a[1]);
	});
	const shown = $derived(reason === null ? data.rejected : data.rejected.filter((r) => r.reject_reason === reason));
</script>

<div class="section-head">
	<div>
		<h1>Filtered out</h1>
		<p>The latest videos your category rules turned away. If good ones show up here, loosen the rules in <a class="link" href="?tab=categories">Categories</a>.</p>
	</div>
</div>

{#if data.rejected.length}
	{#if reasons.length > 1}
		<div class="tools">
			<div class="chips" role="group" aria-label="Filter by reason">
				<button class="chip" aria-pressed={reason === null} onclick={() => (reason = null)}>All</button>
				{#each reasons as [r, n] (r)}<button class="chip" aria-pressed={reason === r} onclick={() => (reason = r)}>{label(r)} <span>{n}</span></button>{/each}
			</div>
		</div>
	{/if}
	<ul class="list">
		{#each shown as r (r.id)}
			<li>
				<img class="shot" src="https://i.ytimg.com/vi/{r.id}/mqdefault.jpg" alt="" loading="lazy" />
				<div class="main"><strong>{r.title}</strong><span class="sub">{r.channel_name}</span></div>
				<span class="status off">{label(r.reject_reason)}</span>
				<div class="acts"><a class="icon" href="https://www.youtube.com/watch?v={r.id}" target="_blank" rel="noreferrer" aria-label="Check {r.title} on YouTube" title="Check on YouTube"><Icon name="external" size={20} /></a></div>
			</li>
		{/each}
	</ul>
{:else}
	<div class="blank"><Icon name="filter" size={40} /><h2>Nothing filtered out</h2><p>Videos that break a category's rules will be listed here after a sync.</p></div>
{/if}
