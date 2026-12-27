<script lang="ts">
	import { enhance } from '$app/forms';
	import { act } from './act';

	let saving = $state(false);
	let problem = $state('');
	let next = $state('');
	let again = $state('');
	let form: HTMLFormElement;

	const mismatch = $derived(again.length >= next.length && again.length > 0 && again !== next);
	const send = act({
		busy: (b) => (saving = b),
		done: () => {
			form.reset();
			next = again = problem = '';
		},
		error: (t) => (problem = t)
	});
</script>

<div class="section-head">
	<div>
		<h1>Parent PIN</h1>
		<p>Opens adult profiles, and stops kids from leaving theirs.</p>
	</div>
</div>

<form
	class="stack card"
	bind:this={form}
	method="POST"
	action="?tab=pin&/changePin"
	{@attach enhance((input) => {
		// A mistyped PIN would lock the parents out, so catch it before it is saved.
		if (next !== again) {
			problem = 'The new PINs do not match.';
			return input.cancel();
		}
		return send(input);
	})}
>
	<label class="field">Current PIN<input name="current_pin" type="password" inputmode="numeric" maxlength="8" autocomplete="off" required /></label>
	<label class="field">New PIN<input name="new_pin" type="password" inputmode="numeric" pattern="[0-9]{'{4,8}'}" title="4 to 8 digits" maxlength="8" autocomplete="off" required bind:value={next} /><small>4 to 8 digits.</small></label>
	<label class="field">New PIN again<input type="password" inputmode="numeric" maxlength="8" autocomplete="off" required aria-invalid={mismatch} bind:value={again} /></label>
	{#if mismatch}<p class="error">The new PINs do not match.</p>{:else if problem}<p class="error" role="alert">{problem}</p>{/if}
	<div><button class="btn red" disabled={saving}>{saving ? 'Saving…' : 'Change PIN'}</button></div>
</form>
