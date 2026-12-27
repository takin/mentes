<script lang="ts">
	import { enhance } from '$app/forms';
	import { fly } from 'svelte/transition';
	import Avatar from '#lib/components/Avatar.svelte';
	import { timeAgo } from '#lib/format';
	let { data, form } = $props();
	let busy = $state(false);
	// Keep the banner tied to the last submission and show a spinner state on slow syncs.
	const submit = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
		};
	};
</script>

<svelte:head><title>Manage · Mentes</title></svelte:head>
<main class="admin">
	<header>
		<h1>Manage</h1>
		<nav aria-label="Sections">
			<a href="#channels">Channels</a><a href="#categories">Categories</a><a href="#profiles">Profiles</a><a href="#pin">Parent PIN</a><a href="#rejected">Rejected</a>
		</nav>
	</header>
	<div class="content">
	{#key form}
		{#if form?.message}<p class="flash" role="status" in:fly={{ y: -10, duration: 250 }}>{form.message}</p>{/if}
		{#if form?.error}<p class="flash bad" role="alert" in:fly={{ y: -10, duration: 250 }}>{form.error}</p>{/if}
	{/key}
	{#if !data.hasApiKey}
		<p class="flash bad">YOUTUBE_API_KEY is not set. Add it to <code>.dev.vars</code> (local) or as a Wrangler secret (deployed).</p>
	{/if}

	<section id="channels">
		<h2>Channels</h2>
		<form method="POST" action="?/addChannel" {@attach enhance(submit)} class="form-row">
			<label class="field">Channel (@handle, URL or UC… id)
				<input name="input" placeholder="@scishowkids" required />
			</label>
			<label class="field">Category
				<select name="category_id" required>
					{#each data.categories as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
				</select>
			</label>
			<button class="btn primary" disabled={busy}>{busy ? 'Working…' : 'Add & sync'}</button>
		</form>
		<h3>Allowlist ({data.channels.length})</h3>
		<div class="scroll"><table class="table">
			<thead><tr><th>Channel</th><th>Category</th><th>Approved</th><th>Rejected</th><th>Last sync</th><th></th></tr></thead>
			<tbody>
				{#each data.channels as ch (ch.id)}
					<tr>
						<td>{ch.name}{#if ch.last_error}<br /><span class="error">{ch.last_error}</span>{/if}</td>
						<td>{ch.category_name}</td>
						<td>{ch.approved}</td>
						<td>{ch.rejected}</td>
						<td>{ch.last_synced_at ? timeAgo(ch.last_synced_at.replace(' ', 'T') + 'Z') : 'never'}</td>
						<td><div class="acts">
							<form method="POST" action="?/syncChannel" {@attach enhance(submit)}><input type="hidden" name="id" value={ch.id} /><button class="btn small" disabled={busy}>Sync</button></form>
							<form method="POST" action="?/removeChannel" {@attach enhance()} onsubmit={(e) => !confirm(`Remove ${ch.name} and all its videos?`) && e.preventDefault()}><input type="hidden" name="id" value={ch.id} /><button class="btn small danger">Remove</button></form>
						</div></td>
					</tr>
				{:else}
					<tr><td colspan="6" class="muted">No channels yet.</td></tr>
				{/each}
			</tbody>
		</table></div>
		<form method="POST" action="?/syncAll" {@attach enhance(submit)} style="margin-top:1rem"><button class="btn" disabled={busy}>{busy ? 'Syncing…' : 'Sync all channels'}</button></form>
	</section>

	<section id="categories">
		<h2>Categories & filters</h2>
		<p class="muted">Filters run automatically when videos are synced. Changes apply to newly synced videos.</p>
		{#each data.categories as c (c.id)}
			<form method="POST" action="?/saveCategory" {@attach enhance()} class="form-row item">
				<input type="hidden" name="id" value={c.id} />
				<label class="field">Name<input name="name" value={c.name} required /></label>
				<label class="field">Min seconds<input name="min_duration" type="number" min="0" value={c.min_duration} /></label>
				<label class="field">Max seconds<input name="max_duration" type="number" min="0" value={c.max_duration ?? ''} placeholder="none" /></label>
				<label class="field">Language<input name="language" value={c.language ?? ''} placeholder="any" maxlength="5" /></label>
				<label class="field" style="flex-basis:16rem">Blocked words (comma separated)<input name="blocklist" value={c.blocklist} /></label>
				<label class="chk"><input type="checkbox" name="require_made_for_kids" checked={!!c.require_made_for_kids} /> Made for kids only</label>
				<button class="btn small">Save</button>
				<button class="btn small danger" formaction="?/deleteCategory" formnovalidate onclick={(e) => !confirm(`Delete the category ${c.name}?`) && e.preventDefault()}>Delete</button>
			</form>
		{/each}
		<h3>New category</h3>
		<form method="POST" action="?/saveCategory" {@attach enhance()} class="form-row">
			<label class="field">Name<input name="name" required /></label>
			<label class="field">Min seconds<input name="min_duration" type="number" min="0" value="120" /></label>
			<label class="field">Max seconds<input name="max_duration" type="number" min="0" placeholder="none" /></label>
			<label class="field">Language<input name="language" placeholder="any" maxlength="5" /></label>
			<label class="field" style="flex-basis:16rem">Blocked words<input name="blocklist" /></label>
			<label class="chk"><input type="checkbox" name="require_made_for_kids" /> Made for kids only</label>
			<button class="btn small primary">Create</button>
		</form>
	</section>

	<section id="profiles">
		<h2>Profiles</h2>
		{#each data.profiles as p (p.id)}
			<form method="POST" action="?/saveProfile" {@attach enhance()} class="item">
				<input type="hidden" name="id" value={p.id} />
				<div class="form-row">
					<span class="face"><Avatar color={p.avatar} kid={!!p.is_kid} /></span>
					<label class="field">Name<input name="name" value={p.name} required /></label>
					{#if p.is_admin}
						<span class="muted">Admin · sees all categories</span>
					{:else}
						<label class="chk"><input type="checkbox" name="is_kid" checked={!!p.is_kid} /> Kids profile</label>
					{/if}
					<button class="btn small">Save</button>
					{#if !p.is_admin}<button class="btn small danger" formaction="?/deleteProfile" formnovalidate onclick={(e) => !confirm(`Delete the profile ${p.name}, with its lists and history?`) && e.preventDefault()}>Delete</button>{/if}
				</div>
				{#if !p.is_admin}
					<div style="margin-top:0.5rem">
						{#each data.categories as c (c.id)}
							<label class="chk"><input type="checkbox" name="categories" value={c.id} checked={p.categoryIds.includes(c.id)} /> {c.name}</label>
						{/each}
					</div>
				{/if}
			</form>
		{/each}
		<h3>New profile</h3>
		<form method="POST" action="?/addProfile" {@attach enhance()} class="form-row">
			<label class="field">Name<input name="name" required maxlength="30" /></label>
			<label class="chk"><input type="checkbox" name="is_kid" checked /> Kids profile</label>
			<button class="btn small primary">Create</button>
		</form>
	</section>

	<section id="pin">
		<h2>Parent PIN</h2>
		<form method="POST" action="?/changePin" {@attach enhance()} class="form-row">
			<label class="field">Current PIN<input name="current_pin" type="password" inputmode="numeric" autocomplete="off" required /></label>
			<label class="field">New PIN<input name="new_pin" type="password" inputmode="numeric" autocomplete="off" required /></label>
			<button class="btn small">Change</button>
		</form>
	</section>

	<section id="rejected">
		<h2>Recently rejected</h2>
		<p class="muted">What the automatic filters turned away. Use this to spot filters that are too strict.</p>
		<div class="scroll"><table class="table">
			<tbody>
				{#each data.rejected as r (r.id)}
					<tr><td>{r.title}<br /><span class="muted">{r.channel_name}</span></td><td>{r.reject_reason}</td></tr>
				{:else}
					<tr><td class="muted">Nothing rejected yet.</td></tr>
				{/each}
			</tbody>
		</table></div>
	</section>
	</div>
</main>

<style>
	.admin { display: grid; grid-template-columns: 13rem minmax(0, 1fr); gap: 2rem clamp(1.5rem, 4vw, 4rem); max-width: 90rem; margin: 0 auto; padding: calc(var(--nav-h) + 2rem) var(--pad) 5rem; }
	header { position: sticky; top: calc(var(--nav-h) + 2rem); align-self: start; display: grid; gap: 1.25rem; }
	h1 { font-size: 2.25rem; }
	nav { display: grid; }
	nav a { display: flex; align-items: center; min-height: 2.75rem; color: var(--muted); transition: color 0.2s; }
	nav a:hover { color: #fff; }
	.content { display: grid; gap: 1.5rem; min-width: 0; }
	section { min-width: 0; padding: clamp(1.1rem, 2.5vw, 2rem); background: var(--panel); border-radius: 8px; scroll-margin-top: calc(var(--nav-h) + 1rem); }
	h2 { margin-bottom: 1.1rem; font-size: 1.4rem; }
	h3 { margin: 1.75rem 0 0.75rem; font-size: 1.05rem; }
	section > .muted { margin: -0.6rem 0 1.25rem; }
	.form-row { display: flex; flex-wrap: wrap; align-items: end; gap: 0.75rem; }
	.form-row > * { flex: 1 1 9rem; }
	.form-row > .btn, .form-row > .chk, .form-row > .face { flex: 0 0 auto; }
	.form-row > .btn { min-height: 2.75rem; }
	.form-row > .muted { align-self: center; padding-top: 1.2rem; }
	.item { padding: 1.1rem 0; border-top: 1px solid var(--line); }
	.field { display: grid; gap: 0.35rem; font-size: 0.8rem; color: var(--soft); }
	.field input, .field select { font-size: 0.95rem; color: #fff; }
	.chk { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; margin-right: 1.1rem; font-size: 0.9rem; cursor: pointer; }
	.face { width: 2.75rem; height: 2.75rem; }
	.scroll { overflow-x: auto; }
	.table { width: 100%; border-collapse: collapse; font-size: 0.9rem; font-variant-numeric: tabular-nums; }
	.table th { padding: 0.5rem 1rem 0.5rem 0; text-align: left; font-weight: 500; color: var(--muted); white-space: nowrap; }
	.table td { padding: 0.7rem 1rem 0.7rem 0; border-top: 1px solid var(--line); }
	.acts { display: flex; justify-content: flex-end; gap: 0.5rem; }
	.flash { padding: 0.9rem 1.1rem; background: #17351f; border-left: 3px solid var(--green); border-radius: var(--radius); }
	.flash.bad { background: #3a1316; border-color: var(--red); }
	@media (max-width: 900px) {
		.admin { grid-template-columns: minmax(0, 1fr); }
		header { position: static; min-width: 0; }
		nav { display: flex; gap: 1.25rem; overflow-x: auto; white-space: nowrap; }
	}
</style>
