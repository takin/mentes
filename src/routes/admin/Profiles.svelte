<script lang="ts">
	import { enhance } from '$app/forms';
	import Avatar from '#lib/components/Avatar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import Switch from '#lib/components/Switch.svelte';
	import { formatRuntime } from '#lib/format';
	import { act } from './act';
	import DeleteButton from './DeleteButton.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	type Profile = PageData['profiles'][number];

	let editing = $state.raw<Profile | 'new' | null>(null);
	let saving = $state(false);
	let problem = $state('');
	let limited = $state(false);

	const sees = (p: Profile) =>
		p.is_admin ? 'Every category' : data.categories.filter((c) => c.everyone || p.categoryIds.includes(c.id)).map((c) => c.name).join(', ');
	const minutes = (n: number) => formatRuntime(n * 60);
	function edit(p: Profile | 'new') {
		problem = '';
		limited = p !== 'new' && p.watch_limit !== null;
		editing = p;
	}
</script>

<div class="section-head">
	<div>
		<h1>Profiles</h1>
		<p>Who watches, and what each person can see.</p>
	</div>
	<div class="buttons"><button class="btn primary" onclick={() => edit('new')}><Icon name="plus" size={18} />New profile</button></div>
</div>

<ul class="list">
	{#each data.profiles as p (p.id)}
		<li>
			<span class="face"><Avatar color={p.avatar} kid={!!p.is_kid} /></span>
			<div class="main">
				<strong>{p.name}{#if p.is_admin}<span class="tag">Admin</span>{:else if p.is_kid}<span class="tag">Kids</span>{/if}{#if p.standby}<span class="tag">On standby</span>{/if}</strong>
				{#if sees(p)}<span class="sub">{sees(p)}</span>{:else}<span class="error">No categories chosen, so nothing to watch</span>{/if}
				{#if p.watch_limit}<span class="sub">{minutes(p.watch_limit)} of viewing, then a {minutes(p.cooldown ?? 0)} cooldown</span>{/if}
				{#if p.player_domain === 'www.youtube.com'}<span class="sub">Uses YouTube Premium</span>{/if}
			</div>
			<div class="acts">
				<button class="icon" aria-label="Edit {p.name}" title="Edit" onclick={() => edit(p)}><Icon name="edit" size={20} /></button>
				{#if !p.is_admin}
					<DeleteButton action="?tab=profiles&/deleteProfile" id={p.id} label="Delete {p.name}" title="Delete {p.name}?" confirm="Delete profile">
						This deletes the profile's lists and watch history too. This can't be undone.
					</DeleteButton>
				{/if}
			</div>
		</li>
	{/each}
</ul>

{#if editing}
	{const p = $derived(editing === 'new' ? null : editing)}
	<Modal title={p ? `Edit ${p.name}` : 'New profile'} onclose={() => !saving && (editing = null)}>
		<form class="stack" method="POST" action="?tab=profiles&/{p ? 'saveProfile' : 'addProfile'}" {@attach enhance(act({ busy: (b) => (saving = b), done: () => (editing = null), error: (t) => (problem = t) }))}>
			{#if p}<input type="hidden" name="id" value={p.id} />{/if}
			<label class="field">Name<input name="name" value={p?.name ?? ''} maxlength="30" autocomplete="off" required /></label>
			{#if p?.is_admin}
				<p class="note">This is the admin profile. It sees every category and can open Manage.</p>
			{:else}
				<Switch name="is_kid" label="Kids profile" hint="Opens without a PIN, but leaving it needs the parent PIN." checked={p ? !!p.is_kid : true} />
				<fieldset>
					<legend>Can watch</legend>
					{#each data.categories as c (c.id)}
						{#if c.everyone}
							<Switch name="" label={c.name} hint="Open to everyone. Change that in Categories." checked disabled />
						{:else}
							<Switch name="categories" value={c.id} label={c.name} checked={p?.categoryIds.includes(c.id) ?? false} />
						{/if}
					{:else}
						<small>Create a category first.</small>
					{/each}
				</fieldset>
			{/if}
			<fieldset>
				<legend>Viewing time</legend>
				<div class="pair">
					<label class="field">Limit (minutes)<input name="watch_limit" type="number" min="1" max="10080" step="1" placeholder="Unlimited" value={p?.watch_limit ?? ''} oninput={(e) => (limited = e.currentTarget.value !== '')} /></label>
					<label class="field">Cooldown (minutes)<input name="cooldown" type="number" min="1" max="10080" step="1" value={p?.cooldown ?? ''} required={limited} /></label>
				</div>
				<small>Counts while a video is playing. When it runs out, the profile goes on standby until the cooldown is over, then starts fresh. A break as long as the cooldown resets the time too. Leave the limit empty for unlimited.</small>
			</fieldset>
			<Switch name="premium" label="Use YouTube Premium" hint="Skips ads if this browser is signed in to YouTube with Premium. Where youtube.com is blocked, videos start a few seconds later and may show ads." checked={p?.player_domain === 'www.youtube.com'} />
			{#if problem}<p class="error" role="alert">{problem}</p>{/if}
			<div class="foot">
				<button type="button" class="btn" disabled={saving} onclick={() => (editing = null)}>Cancel</button>
				<button class="btn red" disabled={saving}>{saving ? 'Saving…' : p ? 'Save' : 'Create profile'}</button>
			</div>
		</form>
	</Modal>
{/if}
