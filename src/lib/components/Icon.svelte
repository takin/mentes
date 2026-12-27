<script lang="ts" module>
	const paths = {
		play: 'M6 4.2v15.6c0 .8.9 1.3 1.6.8l12-7.8c.6-.4.6-1.2 0-1.6l-12-7.8C6.9 2.9 6 3.4 6 4.2Z',
		plus: 'M12 4v16M4 12h16',
		minus: 'M4 12h16',
		check: 'm4 12.5 5.5 5.5L20 7',
		down: 'm5 9 7 7 7-7',
		left: 'm15 4-8 8 8 8',
		right: 'm9 4 8 8-8 8',
		back: 'M20 12H4m7-7-7 7 7 7',
		close: 'M5 5l14 14M19 5 5 19',
		info: 'M12 11v6M12 7.5v.1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
		search: 'm20.5 20.5-4.7-4.7M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z',
		sync: 'M20 5v5h-5M4 19v-5h5M5.5 9A7 7 0 0 1 17.7 7L20 10M4 14l2.3 3A7 7 0 0 0 18.5 15',
		trash: 'M4 7h16M9.5 7V4h5v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
		edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
		channel: 'M3.5 7.5h17V20h-17zM8 3.5l4 4 4-4',
		folder: 'M3.5 5.5h6l2 2.5h9V19h-17z',
		user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.7-3.8 3.7-5.5 7.5-5.5s6.8 1.7 7.5 5.5',
		filter: 'M4 5h16l-6.2 7.5V19l-3.6-2v-4.5z',
		external: 'M13 4h7v7M20 4l-9 9M17 14v6H4V7h6',
		alert: 'M12 4 2.8 20h18.4zM12 10v4M12 17v.1',
		moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
		lock: 'M7 10.5V8a5 5 0 0 1 10 0v2.5M5.5 10.5h13V20h-13z'
	};
	export type IconName = keyof typeof paths;
</script>

<script lang="ts">
	let { name, size = 24 }: { name: IconName; size?: number } = $props();
</script>

<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill={name === 'play' ? 'currentColor' : 'none'} stroke={name === 'play' ? 'none' : 'currentColor'} stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d={paths[name]} /></svg>
