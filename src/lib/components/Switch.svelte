<script lang="ts">
	let {
		label,
		hint = '',
		name,
		value = 'on',
		checked = $bindable(false),
		disabled = false
	}: { label: string; hint?: string; name: string; value?: string | number; checked?: boolean; disabled?: boolean } = $props();
</script>

<label>
	<span class="text"><span>{label}</span>{#if hint}<small>{hint}</small>{/if}</span>
	<input type="checkbox" role="switch" {name} {value} bind:checked {disabled} />
</label>

<style>
	label { display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; min-height: 3rem; padding: 0.4rem 0; cursor: pointer; }
	.text { display: grid; gap: 0.15rem; }
	small { color: var(--muted); font-size: 0.82rem; }
	input[type='checkbox'] { appearance: none; flex: none; position: relative; width: 2.75rem; height: 1.5rem; margin: 0; border-radius: 1rem; background: #6b6b6b; cursor: pointer; transition: background-color 0.2s; }
	input[type='checkbox']::after { content: ''; position: absolute; top: 3px; left: 3px; width: 1.125rem; height: 1.125rem; border-radius: 50%; background: #fff; transition: transform 0.25s var(--ease-out); }
	input[type='checkbox']:disabled { opacity: 0.5; cursor: default; }
	input[type='checkbox']:checked { background: var(--red); }
	input[type='checkbox']:checked::after { transform: translateX(1.25rem); }
</style>
