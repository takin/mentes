<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import Icon from './Icon.svelte';
	import { addToList, removeFromList } from '#lib/ui.svelte';

	let { videoId, playlists }: { videoId: string; playlists: { id: number; name: string; has: number }[] } = $props();
	let open = $state(false);
	let name = $state('');
	let busy = $state(false);
	let root: HTMLDivElement;

	// Changes made here, on top of what the page loaded, so ticks and new lists show straight away.
	const changed = new SvelteMap<number, { id: number; name: string; has: boolean }>();
	const lists = $derived([
		...playlists.map((p) => changed.get(p.id) ?? { ...p, has: !!p.has }),
		...[...changed.values()].filter((c) => !playlists.some((p) => p.id === c.id))
	]);
	const saved = $derived(lists.some((l) => l.has));

	async function toggle(list: { id: number; name: string; has: boolean }) {
		if (busy) return;
		busy = true;
		const mark = (has: boolean) => changed.set(list.id, { id: list.id, name: list.name, has });
		const ok = list.has ? await removeFromList(videoId, list.id, () => mark(true)) : await addToList(videoId, { id: list.id });
		if (ok) mark(!list.has);
		busy = false;
	}
	async function create() {
		if (busy || !name.trim()) return;
		busy = true;
		const list = await addToList(videoId, { name: name.trim() });
		if (list) {
			changed.set(list.id, { ...list, has: true });
			name = '';
		}
		busy = false;
	}
</script>

<svelte:window onclick={(e) => open && !root.contains(e.target as Node) && (open = false)} />

<div
	class="add"
	bind:this={root}
	role="presentation"
	onkeydown={(e) => {
		if (e.key === 'Escape' && open) {
			e.preventDefault();
			e.stopPropagation();
			open = false;
		}
	}}
>
	<button class="btn" aria-expanded={open} onclick={() => (open = !open)}><Icon name={saved ? 'check' : 'plus'} />My Lists</button>
	{#if open}
		<div class="menu">
			{#each lists as l (l.id)}
				<button class="item" role="checkbox" aria-checked={l.has} disabled={busy} onclick={() => toggle(l)}>
					<span>{l.name}</span><i class={['box', { on: l.has }]}>{#if l.has}<Icon name="check" size={16} />{/if}</i>
				</button>
			{/each}
			<form onsubmit={(e) => { e.preventDefault(); create(); }}>
				<input bind:value={name} placeholder="New list name" aria-label="New list name" maxlength="60" />
				<button class="btn small primary" disabled={busy || !name.trim()}>Create</button>
			</form>
		</div>
	{/if}
</div>

<style>
	.add { position: relative; }
	.menu { position: absolute; z-index: 20; top: calc(100% + 0.5rem); left: 0; width: min(20rem, calc(100vw - 2 * var(--pad))); max-height: 20rem; overflow-y: auto; background: var(--raised); border-radius: 6px; padding: 0.5rem; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.7); animation: rise 0.25s var(--ease-out); }
	.item { display: flex; align-items: center; justify-content: space-between; gap: 1rem; width: 100%; min-height: 2.75rem; padding: 0.4rem 0.7rem; text-align: left; border: 0; border-radius: var(--radius); background: none; }
	.item span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.item:hover { background: rgba(255, 255, 255, 0.1); }
	.box { flex: none; display: grid; place-items: center; width: 1.4rem; height: 1.4rem; border: 2px solid #8c8c8c; border-radius: 3px; transition: background-color 0.15s, border-color 0.15s; }
	.box.on { background: #fff; border-color: #fff; color: #000; }
	form { display: flex; align-items: center; gap: 0.5rem; padding: 0.4rem; }
	form .btn { min-height: 2.75rem; }
	/* On phones, span the screen instead of hanging off the button. */
	@media (max-width: 640px) {
		.add { position: static; }
		.menu { top: auto; left: var(--pad); right: var(--pad); width: auto; margin-top: 0.5rem; }
	}
</style>
