<script lang="ts">
	import { preloadData } from '$app/navigation';
	import { expoOut } from 'svelte/easing';
	import AddToList from './AddToList.svelte';
	import Backdrop from './Backdrop.svelte';
	import Card from './Card.svelte';
	import Icon from './Icon.svelte';
	import Toast from './Toast.svelte';
	import { blurb, formatRuntime, isFresh, timeAgo } from '#lib/format';
	import type { VideoCard } from '#lib/server/types';

	let { video }: { video: VideoCard } = $props();

	type WatchData = {
		video: VideoCard & { description: string; category_name: string; category_slug: string };
		related: VideoCard[];
		playlists: { id: number; name: string; has: number }[];
		start: number;
	};
	let more = $state.raw<WatchData | null>(null);

	// The watch page already loads everything needed here, and preloading it makes Play instant too.
	$effect(() => {
		let stale = false;
		more = null;
		preloadData(`/watch/${video.id}`)
			.then((r) => {
				if (!stale && r.type === 'loaded') more = r.data as WatchData;
			})
			.catch(() => {});
		return () => (stale = true);
	});

	const close = () => history.back();
	const show = (d: HTMLDialogElement) => d.showModal();

	const sheet = (_: Element, { duration }: { duration: number }) => ({
		duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duration,
		easing: expoOut,
		css: (t: number, u: number) => `transform: translateY(${u * 2.5}rem) scale(${0.94 + 0.06 * t}); opacity: ${t}`
	});
	const veil = (_: Element, { duration }: { duration: number }) => ({ duration, css: (t: number) => `background-color: rgba(0, 0, 0, ${0.72 * t})` });
</script>

<dialog
	{@attach show}
	aria-label={video.title}
	transition:veil={{ duration: 260 }}
	oncancel={(e) => { e.preventDefault(); close(); }}
	onclick={(e) => e.target === e.currentTarget && close()}
>
	<div class="sheet" in:sheet|global={{ duration: 480 }} out:sheet|global={{ duration: 220 }}>
		<div class="art"><Backdrop {video} /></div>
		<button class="close" aria-label="Close" onclick={close}><Icon name="close" size={20} /></button>
		<div class="top">
			<h2>{video.title}</h2>
			<div class="actions">
				<!-- svelte-ignore a11y_autofocus -->
				<a class="btn primary" href="/watch/{video.id}" autofocus><Icon name="play" />{more && more.start > 5 ? 'Resume' : 'Play'}</a>
				<AddToList videoId={video.id} playlists={more?.playlists ?? []} />
			</div>
		</div>
		<div class="body">
			<div class="about">
				<p class="facts">
					{#if isFresh(video.published_at)}<span class="fresh">New</span>{/if}
					<span>{timeAgo(video.published_at)}</span><span class="pill">{formatRuntime(video.duration)}</span>
				</p>
				{#if more}<p class="text">{blurb(more.video.description, 420)}</p>{/if}
			</div>
			<dl>
				<div><dt>Channel:</dt> <dd>{video.channel_name}</dd></div>
				{#if more}<div><dt>Category:</dt> <dd><a class="link" href="/category/{more.video.category_slug}">{more.video.category_name}</a></dd></div>{/if}
			</dl>
		</div>
		{#if more?.related.length}
			<div class="related">
				<h3>More Like This</h3>
				<div class="cards">{#each more.related.slice(0, 9) as v (v.id)}<Card video={v} />{/each}</div>
			</div>
		{/if}
	</div>
	<Toast />
</dialog>

<style>
	dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 2rem 1rem; border: 0; overflow-y: auto; overscroll-behavior: contain; color: inherit; background: rgba(0, 0, 0, 0.72); }
	dialog::backdrop { background: none; }
	.sheet { position: relative; width: min(56rem, 100%); margin: 0 auto; background: var(--sheet); border-radius: 8px; overflow: hidden; box-shadow: 0 16px 60px rgba(0, 0, 0, 0.8); }
	.art { aspect-ratio: 16 / 9; mask-image: linear-gradient(to top, transparent, #000 50%); mask-repeat: no-repeat; }
	.close { position: absolute; z-index: 2; top: 1rem; right: 1rem; display: grid; place-items: center; width: 2.5rem; height: 2.5rem; padding: 0; border: 0; border-radius: 50%; background: var(--sheet); transition: background-color 0.2s; }
	.close:hover { background: #3a3a3a; }
	.top, .body, .related { padding-inline: clamp(1rem, 4vw, 3rem); }
	.top { position: relative; z-index: 3; margin-top: -9rem; display: grid; gap: 1.25rem; }
	h2 { font-size: clamp(1.5rem, 3.4vw, 2.5rem); font-weight: 800; letter-spacing: -0.01em; text-shadow: 0 2px 12px rgba(0, 0, 0, 0.7); }
	.actions { display: flex; gap: 0.6rem; }
	.body { display: grid; grid-template-columns: 2fr 1fr; gap: 1rem 2rem; padding-block: 1.75rem 2.5rem; min-height: 9rem; }
	.about { display: grid; gap: 1rem; align-content: start; }
	.text { line-height: 1.55; animation: fade-in 0.4s ease; }
	dl { margin: 0; display: grid; gap: 0.6rem; align-content: start; font-size: 0.9rem; }
	dt { display: inline; color: var(--muted); }
	dd { display: inline; margin: 0; }
	.related { padding-bottom: 3rem; animation: fade-in 0.4s ease; }
	h3 { font-size: 1.4rem; margin-bottom: 1rem; }
	.cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.25rem 0.75rem; }
	@media (max-width: 640px) {
		dialog { padding: 0; }
		.sheet { border-radius: 0; min-height: 100%; }
		.top { margin-top: -3rem; }
		.body { grid-template-columns: 1fr; }
		.cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	}
</style>
