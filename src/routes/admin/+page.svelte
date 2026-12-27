<script lang="ts">
	import { page } from '$app/state';
	import { fly } from 'svelte/transition';
	import Icon, { type IconName } from '#lib/components/Icon.svelte';
	import Categories from './Categories.svelte';
	import Channels from './Channels.svelte';
	import Picks from './Picks.svelte';
	import Pin from './Pin.svelte';
	import Profiles from './Profiles.svelte';
	import Rejected from './Rejected.svelte';

	let { data, form } = $props();

	const tabs = $derived<{ id: string; name: string; icon: IconName; count?: number }[]>([
		{ id: 'channels', name: 'Channels', icon: 'channel', count: data.channels.length },
		{ id: 'picks', name: 'Videos & playlists', icon: 'search', count: data.picks.length },
		{ id: 'categories', name: 'Categories', icon: 'folder', count: data.categories.length },
		{ id: 'profiles', name: 'Profiles', icon: 'user', count: data.profiles.length },
		{ id: 'rejected', name: 'Filtered out', icon: 'filter' },
		{ id: 'pin', name: 'Parent PIN', icon: 'lock' }
	]);
	const tab = $derived(tabs.find((t) => t.id === page.url.searchParams.get('tab')) ?? tabs[0]);

	// On phones the sections are a sideways-scrolling strip, so bring the current one into view.
	const reveal = (nav: HTMLElement) => {
		const el = nav.querySelector<HTMLElement>(`[href="?tab=${tab.id}"]`);
		if (el) nav.scrollLeft = el.offsetLeft - (nav.clientWidth - el.offsetWidth) / 2;
	};
</script>

