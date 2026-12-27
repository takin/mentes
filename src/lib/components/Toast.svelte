<script lang="ts">
	import { fly } from 'svelte/transition';
	import Icon from './Icon.svelte';
	import { ui } from '#lib/ui.svelte';
</script>

<div class="toasts" aria-live="polite">
	{#if ui.toast}
		<div class={['toast', { bad: ui.toast.bad }]} transition:fly={{ y: 24, duration: 260 }}>
			{#if !ui.toast.bad}<Icon name="check" size={20} />{/if}{ui.toast.text}
			{#if ui.toast.undo}<button onclick={() => { const undo = ui.toast?.undo; ui.toast = null; undo?.(); }}>Undo</button>{/if}
		</div>
	{/if}
</div>

<style>
	.toasts { position: fixed; z-index: 90; inset: auto 0 2rem; display: grid; place-items: center; pointer-events: none; }
	.toast { display: flex; align-items: center; gap: 0.6rem; max-width: calc(100vw - 2rem); padding: 0.8rem 1.2rem; border-radius: var(--radius); background: #fff; color: #000; font-weight: 600; box-shadow: 0 8px 30px rgba(0, 0, 0, 0.6); }
	.toast button { pointer-events: auto; min-height: 2.75rem; margin: -0.8rem -0.6rem -0.8rem 0.2rem; padding: 0 0.6rem; border: 0; background: none; color: #b20710; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
	.toast button:focus-visible { outline-color: #000; outline-offset: -4px; }
	.toast.bad { background: #7a1016; color: #fff; }
</style>
