// Client-side UI state shared between cards, the hover preview, the details sheet and the toast.
import { deserialize } from '$app/forms';
import { goto, refreshAll } from '$app/navigation';
import type { VideoCard } from '#lib/server/types';

type Box = { left: number; top: number; width: number; height: number };

export const QUICK_LIST = 'My List';

class Ui {
	/** Hovered card, with its position in document coordinates. */
	preview = $state.raw<{ video: VideoCard; pct: number; box: Box; onremove?: () => void } | null>(null);
	toast = $state.raw<{ text: string; bad: boolean; undo?: () => void } | null>(null);
	#toastTimer: ReturnType<typeof setTimeout> | undefined;

	say(text: string, { bad = false, undo }: { bad?: boolean; undo?: () => void } = {}) {
		clearTimeout(this.#toastTimer);
		this.toast = { text, bad, undo };
		this.#toastTimer = setTimeout(() => (this.toast = null), undo || bad ? 6000 : 2800);
	}
}
export const ui = new Ui();

/** Opens the details sheet as a history entry, so Back closes it. */
export function openInfo(video: VideoCard) {
	ui.preview = null;
	return goto(location.href, { shallow: true, state: { info: $state.snapshot(video) as VideoCard } });
}

type List = { id: number; name: string };

async function changeList(videoId: string, action: 'addToList' | 'removeFromList', fields: Record<string, string>): Promise<List | null> {
	const body = new FormData();
	for (const [k, v] of Object.entries(fields)) body.set(k, v);
	try {
		const res = await fetch(`/watch/${videoId}?/${action}`, {
			method: 'POST',
			headers: { accept: 'application/json', 'x-sveltekit-action': 'true' },
			body
		});
		const result = deserialize<List, { error: string }>(await res.text());
		if (result.type === 'success' && result.data) {
			// Also drops preloaded pages, which would otherwise still show the old lists.
			await refreshAll();
			return result.data;
		}
		ui.say(result.type === 'failure' && result.data ? result.data.error : 'Could not update the list.', { bad: true });
	} catch {
		ui.say('Could not update the list. Check your connection.', { bad: true });
	}
	return null;
}

/** Adds a video to an existing list (by id), or to a named one that is created on demand. Null on failure. */
export async function addToList(videoId: string, list: { id: number } | { name: string }) {
	const saved = await changeList(videoId, 'addToList', 'id' in list ? { playlist: String(list.id) } : { new_name: list.name });
	if (saved) ui.say(`Added to ${saved.name}`);
	return saved;
}

/** Takes a video out of a list, offering an undo. Null on failure. */
export async function removeFromList(videoId: string, listId: number, onundo?: () => void) {
	const saved = await changeList(videoId, 'removeFromList', { playlist: String(listId) });
	if (saved) {
		ui.say(`Removed from ${saved.name}`, {
			undo: async () => {
				if (await addToList(videoId, { id: listId })) onundo?.();
			}
		});
	}
	return saved;
}
