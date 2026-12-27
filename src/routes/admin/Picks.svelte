<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import { formatDuration, timeAgo } from '#lib/format';
	import type { FoundPlaylist, FoundVideo } from '#lib/server/youtube';
	import { act } from './act';
	import DeleteButton from './DeleteButton.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let kind = $state<'video' | 'playlist'>('video');
	let picked = $state<number | null>(null);
	// Falls back to the first category, also when the chosen one has been deleted.
	const category = $derived(data.categories.find((c) => c.id === picked) ?? data.categories[0]);
	let q = $state('');
	let searching = $state(false);
	let problem = $state('');
	let results = $state.raw<(FoundVideo | FoundPlaylist)[] | null>(null);
	let adding = $state<string | null>(null);

	const search: SubmitFunction = () => {
		searching = true;
		problem = '';
		return async ({ result }) => {
			searching = false;
			if (result.type === 'success') results = result.data?.results ?? [];
			else problem = (result.type === 'failure' && result.data?.error) || 'Search did not work. Please try again.';
		};
	};

	const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
	const rule = (r: string) => r.replace(/(\d+)s$/, (_, n) => `${+(n / 60).toFixed(1)} min`);
	const addedTo = (r: FoundVideo | FoundPlaylist) =>
		data.picks.find((p) => p.youtube_id === r.id)?.category_name ?? (r.kind === 'video' ? r.added : null);
	const link = (kind: string, id: string) => `https://www.youtube.com/${kind === 'video' ? 'watch?v' : 'playlist?list'}=${id}`;
</script>

<div class="section-head">
	<div>
		<h1>Videos &amp; playlists</h1>
		<p>Search YouTube and add just the ones you want, without following the whole channel.</p>
	</div>
</div>

{#if category}
	<form class="search" method="POST" action="?tab=picks&/search" {@attach enhance(search)}>
		<div class="chips" role="group" aria-label="What to search for">
			<button type="button" class="chip" aria-pressed={kind === 'video'} onclick={() => { kind = 'video'; results = null; }}>Videos</button>
			<button type="button" class="chip" aria-pressed={kind === 'playlist'} onclick={() => { kind = 'playlist'; results = null; }}>Playlists</button>
		</div>
		<input type="hidden" name="kind" value={kind} />
		<div class="bar">
			<label class="words"><span class="sr-only">Keywords</span><input name="q" type="text" bind:value={q} placeholder={kind === 'video' ? 'volcano experiment' : 'learn python'} maxlength="100" autocomplete="off" required /></label>
			<label class="into"><span>Add to</span>
				<select name="category_id" value={category.id} onchange={(e) => (picked = Number(e.currentTarget.value))}>{#each data.categories as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select>
			</label>
			<button class="btn primary" disabled={searching || !data.hasApiKey}>{searching ? 'Searching…' : 'Search'}</button>
		</div>
		{#if problem}<p class="error" role="alert">{problem}</p>{/if}
	</form>

	{#if results}
		<div class="between"><h2>Results</h2><button class="text" onclick={() => (results = null)}>Clear results</button></div>
		<ul class="list">
			{#each results as r (r.id)}
				{const added = $derived(addedTo(r))}
				{const broken = $derived(r.kind === 'video' ? r.breaks[category.id] : undefined)}
				<li>
					<img class="shot" src={r.thumbnail} alt="" loading="lazy" referrerpolicy="no-referrer" />
					<div class="main">
						<strong>{r.title}</strong>
						<span class="sub">{r.channel} · {r.kind === 'video' ? `${formatDuration(r.duration)} · ${timeAgo(r.published_at)}` : plural(r.count, 'video')}</span>
						{#if broken && !added}<span class="warn">Breaks a {category.name} rule: {rule(broken)}. Adding it allows it anyway.</span>{/if}
					</div>
					<div class="acts">
						<a class="icon" href={link(r.kind, r.id)} target="_blank" rel="noreferrer" aria-label="Check {r.title} on YouTube" title="Check on YouTube"><Icon name="external" size={20} /></a>
					</div>
					{#if added}
						<span class="status">In {added}</span>
					{:else}
						<form method="POST" action="?tab=picks&/addPick" {@attach enhance(act({ busy: (b) => (adding = b ? r.id : null) }))}>
							<input type="hidden" name="kind" value={r.kind} />
							<input type="hidden" name="youtube_id" value={r.id} />
							<input type="hidden" name="category_id" value={category.id} />
							<button class="btn small" disabled={adding !== null} aria-label="Add {r.title} to {category.name}">{adding === r.id ? 'Adding…' : 'Add'}</button>
						</form>
					{/if}
				</li>
			{:else}
				<li class="none">Nothing found. Try other words.</li>
			{/each}
		</ul>
	{/if}

	{#if data.picks.length}
		<div class="between"><h2>Added by you</h2></div>
		<ul class="list">
			{#each data.picks as p (p.id)}
				<li>
					<img class="shot" src={p.thumbnail} alt="" loading="lazy" referrerpolicy="no-referrer" />
					<div class="main">
						<strong>{p.title}</strong>
						<span class="sub">{p.category_name} · {p.channel_name}{#if p.kind === 'playlist'}{' '}· {plural(p.approved, 'video')}{#if p.rejected}{' '}· {p.rejected} filtered out{/if}{/if}</span>
					</div>
					{#if p.kind === 'playlist'}<span class="tag">Playlist</span>{/if}
					<div class="acts">
						{#if p.kind === 'playlist'}
							<form method="POST" action="?tab=picks&/addPick" {@attach enhance(act({ busy: (b) => (adding = b ? p.youtube_id : null) }))}>
								<input type="hidden" name="kind" value="playlist" />
								<input type="hidden" name="youtube_id" value={p.youtube_id} />
								<input type="hidden" name="category_id" value={p.category_id} />
								<button class="icon" aria-label="Check {p.title} for new videos" title="Check for new videos" disabled={adding !== null || !data.hasApiKey}><span class={['spinner', { on: adding === p.youtube_id }]}><Icon name="sync" size={20} /></span></button>
							</form>
						{/if}
						<DeleteButton action="?tab=picks&/removePick" id={p.id} label="Remove {p.title}" title="Remove this {p.kind}?" confirm="Remove {p.kind}">
							{p.kind === 'playlist' ? `The ${plural(p.approved, 'video')} it brought in` : 'It'} will disappear from Mentes, including from everyone's lists and watch history. Videos from a channel you follow can come back when it syncs.
						</DeleteButton>
					</div>
				</li>
			{/each}
		</ul>
	{:else if !results}
		<div class="blank"><Icon name="search" size={40} /><h2>Nothing added by hand yet</h2><p>Search above, then add a video or a whole playlist to the category you choose.</p></div>
	{/if}
{:else}
	<div class="blank"><Icon name="folder" size={40} /><h2>No categories yet</h2><p>Create one in <a class="link" href="?tab=categories">Categories</a> first.</p></div>
{/if}

<style>
	.search { display: grid; gap: 0.9rem; margin-bottom: 2rem; }
	.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
	.words { flex: 1 1 14rem; }
	.into { flex: 0 1 17rem; display: flex; align-items: center; gap: 0.6rem; }
	.into span { flex: none; color: var(--muted); font-size: 0.9rem; }
	.between { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; margin: 2rem 0 0.75rem; }
	h2 { font-size: 1.2rem; }
	.warn { color: #ffd67a; font-size: 0.85rem; }
	@media (max-width: 600px) {
		.into, .bar .btn { flex: 1 1 100%; }
	}
</style>
