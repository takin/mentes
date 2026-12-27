<script lang="ts">
	import { enhance } from '$app/forms';
	import { fade } from 'svelte/transition';
	import Avatar from '#lib/components/Avatar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	let { data, form } = $props();

	let picked = $state<number | null>(null);
	let opening = $state<number | null>(null);
	const pickedProfile = $derived(data.profiles.find((p) => p.id === picked));
	// Mirrors the server rule; the server is the one that actually enforces it.
	const needsPinUpFront = (p: { id: number; is_kid: number }) =>
		p.id !== data.currentId && (!p.is_kid || data.currentIsKid);

	$effect(() => {
		if (form && 'needsPin' in form) picked = form.profile ?? null;
	});

	// Keep the chosen avatar spinning until the home page is ready to replace this one.
	const select = (id: number) =>
		enhance(() => {
			opening = id;
			return async ({ update }) => {
				try {
					await update();
				} finally {
					opening = null;
				}
			};
		});
	const focus = (el: HTMLInputElement) => el.focus();
</script>

<svelte:head><title>Who's watching? · Mentes</title></svelte:head>
<svelte:window onkeydown={(e) => e.key === 'Escape' && (picked = null)} />

<a class="brand" href="/">MENTES</a>
<main class={{ dim: picked !== null }} inert={picked !== null}>
	<h1>Who's watching?</h1>
	<ul>
		{#each data.profiles as p, i (p.id)}
			<li style:--i={i}>
				{#snippet tile()}
					<span class="avatar"><Avatar color={p.avatar} kid={!!p.is_kid} />{#if opening === p.id}<span class="spin"></span>{/if}</span>
					<span class="name">{p.name}</span>
					{#if needsPinUpFront(p)}<span class="lock"><Icon name="lock" size={18} /><span class="sr-only">PIN required</span></span>{/if}
				{/snippet}
				{#if needsPinUpFront(p)}
					<button class="profile" type="button" onclick={() => (picked = p.id)}>{@render tile()}</button>
				{:else}
					<form method="POST" action="?/select" {@attach select(p.id)}>
						<input type="hidden" name="profile" value={p.id} />
						<button class="profile" type="submit" disabled={opening !== null}>{@render tile()}</button>
					</form>
				{/if}
			</li>
		{/each}
	</ul>
</main>

{#if pickedProfile}
	<div class="pin" role="dialog" aria-modal="true" aria-labelledby="pin-title" transition:fade={{ duration: 220 }}>
		<form method="POST" action="?/select" {@attach select(pickedProfile.id)}>
			<span class="small"><Avatar color={pickedProfile.avatar} kid={!!pickedProfile.is_kid} />{#if opening !== null}<span class="spin"></span>{/if}</span>
			<h2 id="pin-title">Enter the parent PIN to open {pickedProfile.name}</h2>
			<input type="hidden" name="profile" value={pickedProfile.id} />
			{#key form}
				<input class={['code', { shake: form?.error }]} name="pin" type="password" inputmode="numeric" maxlength="8" aria-label="Parent PIN" autocomplete="off" required {@attach focus} />
			{/key}
			<p class="error" role="alert">{form?.error && form.profile === picked ? form.error : ''}</p>
			<div class="actions">
				<button class="btn" type="button" onclick={() => (picked = null)}>Cancel</button>
				<button class="btn primary" type="submit" disabled={opening !== null}>Continue</button>
			</div>
		</form>
	</div>
{/if}

<style>
	.brand { position: absolute; top: 1.4rem; left: var(--pad); }
	main { min-height: 100dvh; display: grid; place-content: center; justify-items: center; gap: clamp(1.5rem, 3vw, 2.5rem); padding: 5rem 1.5rem 3rem; transition: scale 0.4s var(--ease), opacity 0.4s; }
	main.dim { scale: 0.96; opacity: 0.3; }
	h1 { font-size: clamp(2rem, 4vw, 3.6rem); font-weight: 500; text-align: center; animation: rise 0.6s var(--ease-out) both; }
	ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: clamp(1rem, 2vw, 2rem); }
	li { animation: rise 0.6s var(--ease-out) both; animation-delay: calc(0.07s * (var(--i) + 1)); }
	.profile { --size: clamp(7rem, 10vw, 11rem); display: grid; justify-items: center; gap: 0.9rem; width: var(--size); padding: 0; border: 0; background: none; color: #a3a3a3; opacity: 1; }
	.avatar { position: relative; width: var(--size); height: var(--size); border-radius: 6px; outline: 3px solid transparent; outline-offset: 0; transition: outline-color 0.2s, scale 0.35s var(--ease-out); }
	.name { font-size: clamp(1rem, 1.3vw, 1.3rem); transition: color 0.2s; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.profile:hover, .profile:focus-visible { color: #fff; outline: 0; }
	.profile:hover .avatar, .profile:focus-visible .avatar { outline-color: #fff; scale: 1.05; }
	.lock { margin-top: -0.3rem; }
	.spin { position: absolute; inset: 0; border-radius: inherit; background: rgba(0, 0, 0, 0.55); display: grid; place-items: center; }
	.spin::after { content: ''; width: 45%; aspect-ratio: 1; border-radius: 50%; border: 4px solid rgba(255, 255, 255, 0.2); border-top-color: var(--red); animation: spin 0.8s linear infinite; }

	.pin { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 1.5rem; background: rgba(0, 0, 0, 0.82); }
	.pin form { display: grid; justify-items: center; gap: 1.25rem; width: min(30rem, 100%); text-align: center; animation: rise 0.45s var(--ease-out); }
	.small { position: relative; width: 5rem; height: 5rem; }
	h2 { font-size: clamp(1.3rem, 2.4vw, 1.9rem); font-weight: 500; }
	input.code:not([type='checkbox'], [type='hidden']) { width: min(18rem, 100%); min-height: 4rem; font-size: 2rem; letter-spacing: 0.5em; text-indent: 0.5em; text-align: center; background: #000; border-color: #fff; }
	.shake { animation: shake 0.4s; }
	@keyframes shake { 20%, 60% { translate: -8px 0; } 40%, 80% { translate: 8px 0; } }
	.error { min-height: 1.3rem; }
	.actions { display: flex; gap: 0.75rem; }
</style>
