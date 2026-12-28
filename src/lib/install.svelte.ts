// "Install app" in the account menu. Chrome and Edge hand the page an install prompt; Safari can
// only be explained; other browsers offer nothing, so there the menu item stays hidden.
interface InstallPrompt extends Event {
	prompt(): Promise<unknown>;
}
declare global {
	interface Window {
		/** Set by app.html when the browser offers the prompt before this code has loaded. */
		installPrompt?: InstallPrompt;
	}
}

class Install {
	#prompt = $state.raw<InstallPrompt | null>(null);
	/** What to do by hand, for browsers without a prompt. */
	steps = $state('');
	readonly available = $derived(!!this.#prompt || !!this.steps);

	/** Call once in the browser. Returns the cleanup. */
	watch() {
		const ready = () => (this.#prompt = window.installPrompt ?? null);
		const done = () => {
			this.#prompt = null;
			this.steps = '';
		};
		window.addEventListener('installprompt', ready);
		window.addEventListener('appinstalled', done);
		ready();

		const ua = navigator.userAgent;
		const installed = matchMedia('(display-mode: standalone)').matches;
		// iPads call themselves Macs, but Macs have no touch screen.
		const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
		const macSafari = /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrom|Edg|Firefox/.test(ua);
		if (!installed && ios) this.steps = 'Tap the Share button, then “Add to Home Screen”.';
		else if (!installed && macSafari) this.steps = 'In the menu bar, choose File, then “Add to Dock”.';

		return () => {
			window.removeEventListener('installprompt', ready);
			window.removeEventListener('appinstalled', done);
		};
	}

	/** Shows the browser's own dialog. False if there is none, so the steps should be shown instead. */
	ask(): boolean {
		if (!this.#prompt) return false;
		this.#prompt.prompt();
		// A prompt works only once; the browser sends a new one if the answer was no.
		this.#prompt = null;
		window.installPrompt = undefined;
		return true;
	}
}
export const install = new Install();
