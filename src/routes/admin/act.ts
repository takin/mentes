import { applyAction, type SubmitFunction } from '$app/forms';
import { refreshAll } from '$app/navigation';
import { ui } from '#lib/ui.svelte';

/**
 * Shared behaviour for every Manage form: reload the lists, then say what happened.
 * Unlike a plain `enhance()`, it stays on the current section and leaves errors to the open window.
 */
export function act({
	busy,
	done,
	error = (text) => ui.say(text, { bad: true })
}: {
	busy?: (on: boolean) => void;
	done?: () => void;
	error?: (text: string) => void;
} = {}): SubmitFunction {
	return () => {
		busy?.(true);
		return async ({ result }) => {
			try {
				if (result.type === 'success') {
					await refreshAll();
					done?.();
					if (result.data?.message) ui.say(result.data.message);
				} else if (result.type === 'failure') {
					// A failed sync still records the reason on its channel, so refresh the list too.
					await refreshAll();
					error(result.data?.error ?? 'That did not work. Please try again.');
				} else if (result.type === 'error') {
					error(result.error?.message ?? 'Something went wrong. Please try again.');
				} else {
					await applyAction(result);
				}
			} finally {
				busy?.(false);
			}
		};
	};
}
