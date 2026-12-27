<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import { timeAgo } from '#lib/format';
	import { act } from './act';
	import DeleteButton from './DeleteButton.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let adding = $state(false);
	let saving = $state(false);
	let problem = $state('');
	let syncing = $state<number | 'all' | null>(null);
	let query = $state('');
	let category = $state<number | null>(null);

	const used = $derived(data.categories.filter((c) => data.channels.some((ch) => ch.category_id === c.id)));
	const shown = $derived(
		data.channels.filter(
			(ch) => (category === null || ch.category_id === category) && ch.name.toLowerCase().includes(query.trim().toLowerCase())
		)
	);
	const synced = (at: string) => {
		const ago = timeAgo(at.replace(' ', 'T') + 'Z');
		return ago === 'Today' ? 'Synced today' : `Synced ${ago}`;
	};
	const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
</script>

<div class="section-head">
	<div>
		<h1>Channels</h1>
		<p>New videos from these YouTube channels come in by themselves. Add single ones in <a class="link" href="?tab=picks">Videos &amp; playlists</a>.</p>
	</div>
	<div class="buttons">
		{#if data.channels.length}
			<form method="POST" action="?tab=channels&/syncAll" {@attach enhance(act({ busy: (b) => (syncing = b ? 'all' : null) }))}>
				<button class="btn" disabled={syncing !== null || !data.hasApiKey}>
					<span class={['spinner', { on: syncing === 'all' }]}><Icon name="sync" size={18} /></span>{syncing === 'all' ? 'Syncing…' : 'Sync all'}
				</button>
			</form>
		{/if}
		<button class="btn primary" onclick={() => { problem = ''; adding = true; }}><Icon name="plus" size={18} />Add channel</button>
	</div>
</div>

{#if data.channels.length}
	{#if data.channels.length > 5}
		<div class="tools">
			<label class="find"><Icon name="search" size={18} /><span class="sr-only">Find a channel</span><input bind:value={query} type="text" placeholder="Find a channel" /></label>
			{#if used.length > 1}
				<div class="chips" role="group" aria-label="Filter by category">
					<button class="chip" aria-pressed={category === null} onclick={() => (category = null)}>All</button>
					{#each used as c (c.id)}<button class="chip" aria-pressed={category === c.id} onclick={() => (category = c.id)}>{c.name}</button>{/each}
				</div>
			{/if}
		</div>
	{/if}

	<ul class="list">
		{#each shown as ch (ch.id)}
			{const failed = $derived(ch.last_error && data.hasApiKey)}
			<li>
				<span class="logo">{ch.name[0]}{#if ch.thumbnail}<img src={ch.thumbnail} alt="" loading="lazy" referrerpolicy="no-referrer" onerror={(e) => (e.currentTarget as HTMLElement).remove()} />{/if}</span>
				<div class="main">
					<strong>{ch.name}</strong>
					<span class="sub">{ch.category_name} · {plural(ch.approved, 'video')}{#if ch.rejected}{' '}· {ch.rejected} filtered out{/if}</span>
					{#if failed}<span class="error">{ch.last_error}</span>{/if}
				</div>
				<span class={['status', { bad: failed, off: !failed && !ch.last_synced_at }]}>{failed ? 'Sync failed' : ch.last_synced_at ? synced(ch.last_synced_at) : 'Not synced yet'}</span>
				<div class="acts">
					<form method="POST" action="?tab=channels&/syncChannel" {@attach enhance(act({ busy: (b) => (syncing = b ? ch.id : null) }))}>
						<input type="hidden" name="id" value={ch.id} />
						<button class="icon" aria-label="Sync {ch.name}" title="Sync now" disabled={syncing !== null || !data.hasApiKey}><span class={['spinner', { on: syncing === ch.id || syncing === 'all' }]}><Icon name="sync" size={20} /></span></button>
					</form>
					<DeleteButton action="?tab=channels&/removeChannel" id={ch.id} label="Remove {ch.name}" title="Remove {ch.name}?" confirm="Remove channel">
						Its videos will disappear from Mentes, including from everyone's lists and watch history. Any you added by hand stay. This can't be undone.
					</DeleteButton>
				</div>
			</li>
		{:else}
			<li class="none">No channels match. <button class="text" onclick={() => { query = ''; category = null; }}>Clear filters</button></li>
		{/each}
	</ul>
{:else}
	<div class="blank">
		<Icon name="channel" size={40} />
		<h2>Add your first channel</h2>
		<p>Pick a YouTube channel you trust. Mentes brings in its videos and leaves out any that break the category's rules.</p>
	</div>
{/if}

{#if adding}
	<Modal title="Add a channel" onclose={() => !saving && (adding = false)}>
		<form class="stack" method="POST" action="?tab=channels&/addChannel" {@attach enhance(act({ busy: (b) => (saving = b), done: () => (adding = false), error: (t) => (problem = t) }))}>
			<label class="field">YouTube channel
				<input name="input" placeholder="@scishowkids" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-describedby="channel-hint" />
				<small id="channel-hint">Paste its link, @handle or channel ID.</small>
			</label>
			<label class="field">Category
				<select name="category_id" required>{#each data.categories as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select>
				<small>Decides which rules apply and which profiles can watch.</small>
			</label>
			{#if problem}<p class="error" role="alert">{problem}</p>{/if}
			<div class="foot">
				<button type="button" class="btn" disabled={saving} onclick={() => (adding = false)}>Cancel</button>
				<button class="btn red" disabled={saving}>{saving ? 'Adding videos…' : 'Add channel'}</button>
			</div>
		</form>
	</Modal>
{/if}
