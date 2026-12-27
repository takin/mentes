<script lang="ts">
	import { onMount } from 'svelte';

	// Talks to the embed directly over postMessage. YouTube's iframe_api script is only served
	// from www.youtube.com, which must be blockable on the network without breaking playback.
	const ORIGIN = 'https://www.youtube-nocookie.com';
	const PLAYING = 1;

	let { videoId, title, start = 0 }: { videoId: string; title: string; start?: number } = $props();
	let frame: HTMLIFrameElement;

	onMount(() => {
		const id = videoId;
		let time = 0;
		let lastSent = -1;
		let connected = false;
		let saveTimer: ReturnType<typeof setInterval> | undefined;

		const save = () => {
			const t = Math.floor(time);
			if (t === lastSent || t < 1) return;
			lastSent = t;
			// keepalive lets the request finish while the page is unloading
			fetch('/api/progress', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ id, position: t }),
				keepalive: true
			}).catch(() => {});
		};

		const setPlaying = (playing: boolean) => {
			if (playing) saveTimer ??= setInterval(save, 10000);
			else if (saveTimer) {
				clearInterval(saveTimer);
				saveTimer = undefined;
				save();
			}
		};

		const onMessage = (e: MessageEvent) => {
			if (e.origin !== ORIGIN || e.source !== frame.contentWindow) return;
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
			frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'mentes', channel: 'widget' }), ORIGIN);
		}, 500);

		const params = new URLSearchParams({
			enablejsapi: '1',
			origin: location.origin,
			autoplay: '1',
			playsinline: '1',
			rel: '0',
			start: String(Math.floor(start))
		});
		frame.src = `${ORIGIN}/embed/${encodeURIComponent(id)}?${params}`;

		document.addEventListener('visibilitychange', save);
		window.addEventListener('pagehide', save);
		return () => {
			save();
			clearInterval(saveTimer);
			clearInterval(handshake);
			window.removeEventListener('message', onMessage);
			document.removeEventListener('visibilitychange', save);
			window.removeEventListener('pagehide', save);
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
