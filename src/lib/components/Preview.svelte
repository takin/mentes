<script lang="ts">
	import PreviewCard from './PreviewCard.svelte';
	import { ui } from '#lib/ui.svelte';
</script>

{#each ui.preview ? [ui.preview] : [] as p (p.video.id)}<PreviewCard {p} />{/each}
