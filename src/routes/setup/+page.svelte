<script lang="ts">
	import { enhance } from '$app/forms';
	let { form } = $props();
</script>

<svelte:head><title>Set up · Mentes</title></svelte:head>
<a class="brand" href="/">MENTES</a>
<main>
	<form method="POST" {@attach enhance()}>
		<h1>Set a parent PIN</h1>
		<p>It opens adult profiles and is needed to leave a kids profile, so kids can't switch out of theirs.</p>
		<label>Setup key<input name="key" type="password" autocomplete="off" required /></label>
		<label>PIN, 4 to 8 digits<input name="pin" type="password" inputmode="numeric" autocomplete="new-password" required /></label>
		<label>Confirm PIN<input name="confirm" type="password" inputmode="numeric" autocomplete="new-password" required /></label>
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		<button class="btn red" type="submit">Save PIN</button>
	</form>
</main>

<style>
	.brand { position: absolute; top: 1.4rem; left: var(--pad); }
	main { min-height: 100dvh; display: grid; place-items: center; padding: 5rem 1rem 2rem; background: radial-gradient(90% 70% at 50% 0%, #4a0a0e, transparent 70%); }
	form { display: grid; gap: 1.1rem; width: min(28rem, 100%); padding: clamp(1.5rem, 6vw, 3.5rem); background: rgba(0, 0, 0, 0.7); border-radius: var(--radius); animation: rise 0.6s var(--ease-out); }
	h1 { font-size: 2rem; }
	p { color: var(--soft); }
	label { display: grid; gap: 0.35rem; font-size: 0.875rem; color: var(--soft); }
	input:not([type='checkbox'], [type='hidden']) { min-height: 3.25rem; font-size: 1rem; }
	.btn { margin-top: 0.5rem; min-height: 3rem; }
</style>
