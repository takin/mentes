<script lang="ts">
	import { untrack } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';

	/** Edits a comma-separated list as removable chips. Posts the same comma-separated text. */
	let { name, value }: { name: string; value: string } = $props();
	const split = (s: string) => s.split(',').map((w) => w.trim()).filter(Boolean);
	const merge = (a: string[], b: string[]) => [...new Set([...a, ...b])];

	let words = $state(untrack(() => merge(split(value), [])));
	let draft = $state('');

	function commit() {
		words = merge(words, split(draft));
		draft = '';
	}
	function onkeydown(e: KeyboardEvent) {
		if (e.isComposing) return;
		if (e.key === ',' || (e.key === 'Enter' && draft.trim())) {
			e.preventDefault();
			commit();
		} else if (e.key === 'Backspace' && !draft) words = words.slice(0, -1);
	}
</script>

<div class="field">
	<label for="{name}-draft">Blocked words</label>
	<div class="well">
		{#each words as w (w)}
			<span class="word">{w}<button type="button" aria-label="Unblock {w}" onclick={() => (words = words.filter((x) => x !== w))}><Icon name="close" size={12} /></button></span>
		{/each}
		<input id="{name}-draft" type="text" bind:value={draft} {onkeydown} onblur={commit} placeholder={words.length ? 'Add another' : 'Type a word, then Enter'} autocomplete="off" />
	</div>
	<small>Skips videos with any of these in the title or description.</small>
	<!-- Includes a word that was typed but not yet turned into a chip. -->
	<input type="hidden" {name} value={merge(words, split(draft)).join(', ')} />
</div>

<style>
	.well { display: flex; flex-wrap: wrap; gap: 0.4rem; padding: 0.4rem; background: rgba(22, 22, 22, 0.7); border: 1px solid rgba(128, 128, 128, 0.7); border-radius: var(--radius); }
	.well:focus-within { outline: 2px solid #fff; outline-offset: 1px; }
	.word { display: inline-flex; align-items: center; padding-left: 0.7rem; border-radius: 1rem; background: #474747; color: #fff; font-size: 0.88rem; }
	.word button { display: grid; place-items: center; width: 2rem; height: 2rem; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--soft); }
	.word button:hover { color: #fff; }
	.well input:not([type='checkbox'], [type='hidden']) { flex: 1 1 9rem; width: auto; min-width: 0; min-height: 2rem; padding: 0 0.4rem; border: 0; background: none; outline: 0; }
</style>
