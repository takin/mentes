<script lang="ts">
	import type { Snippet } from 'svelte';
	import { expoOut } from 'svelte/easing';
	import Icon from './Icon.svelte';

	let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();
	const uid = $props.id();

	const show = (d: HTMLDialogElement) => {
		d.showModal();
		// Start on the first field rather than on the close button.
		d.querySelector<HTMLElement>('[data-autofocus], .content input:not([type=hidden]), .content button')?.focus();
	};
	const pop = (_: Element, { duration }: { duration: number }) => ({
		duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duration,
		easing: expoOut,
		css: (t: number, u: number) => `opacity: ${t}; transform: translateY(${u * 1.5}rem)`
	});
	const veil = (_: Element, { duration }: { duration: number }) => ({ duration, css: (t: number) => `background-color: rgba(0, 0, 0, ${0.7 * t})` });

	// Close only when the press also began outside, so selecting text past the edge doesn't dismiss the form.
	let pressedOutside = false;
</script>

<dialog
	{@attach show}
	aria-labelledby={uid}
	transition:veil={{ duration: 200 }}
	oncancel={(e) => { e.preventDefault(); onclose(); }}
	onpointerdown={(e) => (pressedOutside = e.target === e.currentTarget)}
	onclick={(e) => pressedOutside && e.target === e.currentTarget && onclose()}
>
	<div class="box" in:pop|global={{ duration: 320 }} out:pop|global={{ duration: 160 }}>
		<header>
			<h2 id={uid}>{title}</h2>
			<button type="button" class="x" aria-label="Close" onclick={onclose}><Icon name="close" size={18} /></button>
		</header>
		<div class="content">{@render children()}</div>
	</div>
</dialog>

<style>
	dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 1.5rem; border: 0; overflow-y: auto; overscroll-behavior: contain; color: inherit; background: rgba(0, 0, 0, 0.7); }
	dialog[open] { display: grid; }
	dialog::backdrop { background: none; }
	.box { width: min(32rem, 100%); margin: auto; background: #232323; border-radius: 10px; box-shadow: 0 24px 70px rgba(0, 0, 0, 0.7); }
	header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.25rem 1rem 0 1.75rem; }
	h2 { font-size: 1.35rem; font-weight: 700; }
	.x { flex: none; display: grid; place-items: center; width: 2.75rem; height: 2.75rem; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--muted); transition: background-color 0.2s, color 0.2s; }
	.x:hover { background: rgba(255, 255, 255, 0.1); color: #fff; }
	.content { padding: 1rem 1.75rem 1.75rem; }
	@media (max-width: 560px) {
		dialog { padding: 0; }
		.box { margin: auto 0 0; width: 100%; border-radius: 14px 14px 0 0; }
		header { padding-left: 1.25rem; }
		.content { padding: 0.75rem 1.25rem 1.5rem; }
	}
</style>
