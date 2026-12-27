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
		lock: 'M7 10.5V8a5 5 0 0 1 10 0v2.5M5.5 10.5h13V20h-13z'
	};
	export type IconName = keyof typeof paths;
</script>

<script lang="ts">
	let { name, size = 24 }: { name: IconName; size?: number } = $props();
</script>

<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill={name === 'play' ? 'currentColor' : 'none'} stroke={name === 'play' ? 'none' : 'currentColor'} stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d={paths[name]} /></svg>
