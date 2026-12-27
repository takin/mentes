<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Snippet } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import { act } from './act';

	let {
		action,
		id,
		label,
		title,
		confirm = 'Delete',
		blocked = false,
		children
	}: {
		action: string;
		id: number;
		label: string;
		title: string;
		confirm?: string;
		/** Explains, instead of offering, a delete that can't go through. */
		blocked?: boolean;
		children: Snippet;
	} = $props();

	let open = $state(false);
	let busy = $state(false);
	let problem = $state('');
</script>

<button type="button" class="icon" aria-label={label} title={label} onclick={() => { problem = ''; open = true; }}><Icon name="trash" size={20} /></button>

{#if open}
	<Modal {title} onclose={() => (open = false)}>
		<form method="POST" {action} {@attach enhance(act({ busy: (b) => (busy = b), done: () => (open = false), error: (t) => (problem = t) }))}>
			<input type="hidden" name="id" value={id} />
			<p>{@render children()}</p>
			{#if problem}<p class="error" role="alert">{problem}</p>{/if}
			<div class="foot">
				<button type="button" class="btn" data-autofocus onclick={() => (open = false)}>{blocked ? 'Got it' : 'Cancel'}</button>
				{#if !blocked}<button class="btn red" disabled={busy}>{busy ? 'Working…' : confirm}</button>{/if}
			</div>
		</form>
	</Modal>
{/if}