<svelte:head><title>{tab.name} · Manage · Mentes</title></svelte:head>
<main class="admin">
	<aside>
		<p class="over">Manage</p>
		<nav aria-label="Manage sections" {@attach reveal}>
			{#each tabs as t (t.id)}
				<a href="?tab={t.id}" aria-current={tab.id === t.id ? 'page' : undefined}><Icon name={t.icon} size={20} />{t.name}{#if t.count}<span class="count">{t.count}</span>{/if}</a>
			{/each}
		</nav>
	</aside>
	<div class="pane">
		<!-- Only seen without JavaScript; otherwise results arrive as a toast or inside the open window. -->
		{#if form?.message || form?.error}<p class="alert" role="status">{form.message ?? form.error}</p>{/if}
		{#if !data.hasApiKey && (tab.id === 'channels' || tab.id === 'picks')}
			<div class="alert" role="status">
				<Icon name="alert" />
				<div><strong>Syncing and searching are off until you add a YouTube API key</strong><span>Set <code>YOUTUBE_API_KEY</code> in <code>.dev.vars</code> on this computer, or as a Wrangler secret for the live site.</span></div>
			</div>
		{/if}
		{#key tab.id}
			<div in:fly={{ y: 14, duration: 320 }}>
				{#if tab.id === 'categories'}<Categories {data} />
				{:else if tab.id === 'picks'}<Picks {data} />
				{:else if tab.id === 'profiles'}<Profiles {data} />
				{:else if tab.id === 'rejected'}<Rejected {data} />
				{:else if tab.id === 'pin'}<Pin />
				{:else}<Channels {data} />{/if}
			</div>
		{/key}
	</div>
</main>

<!-- Shared by every section, so the class names are deliberately scoped under .admin. -->
<style>
	.admin { display: grid; align-content: start; grid-template-columns: 14rem minmax(0, 1fr); gap: clamp(1.5rem, 5vw, 5rem); max-width: 82rem; min-height: 100dvh; margin: 0 auto; padding: calc(var(--nav-h) + 2.5rem) var(--pad) 5rem; }
	aside { position: sticky; top: calc(var(--nav-h) + 2.5rem); align-self: start; min-width: 0; }
	.over { padding: 0 0.9rem 0.9rem; color: var(--muted); font-size: 0.9rem; }
	nav { position: relative; display: grid; gap: 0.15rem; }
	nav a { display: flex; align-items: center; gap: 0.8rem; min-height: 2.9rem; padding: 0 0.9rem; border-radius: 6px; color: #b8b8b8; font-weight: 500; white-space: nowrap; transition: color 0.2s, background-color 0.2s; }
	nav a:hover { color: #fff; background: rgba(255, 255, 255, 0.06); }
	nav a[aria-current] { color: #fff; background: rgba(255, 255, 255, 0.12); }
	.count { margin-left: auto; color: var(--muted); font-size: 0.85rem; font-variant-numeric: tabular-nums; }
	.pane { min-width: 0; }
	.alert { display: flex; gap: 0.9rem; margin-bottom: 2rem; padding: 1rem 1.2rem; border-radius: 8px; background: #33270c; color: #ffd67a; }
	.alert :global(svg) { flex: none; }
	.alert div { display: grid; gap: 0.2rem; }
	.alert span { color: #e6d9b8; font-size: 0.9rem; }

	.admin :global {
		.section-head { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 1.25rem 2rem; margin-bottom: 1.75rem; }
		.section-head > :first-child { flex: 1 1 18rem; }
		h1 { font-size: clamp(1.75rem, 3vw, 2.25rem); font-weight: 700; }
		.section-head p { max-width: 38rem; margin-top: 0.5rem; text-wrap: pretty; color: var(--muted); }
		.buttons { display: flex; gap: 0.6rem; }

		.tools { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1rem; margin-bottom: 1rem; }
		.find { position: relative; flex: 0 1 16rem; }
		.find svg { position: absolute; left: 0.8rem; top: 50%; translate: 0 -50%; color: var(--muted); pointer-events: none; }
		.find input[type='text'] { padding-left: 2.4rem; }
		.chips { display: flex; flex-wrap: wrap; gap: 0.4rem; }
		.chip { min-height: 2.4rem; padding: 0 0.95rem; border: 1px solid #555; border-radius: 1.2rem; background: none; color: var(--soft); font-size: 0.875rem; transition: background-color 0.2s, color 0.2s, border-color 0.2s; }
		.chip:hover { border-color: #fff; color: #fff; }
		.chip[aria-pressed='true'] { background: #fff; border-color: #fff; color: #000; }
		.chip span { opacity: 0.65; }

		.list { margin: 0; padding: 0; list-style: none; border-radius: 8px; background: var(--panel); }
		.list > li { display: flex; align-items: center; gap: 1.1rem; min-height: 5rem; padding: 0.85rem 0.75rem 0.85rem 1.25rem; transition: background-color 0.2s; }
		.list > li + li { border-top: 1px solid #303030; }
		.list > li:first-child { border-radius: 8px 8px 0 0; }
		.list > li:last-child { border-radius: 0 0 8px 8px; }
		.list > li:only-child { border-radius: 8px; }
		.list > li:hover { background: #262626; }
		.main { flex: 1; min-width: 0; display: grid; gap: 0.25rem; }
		.main strong { display: flex; align-items: center; gap: 0.6rem; font-weight: 600; overflow-wrap: anywhere; }
		.sub { color: var(--muted); font-size: 0.875rem; }
		.status { flex: none; display: flex; align-items: center; gap: 0.5rem; color: var(--soft); font-size: 0.85rem; }
		.status::before { content: ''; width: 0.5rem; height: 0.5rem; border-radius: 50%; background: var(--green); }
		.status.bad { color: #ff7a70; }
		.status.bad::before { background: var(--red); }
		.status.off { color: var(--muted); }
		.status.off::before { display: none; }
		.tags { display: flex; flex-wrap: wrap; gap: 0.35rem; }
		.tag { padding: 0.12rem 0.55rem; border-radius: 3px; background: #383838; color: var(--soft); font-size: 0.78rem; font-weight: 500; }
		.none { color: var(--muted); }
		button.text { min-height: 2.75rem; padding: 0; border: 0; background: none; color: #fff; text-decoration: underline; text-underline-offset: 3px; }

		.logo { position: relative; flex: none; display: grid; place-items: center; width: 3rem; height: 3rem; overflow: hidden; border-radius: 50%; background: #444; font-weight: 700; }
		.logo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
		.face { flex: none; width: 3.25rem; height: 3.25rem; }
		.shot { flex: none; width: 7.5rem; aspect-ratio: 16 / 9; object-fit: cover; border-radius: var(--radius); background: #333; }

		.acts { flex: none; display: flex; }
		.icon { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--muted); transition: background-color 0.2s, color 0.2s; }
		.icon:hover:not(:disabled) { background: rgba(255, 255, 255, 0.1); color: #fff; }
		.icon:disabled, .btn:disabled { opacity: 0.45; }
		.spinner { display: grid; }
		.spinner.on { animation: spin 1s linear infinite; }

		.blank { display: grid; justify-items: center; gap: 0.75rem; padding: 4rem 1.5rem; border-radius: 8px; background: var(--panel); text-align: center; }
		.blank svg { color: var(--muted); }
		.blank h2 { font-size: 1.3rem; }
		.blank p { max-width: 28rem; color: var(--muted); }

		.stack { display: grid; gap: 1.25rem; }
		.card { max-width: 26rem; padding: 1.75rem; border-radius: 8px; background: var(--panel); }
		.field { display: grid; gap: 0.4rem; color: #fff; font-size: 0.9rem; font-weight: 500; }
		.field input, .field select { font-size: 1rem; font-weight: 400; }
		small { color: var(--muted); font-size: 0.82rem; font-weight: 400; }
		fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
		legend { margin-bottom: 0.5rem; padding: 0; font-size: 0.9rem; font-weight: 600; }
		.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; margin-bottom: 0.4rem; }
		.pair .field { color: var(--soft); font-weight: 400; }
		.note { color: var(--muted); font-size: 0.875rem; }
		.foot { display: flex; justify-content: flex-end; gap: 0.6rem; margin-top: 0.5rem; }
		dialog form > p + .foot { margin-top: 1.5rem; }
	}

	@media (max-width: 900px) {
		.admin { grid-template-columns: minmax(0, 1fr); gap: 1.5rem; padding-top: calc(var(--nav-h) + 0.75rem); }
		aside { position: static; margin: 0 calc(var(--pad) * -1); border-bottom: 1px solid #333; }
		.over { display: none; }
		nav { display: flex; gap: 0; padding: 0 calc(var(--pad) - 0.9rem); overflow-x: auto; scrollbar-width: none; }
		nav a { border-radius: 0; border-bottom: 3px solid transparent; }
		nav a :global(svg), .count { display: none; }
		nav a:hover, nav a[aria-current] { background: none; }
		nav a[aria-current] { border-color: var(--red); }
	}
	@media (max-width: 600px) {
		.admin :global {
			.buttons { width: 100%; }
			.buttons > * { flex: 1; }
			.buttons .btn { width: 100%; }
			.find { flex: 1 1 100%; }
			.chips { flex-wrap: nowrap; overflow-x: auto; margin: 0 calc(var(--pad) * -1); padding: 0 var(--pad); scrollbar-width: none; }
			.chip { flex: none; }
			.list > li { flex-wrap: wrap; gap: 0.5rem 0.9rem; padding: 0.9rem 0.4rem 0.9rem 1rem; }
			.list .main { flex: 1 1 40%; }
			.list .status { order: 1; flex-basis: 100%; }
			.shot { width: 5.5rem; }
			.foot .btn { flex: 1; }
		}
	}
</style>
