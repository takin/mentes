<script lang="ts">
	let { color, kid = false }: { color: string; kid?: boolean } = $props();
</script>

<svg viewBox="0 0 100 100" aria-hidden="true" style:--c={color}>
	<rect width="100" height="100" />
	<circle cx="30" cy="40" r={kid ? 7 : 5} />
	<circle cx="70" cy="40" r={kid ? 7 : 5} />
	{#if kid}<path class="grin" d="M27 58h46c0 14-10 23-23 23S27 72 27 58Z" />{:else}<path d="M28 63c10 11 34 11 45-3" />{/if}
</svg>

<style>
	svg { width: 100%; height: 100%; border-radius: var(--radius); background: linear-gradient(160deg, var(--c), color-mix(in oklab, var(--c), #000 32%)); }
	rect { fill: none; }
	circle, .grin { fill: #fff; }
	path:not(.grin) { fill: none; stroke: #fff; stroke-width: 6; stroke-linecap: round; }
</style>
