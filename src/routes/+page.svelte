<script lang="ts">
	import { deserialize } from '$app/forms';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { runBattle } from '#lib/battle.svelte.ts';
	import IntroScene from '#lib/components/IntroScene.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Person from '#lib/components/Person.svelte';
	import TypeText from '#lib/components/TypeText.svelte';
	import { AVATAR_COUNT } from '#lib/defaults.ts';
	import { ORANG } from '#lib/makhluk.ts';
	import { setSound, sfx } from '#lib/sfx.ts';

	let { data, form } = $props();

	type Mode = 'menu' | 'login' | 'register';
	let user = $derived(data.user);
	let mode = $derived<Mode>((form as { mode?: Mode } | null)?.mode ?? 'menu');
	let message = $derived((form as { message?: string } | null)?.message ?? '');
	let burst = $state(false);
	let origin = $state({ x: 0, y: 0 });
	let typed = $state(false);
	let busy = $state(false);
	let leaving = $state(false);
	let reveal = $state(false);
	let avatar = $state(0);
	let scene = $state<IntroScene>();
	let canvas = $state<HTMLCanvasElement>();
	let ready = $state(false);
	let instant = $state(false);

	const hello = () => {
		const h = new Date().getHours();
		return h < 4 ? 'Selamat malam' : h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
	};
	const greeting = $derived(
		user ? `${hello()}, ${user.name}! Makhluk-makhlukmu sudah menunggu. Siap lanjut menangkap tugas hari ini?` : `${hello()}! Selamat datang di PokéDo, tempat setiap tugas bisa kamu tangkap. Sudah punya akun?`
	);

	onMount(() => {
		if (user) {
			setSound(user.sound);
			document.documentElement.dataset.motion = user.motion ? 'on' : 'off';
		}
		// Setelah keluar akun atau salah isi form, animasi tidak perlu diulang.
		instant = Boolean(form) || new URL(location.href).searchParams.has('keluar');
		ready = true;
	});

	async function enter() {
		leaving = true;
		await runBattle(() => goto('/tugas', { refreshAll: true }), { source: canvas, style: user?.transition ?? 'random' });
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (busy) return;
		busy = true;
		message = '';
		const el = e.currentTarget as HTMLFormElement;
		const fd = new FormData(el);
		fd.set('tz', Intl.DateTimeFormat().resolvedOptions().timeZone);
		try {
			const res = await fetch(el.action, { method: 'POST', body: fd, headers: { 'x-sveltekit-action': 'true', accept: 'application/json' } });
			const result = deserialize(await res.text());
			if (result.type === 'success') return void (await enter());
			sfx('error');
			if (result.type === 'failure') message = String(result.data?.message ?? 'Belum berhasil. Coba lagi.');
			else message = 'Server sedang bermasalah. Pastikan database sudah terhubung, lalu coba lagi.';
		} catch {
			sfx('error');
			message = 'Tidak bisa terhubung. Periksa internet kamu, lalu coba lagi.';
		} finally {
			busy = false;
		}
	}

	async function switchAccount() {
		await fetch('/api/logout', { method: 'POST' });
		user = null;
		typed = false;
		mode = 'menu';
	}

	const pick = (m: Mode) => {
		sfx('open');
		message = '';
		mode = m;
	};
	const skip = () => !burst && scene?.skip();
</script>

