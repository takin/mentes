<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { onMount } from 'svelte';
	import { navigating, page } from '$app/state';
	import { afterNavigate, goto, onNavigate } from '$app/navigation';
	import { fly } from 'svelte/transition';
	import Avatar from '#lib/components/Avatar.svelte';
	import Details from '#lib/components/Details.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Preview from '#lib/components/Preview.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { install } from '#lib/install.svelte';
	import { ui } from '#lib/ui.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	let scrolled = $state(false);
	let q = $state('');
	let searchOpen = $state(false);
	let menu = $state<'browse' | 'profile' | null>(null);
	let installHelp = $state(false);
	let input = $state<HTMLInputElement>();
	let header = $state<HTMLElement>();

	const path = $derived(page.url.pathname);
	// The player and the full-screen forms have their own chrome.
	const showNav = $derived(data.profile && !/^\/(watch|profiles|setup|standby)(\/|$)/.test(path));
	const links = $derived([
		{ href: '/', name: 'Home' },
		...data.categories.map((c) => ({ href: `/category/${c.slug}`, name: c.name })),
		{ href: '/playlists', name: 'My Lists' }
	]);

	$effect(() => {
		const fromUrl = path === '/search' ? (page.url.searchParams.get('q') ?? '') : '';
		// Never overwrite what someone is still typing.
		if (document.activeElement !== input) q = fromUrl;
	});

	let typing: ReturnType<typeof setTimeout> | undefined;
	async function search() {
		clearTimeout(typing);
		const term = q.trim();
		const onSearch = location.pathname === '/search';
		if (!term && !onSearch) return;
		await goto(term ? `/search?q=${encodeURIComponent(term)}` : '/', { replace: onSearch, reset: false });
		scrollTo(0, 0);
	}
	function oninput() {
		clearTimeout(typing);
		typing = setTimeout(search, 280);
	}
	function openSearch() {
		searchOpen = true;
		menu = null;
		input?.focus();
	}

	onNavigate((nav) => {
		clearTimeout(typing);
		ui.preview = null;
		const same = nav.from?.url.pathname === nav.to?.url.pathname;
		if (!document.startViewTransition || same || nav.to?.url.pathname === '/search') return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await nav.complete;
			});
		});
	});
	afterNavigate(() => (menu = null));
	onMount(() => install.watch());
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Mentes</title>
	<meta name="theme-color" content="#141414" />
</svelte:head>
<svelte:window
	onscroll={() => (scrolled = scrollY > 10)}
	onclick={(e) => menu && !header?.contains(e.target as Node) && (menu = null)}
	onkeydown={(e) => e.key === 'Escape' && (menu = null)}
/>

