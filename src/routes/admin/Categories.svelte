<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import Switch from '#lib/components/Switch.svelte';
	import { act } from './act';
	import DeleteButton from './DeleteButton.svelte';
	import WordsInput from './WordsInput.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	type Category = PageData['categories'][number];

	let editing = $state.raw<Category | 'new' | null>(null);
	let saving = $state(false);
	let problem = $state('');
	// Limits are stored in seconds, but nobody thinks of a video as 3600 seconds long.
	let min = $state<number | null>(null);
	let max = $state<number | null>(null);
	let everyone = $state(false);
	const toMinutes = (s: number | null) => (s ? +(s / 60).toFixed(2) : null);
	const toSeconds = (m: number | null) => (m ? Math.round(m * 60) : '');

	function edit(c: Category | 'new') {
		problem = '';
		min = c === 'new' ? 2 : toMinutes(c.min_duration);
		max = c === 'new' ? null : toMinutes(c.max_duration);
		everyone = c !== 'new' && !!c.everyone;
		editing = c;
	}

	const names = new Intl.DisplayNames('en', { type: 'language' });
	const language = (code: string) => {
		try {
			return names.of(code) ?? code;
		} catch {
			return code;
		}
	};
	const common = ['en', 'id', 'ar', 'zh', 'nl', 'fr', 'de', 'hi', 'it', 'ja', 'ko', 'ms', 'pt', 'es', 'tr'];
	const languages = (current: string | null) =>
		[...new Set(current ? [current, ...common] : common)].sort((a, b) => language(a).localeCompare(language(b)));

	const words = (c: Category) => c.blocklist.split(',').filter((w) => w.trim()).length;
	function rules(c: Category) {
		const lo = toMinutes(c.min_duration);
		const hi = toMinutes(c.max_duration);
		const n = words(c);
		return [
			lo && hi ? `${lo} to ${hi} min` : lo ? `At least ${lo} min` : hi ? `Up to ${hi} min` : 'Any length',
			c.language ? language(c.language) : 'Any language',
			...(c.require_made_for_kids ? ['Made for kids only'] : []),
			...(n ? [`${n} blocked word${n === 1 ? '' : 's'}`] : [])
		];
	}
	// The admin profile sees everything, so it is never a choice.
	const viewers = $derived(data.profiles.filter((p) => !p.is_admin));
	const watching = (c: Category) =>
		c.everyone ? 'everyone' : viewers.filter((p) => p.categoryIds.includes(c.id)).map((p) => p.name).join(', ');
	const channelsIn = (c: Category) => data.channels.filter((ch) => ch.category_id === c.id).length;
	const picksIn = (c: Category) => data.picks.filter((p) => p.category_id === c.id).length;
</script>

<div class="section-head">
	<div>
		<h1>Categories</h1>
		<p>Each category is a row on the home page, with its own rules for what gets in and who can watch.</p>
	</div>
	<div class="buttons"><button class="btn primary" onclick={() => edit('new')}><Icon name="plus" size={18} />New category</button></div>
</div>

{#if data.categories.length}
	<ul class="list">
		{#each data.categories as c (c.id)}
			{const n = $derived(channelsIn(c))}
			{const inUse = $derived(n + picksIn(c) > 0)}
			<li>
				<div class="main">
					<strong>{c.name}</strong>
					{#if watching(c)}<span class="sub">For {watching(c)}</span>{:else}<span class="error">No profiles chosen, so only the admin sees it</span>{/if}
					<span class="tags">{#each rules(c) as r (r)}<span class="tag">{r}</span>{/each}</span>
				</div>
				<span class="status off">{n} channel{n === 1 ? '' : 's'}</span>
				<div class="acts">
					<button class="icon" aria-label="Edit {c.name}" title="Edit" onclick={() => edit(c)}><Icon name="edit" size={20} /></button>
					<DeleteButton action="?tab=categories&/deleteCategory" id={c.id} label="Delete {c.name}" title={inUse ? `${c.name} is still in use` : `Delete ${c.name}?`} confirm="Delete category" blocked={inUse}>
						{#if inUse}Remove its channels, videos and playlists first, then delete the category.{:else}Its row disappears from every profile's home page.{/if}
					</DeleteButton>
				</div>
			</li>
		{/each}
	</ul>
{:else}
	<div class="blank"><Icon name="folder" size={40} /><h2>No categories yet</h2><p>Create one before adding channels.</p></div>
{/if}

{#if editing}
	{const c = $derived(editing === 'new' ? null : editing)}
	<Modal title={c ? `Edit ${c.name}` : 'New category'} onclose={() => !saving && (editing = null)}>
		<form class="stack" method="POST" action="?tab=categories&/saveCategory" {@attach enhance(act({ busy: (b) => (saving = b), done: () => (editing = null), error: (t) => (problem = t) }))}>
			{#if c}<input type="hidden" name="id" value={c.id} />{/if}
			<label class="field">Name<input name="name" value={c?.name ?? ''} placeholder="Nature" maxlength="40" autocomplete="off" required /></label>
			<fieldset>
				<legend>Who can watch</legend>
				<Switch name="everyone" label="Everyone" hint="Every profile, including ones you add later." bind:checked={everyone} />
				{#if !everyone}
					{#each viewers as p (p.id)}<Switch name="profiles" value={p.id} label={p.name} checked={c ? p.categoryIds.includes(c.id) : false} />{/each}
				{/if}
			</fieldset>
			<fieldset>
				<legend>Video length in minutes</legend>
				<div class="pair">
					<label class="field">Shortest<input type="number" min="0" step="any" inputmode="decimal" placeholder="No limit" bind:value={min} /></label>
					<label class="field">Longest<input type="number" min={min || 0} step="any" inputmode="decimal" placeholder="No limit" bind:value={max} /></label>
				</div>
				<small>YouTube Shorts run up to 3 minutes. A higher minimum keeps them out.</small>
				<input type="hidden" name="min_duration" value={toSeconds(min)} />
				<input type="hidden" name="max_duration" value={toSeconds(max)} />
			</fieldset>
			<label class="field">Language
				<select name="language" value={c?.language ?? ''}>
					<option value="">Any language</option>
					{#each languages(c?.language ?? null) as l (l)}<option value={l}>{language(l)}</option>{/each}
				</select>
			</label>
			<WordsInput name="blocklist" value={c?.blocklist ?? ''} />
			<Switch name="require_made_for_kids" label="Made for kids only" hint="Accept only videos YouTube marks as made for kids." checked={!!c?.require_made_for_kids} />
			{#if c}<p class="note">Who can watch changes right away. The other rules apply to videos synced from now on.</p>{/if}
			{#if problem}<p class="error" role="alert">{problem}</p>{/if}
			<div class="foot">
				<button type="button" class="btn" disabled={saving} onclick={() => (editing = null)}>Cancel</button>
				<button class="btn red" disabled={saving}>{saving ? 'Saving…' : c ? 'Save' : 'Create category'}</button>
			</div>
		</form>
	</Modal>
{/if}