<svelte:window onkeydown={(e) => (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') && skip()} />

{#if ready}<IntroScene bind:this={scene} bind:canvas {instant} avatar={user?.avatar ?? avatar} onburst={(x, y) => { origin = { x, y }; burst = true; }} />{/if}

{#if !burst}
	<button class="skip" onclick={skip}>Lewati <Icon name="chevron-right" size={20} /></button>
{:else}
	<main class={{ leaving }}>
		<h1 aria-label="PokéDo" style="--ox:{origin.x}px;--oy:{origin.y}px">
			{#each 'PokéDo' as ch, i}<span class={{ alt: i > 3 }} aria-hidden="true" style="--i:{i}">{ch}</span>{/each}
		</h1>

		{#if mode === 'menu'}
			<div class="bottom">
				<div class="win talk"><p><TypeText text={greeting} ondone={() => (typed = true)} /></p></div>
				<nav class={['win choices', { typed }]} aria-label="Pilihan masuk">
					{#if user}
						<button class="opt" onclick={enter}>Lanjutkan</button>
						<button class="opt" onclick={switchAccount}>Ganti akun</button>
					{:else}
						<button class="opt" onclick={() => pick('login')}>Masuk</button>
						<button class="opt" onclick={() => pick('register')}>Daftar</button>
					{/if}
				</nav>
			</div>
		{:else}
			{#key mode}
				<form class="win auth" method="POST" action="?/{mode}" onsubmit={submit}>
					<h2>{mode === 'login' ? 'Masuk' : 'Daftar akun baru'}</h2>
					{#if mode === 'register'}
						<fieldset>
							<legend class="label">Pilih karaktermu</legend>
							<div class="avatars">
								{#each { length: AVATAR_COUNT } as _, i}
									<label class={{ on: avatar === i }}>
										<input class="sr" type="radio" name="avatar" value={i} bind:group={avatar} />
										<Person who={i} head size={57} /><small>{ORANG[i].nama}</small>
									</label>
								{/each}
							</div>
						</fieldset>
						<label class="field"><span>Nama</span><input class="input" name="name" required maxlength="24" autocomplete="nickname" value={(form as any)?.name ?? ''} /></label>
					{/if}
					<label class="field"><span>Email</span><input class="input" type="email" name="email" required autocomplete="email" value={(form as any)?.email ?? ''} /></label>
					<div class="field">
						<label class="label" for="pw">Kata sandi{mode === 'register' ? ' (minimal 8 huruf)' : ''}</label>
						<div class="pw">
							<input id="pw" class="input" type={reveal ? 'text' : 'password'} name="password" required minlength={mode === 'register' ? 8 : undefined} maxlength="200" autocomplete={mode === 'login' ? 'current-password' : 'new-password'} />
							<button type="button" class="btn small" onclick={() => (reveal = !reveal)}>{reveal ? 'Tutup' : 'Lihat'}</button>
						</div>
					</div>
					{#if message}<p class="err" role="alert">{message}</p>{/if}
					<div class="row">
						<button type="button" class="btn" onclick={() => { sfx('close'); mode = 'menu'; }}>Kembali</button>
						<button class="btn primary grow" disabled={busy}>{busy ? 'Sebentar...' : mode === 'login' ? 'Masuk' : 'Daftar dan mulai'}</button>
					</div>
					<p class="muted swap">
						{mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}
						<button type="button" onclick={() => pick(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Daftar' : 'Masuk'}</button>
					</p>
				</form>
			{/key}
		{/if}
	</main>
{/if}

<style>
	main { position: relative; min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 18px; padding: calc(clamp(24px, 8vh, 90px) + env(safe-area-inset-top, 0px)) 14px calc(18px + var(--safe-b)); transition: opacity 0.2s steps(3); }
	.leaving { opacity: 0; pointer-events: none; }
	.skip { position: fixed; right: 14px; bottom: calc(14px + var(--safe-b)); z-index: 2; display: flex; align-items: center; min-height: 44px; padding: 6px 12px; color: #fff; background: rgb(20 22 42 / 0.7); font-weight: 600; }

	h1 { display: flex; font-size: clamp(2rem, 9.5vw, 5rem); line-height: 1.2; }
	h1 span {
		color: #ffd65a; animation: fly 0.7s cubic-bezier(0.2, 1.3, 0.5, 1) both; animation-delay: calc(var(--i) * 70ms);
		text-shadow: 0 0.06em 0 #b3661a, 0.05em 0.12em 0 #14162a, -0.05em 0 0 #14162a, 0.05em 0 0 #14162a, 0 -0.05em 0 #14162a, 0 0.12em 0 #14162a, -0.05em 0.12em 0 #14162a, -0.05em -0.05em 0 #14162a, 0.05em -0.05em 0 #14162a;
	}
	h1 .alt { color: #7ee8e0; text-shadow: 0 0.06em 0 #0c5a6b, 0.05em 0.12em 0 #14162a, -0.05em 0 0 #14162a, 0.05em 0 0 #14162a, 0 -0.05em 0 #14162a, 0 0.12em 0 #14162a, -0.05em 0.12em 0 #14162a, -0.05em -0.05em 0 #14162a, 0.05em -0.05em 0 #14162a; }
	@keyframes fly { from { transform: translate(calc(var(--ox) - 50vw + (2.5 - var(--i)) * 1em), calc(var(--oy) - 22vh)) scale(0.05) rotate(-200deg); opacity: 0.4; } }

	.bottom { width: min(860px, 100%); display: flex; align-items: flex-end; gap: 14px; }
	.talk { flex: 1; min-height: 112px; padding: 20px 22px; font-size: 1.25rem; animation: rise 0.25s steps(4) 0.75s both; }
	.choices { flex: none; min-width: 210px; padding: 14px; visibility: hidden; }
	.choices.typed { visibility: visible; animation: rise 0.16s steps(3); }
	.opt { display: block; width: 100%; min-height: 46px; padding: 6px 10px 6px 34px; position: relative; text-align: left; font-size: 1.25rem; font-weight: 600; }
	.opt::before { content: ''; position: absolute; left: 10px; top: 50%; width: 12px; height: 16px; margin-top: -8px; background: var(--ink); clip-path: polygon(0 0, 34% 0, 34% 25%, 67% 25%, 67% 38%, 100% 38%, 100% 62%, 67% 62%, 67% 75%, 34% 75%, 34% 100%, 0 100%); opacity: 0; }
	.opt:hover::before, .opt:focus-visible::before { opacity: 1; animation: blink 0.8s steps(2) infinite; }
	.opt:hover { background: var(--paper-2); }

	.auth { width: min(440px, 100%); margin: auto; display: grid; gap: 14px; padding: 20px; animation: rise 0.18s steps(4); }
	.auth h2 { font-size: 1rem; }
	fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
	.avatars { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 6px; }
	.avatars small { font-size: 0.9375rem; line-height: 1; }
	.avatars label { display: grid; place-items: center; padding: 4px 0; background: var(--paper-2); cursor: pointer; overflow: hidden; }
	.avatars .on { background: var(--gold-soft); box-shadow: inset 0 0 0 3px var(--gold); }
	.avatars label:focus-within { outline: 3px solid var(--ink); }
	.pw { display: flex; gap: 6px; align-items: center; }
	.row { display: flex; gap: 8px; }
	.grow { flex: 1; }
	.swap button { color: var(--frame); font-weight: 700; text-decoration: underline; padding: 6px; }

	@media (max-width: 640px) {
		.bottom { flex-direction: column; align-items: stretch; gap: 8px; }
		.choices { order: -1; align-self: flex-end; }
		.talk, .opt { font-size: 1.125rem; }
	}
</style>
