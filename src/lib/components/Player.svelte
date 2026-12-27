<script lang="ts">
	import { goto } from '$app/navigation';
	import type { WatchState } from '#lib/server/watch';
	import { onMount } from 'svelte';

	// Talks to the embed directly over postMessage. YouTube's iframe_api script is only served
	// from www.youtube.com, which must be blockable on the network without breaking playback.
	const FALLBACK = 'www.youtube-nocookie.com';
	const FALLBACK_AFTER = 8000; // ms without a sign of life before assuming the chosen domain is blocked
	const PLAYING = 1;

	let {
		videoId,
		title,
		start = 0,
		remainingMs = null,
		domain = FALLBACK
	}: { videoId: string; title: string; start?: number; remainingMs?: number | null; domain?: string } = $props();
	let frame: HTMLIFrameElement;

	onMount(() => {
		const id = videoId;
		let player = `https://${domain}`;
		let time = 0;
		let lastSent = -1;
		let connected = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		let gone = false;
		let since: number | null = null; // when the playing time was last tallied; null while not playing
		let played = 0; // ms of playing time not reported yet
		let left = remainingMs; // ms of viewing time left; null = unlimited

		const tally = () => {
			if (since === null) return;
			const now = performance.now();
			// Background tabs may tick only once a minute; a longer gap means the device was asleep.
			const ms = Math.min(now - since, 65000);
			since = now;
			played += ms;
			if (left !== null) left -= ms;
		};

		const schedule = () => {
			clearTimeout(timer);
			if (since !== null && !gone) timer = setTimeout(report, left === null ? 10000 : Math.min(Math.max(left, 500), 10000));
		};

		/** Saves the position and playing time. The server's answer says how much viewing time is left. */
		const report = async () => {
			tally();
			schedule();
			const sent = Math.round(played);
			played = 0;
			const t = Math.floor(time);
			const position = t === lastSent || t < 1 ? undefined : t;
			if (position !== undefined) lastSent = t;
			try {
				const res = await fetch('/api/progress', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ id, position, played: sent }),
					keepalive: true // lets the request finish while the page is unloading
				});
				const { watch } = (await res.json()) as { watch?: WatchState };
				if (!watch) throw new Error('No viewing time in the answer');
				if (gone) return;
				if (watch.standbyMs > 0) {
					await goto('/standby', { replace: true });
					return;
				}
				tally();
				left = watch.remainingMs === null ? null : watch.remainingMs - played;
				schedule();
			} catch {
				played += sent;
				// Can't confirm that the time is up, but don't keep playing past it either.
				if (!gone && left !== null && left <= 0) command('pauseVideo');
			}
		};

		const command = (func: string) => frame.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), player);

		const setPlaying = (playing: boolean) => {
			if (playing === (since !== null)) return;
			if (playing) since = performance.now();
			else {
				tally();
				since = null;
			}
			report();
		};

		const onMessage = (e: MessageEvent) => {
			if (e.origin !== player || e.source !== frame.contentWindow) return;
			let msg: { info?: { currentTime?: unknown; playerState?: unknown } | null } | null;
			try {
				msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
			} catch {
				return;
			}
			connected = true;
			const info = msg?.info;
			if (!info || typeof info !== 'object') return;
			if (typeof info.currentTime === 'number') time = info.currentTime;
			if (typeof info.playerState === 'number') setPlaying(info.playerState === PLAYING);
		};
		window.addEventListener('message', onMessage);

		// The embed only reports progress once told someone is listening, so repeat until it answers.
		const handshake = setInterval(() => {
			if (connected) return clearInterval(handshake);
			frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'mentes', channel: 'widget' }), player);
		}, 500);

		const params = new URLSearchParams({
			enablejsapi: '1',
			origin: location.origin,
			autoplay: '1',
			playsinline: '1',
			rel: '0',
			start: String(Math.floor(start))
		});
		const load = () => (frame.src = `${player}/embed/${encodeURIComponent(id)}?${params}`);
		load();
		// A blocked iframe raises no error, so silence is the only clue.
		const fallback = setTimeout(() => {
			if (connected || domain === FALLBACK) return;
			player = `https://${FALLBACK}`;
			load();
		}, FALLBACK_AFTER);

		document.addEventListener('visibilitychange', report);
		window.addEventListener('pagehide', report);
		return () => {
			gone = true;
			report();
			clearTimeout(timer);
			clearInterval(handshake);
			clearTimeout(fallback);
			window.removeEventListener('message', onMessage);
			document.removeEventListener('visibilitychange', report);
			window.removeEventListener('pagehide', report);
		};
	});
</script>

<iframe
	bind:this={frame}
	{title}
	allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
	allowfullscreen
	referrerpolicy="strict-origin-when-cross-origin"
></iframe>
