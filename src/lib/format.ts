export function formatDuration(sec: number): string {
	const h = Math.floor(sec / 3600);
	const m = Math.floor((sec % 3600) / 60);
	const s = sec % 60;
	return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

export function timeAgo(iso: string): string {
	const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
	if (days < 1) return 'Today';
	if (days < 30) return `${days}d ago`;
	if (days < 365) return `${Math.floor(days / 30)}mo ago`;
	return `${Math.floor(days / 365)}y ago`;
}

/** Runtime the way people say it: "1h 12m", "24m", "45s". */
export function formatRuntime(sec: number): string {
	const h = Math.floor(sec / 3600);
	const m = Math.floor((sec % 3600) / 60);
	if (h) return m ? `${h}h ${m}m` : `${h}h`;
	return m ? `${m}m` : `${sec}s`;
}

/** Videos count as new for two weeks: the "New" label and the New Videos row. */
export const FRESH_MS = 14 * 86400000;
export const isFresh = (iso: string) => Date.now() - new Date(iso).getTime() < FRESH_MS;

/** Short synopsis from a YouTube description, skipping the link and promo lines. */
export function blurb(text: string, max = 260): string {
	const line = text
		.split(/\n+/)
		.map((l) => l.trim())
		.find((l) => l.length > 30 && !/https?:\/\/|www\.|#\w+/i.test(l));
	if (!line) return '';
	return line.length > max ? `${line.slice(0, max).replace(/\s+\S*$/, '')}…` : line;
}