{#if navigating.to}<div class="loading-bar" role="progressbar" aria-label="Loading"></div>{/if}

{#if showNav && data.profile}
	<header class={['nav', { scrolled: scrolled || menu, searching: searchOpen || q }]} bind:this={header}>
		<a href="/" class="brand" aria-label="Mentes home">MENTES</a>
		<nav class="links" aria-label="Main">
			{#each links as l (l.href)}<a href={l.href} aria-current={path === l.href ? 'page' : undefined}>{l.name}</a>{/each}
		</nav>
		<div class="browse">
			<button class="plain" aria-expanded={menu === 'browse'} onclick={() => (menu = menu === 'browse' ? null : 'browse')}>Browse <span class="caret"></span></button>
			{#if menu === 'browse'}
				<nav class="drop" aria-label="Browse" transition:fly={{ y: -8, duration: 180 }}>
					{#each links as l (l.href)}<a href={l.href} aria-current={path === l.href ? 'page' : undefined}>{l.name}</a>{/each}
				</nav>
			{/if}
		</div>
		<div class="right">
			<form class="search" role="search" onsubmit={(e) => { e.preventDefault(); search(); input?.blur(); }}>
				<button type="button" class="plain" aria-label="Search" onclick={openSearch}><Icon name="search" /></button>
				<input
					bind:this={input}
					bind:value={q}
					{oninput}
					type="text"
					enterkeyhint="search"
					placeholder="Titles, topics"
					aria-label="Search titles and topics"
					onfocus={() => (searchOpen = true)}
					onblur={() => (searchOpen = false)}
					onkeydown={(e) => { if (e.key === 'Escape') { q = ''; search(); input?.blur(); } }}
				/>
			</form>
			<div class="who">
				<button class="plain" aria-expanded={menu === 'profile'} aria-label="{data.profile.name}, account menu" onclick={() => { installHelp = false; menu = menu === 'profile' ? null : 'profile'; }}>
					<span class="face"><Avatar color={data.profile.avatar} kid={!!data.profile.is_kid} /></span>
					<span class="caret"></span>
				</button>
				{#if menu === 'profile'}
					<div class="drop end" transition:fly={{ y: -8, duration: 180 }}>
						<p>{data.profile.name}</p>
						{#if data.profile.is_admin}<a href="/admin">Manage</a>{/if}
						<a href="/profiles">Switch profile</a>
						{#if install.available}
							<button class="plain" aria-expanded={install.steps ? installHelp : undefined} onclick={() => (install.ask() ? (menu = null) : (installHelp = !installHelp))}>Install app</button>
							{#if installHelp}<p class="steps">{install.steps}</p>{/if}
						{/if}
					</div>
				{/if}
			</div>
		</div>
	</header>
{/if}

{@render children()}

<Preview />
{#if page.state.info}<Details video={page.state.info} />{/if}

<!-- An open sheet covers everything else, so it shows the toast itself. -->
{#if !page.state.info}<Toast />{/if}

<style>
	.nav { position: fixed; inset: 0 0 auto; z-index: 50; height: var(--nav-h); display: flex; align-items: center; gap: clamp(1rem, 2.4vw, 2.5rem); padding: 0 var(--pad); }
	/* Two stacked layers fade between gradient and solid, since a gradient itself can't be transitioned. */
	.nav::before, .nav::after { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; transition: opacity 0.4s; }
	.nav::before { bottom: -2rem; background: linear-gradient(to bottom, rgba(0, 0, 0, 0.85), rgba(0, 0, 0, 0.5) 50%, transparent); }
	.nav::after { background: var(--bg); opacity: 0; }
	.nav.scrolled::after { opacity: 1; }
	.links { display: flex; gap: 1.25rem; min-width: 0; font-size: 0.875rem; overflow-x: auto; scrollbar-width: none; }
	.links a { padding: 0.5rem 0; color: #e5e5e5; white-space: nowrap; transition: color 0.3s; }
	.links a:hover { color: #b3b3b3; }
	.links a[aria-current] { color: #fff; font-weight: 600; }
	.browse { display: none; position: relative; }
	.right { margin-left: auto; display: flex; align-items: center; gap: 1rem; }
	.plain { display: flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; padding: 0; border: 0; background: none; }
	.caret { border: 5px solid transparent; border-top-color: #fff; border-bottom: 0; transition: rotate 0.3s var(--ease); }
	[aria-expanded='true'] .caret { rotate: 180deg; }
	.face { width: 2rem; height: 2rem; }
	.who { position: relative; }

	.search { display: flex; align-items: center; height: 2.4rem; border: 1px solid transparent; transition: background-color 0.3s, border-color 0.3s; }
	.search .plain { min-height: 0; padding: 0 0.4rem; }
	.search input:not([type='checkbox'], [type='hidden']) { width: 0; min-height: 0; padding: 0; border: 0; background: none; opacity: 0; outline: 0; font-size: 0.9rem; transition: width 0.4s var(--ease), opacity 0.3s; }
	.searching .search { background: rgba(0, 0, 0, 0.75); border-color: #fff; }
	.searching .search input:not([type='checkbox'], [type='hidden']) { width: 14rem; opacity: 1; }

	.drop { position: absolute; top: calc(100% + 0.6rem); left: 0; min-width: 13rem; max-height: 70vh; overflow-y: auto; display: grid; padding: 0.5rem 0; background: rgba(0, 0, 0, 0.94); border: 1px solid rgba(255, 255, 255, 0.15); border-top: 2px solid #e5e5e5; font-size: 0.9rem; }
	.drop.end { left: auto; right: 0; }
	.drop p { padding: 0.6rem 1.1rem; color: var(--muted); }
	.drop a, .drop button { display: flex; align-items: center; min-height: 2.75rem; padding: 0 1.1rem; color: #e5e5e5; }
	.drop .steps { max-width: 13rem; padding-top: 0; }
	.drop a:hover, .drop button:hover { text-decoration: underline; }
	.drop a[aria-current] { font-weight: 700; color: #fff; }

	.loading-bar { position: fixed; z-index: 100; inset: 0 0 auto; height: 3px; background: var(--red); transform-origin: left; animation: load 8s cubic-bezier(0.1, 0.7, 0.2, 1) 0.15s both; }
	@keyframes load { from { transform: scaleX(0); } to { transform: scaleX(0.95); } }


	@media (max-width: 1000px) {
		.links { display: none; }
		.browse { display: block; }
	}
	@media (max-width: 560px) {
		.nav { --nav-h: 3.75rem; }
		.brand { font-size: 1.6rem; }
		.right { gap: 0.6rem; }
		.searching .browse { display: none; }
		.searching .search input:not([type='checkbox'], [type='hidden']) { width: calc(100vw - 15rem); font-size: 1rem; }
	}
</style>
