<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { fly } from 'svelte/transition';
	import { runBattle } from '#lib/battle.svelte.ts';
	import Encounter from '#lib/components/Encounter.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import ReminderPopup from '#lib/components/ReminderPopup.svelte';
	import Crystal from '#lib/components/Crystal.svelte';
	import Person from '#lib/components/Person.svelte';
	import StartMenu from '#lib/components/StartMenu.svelte';
	import TodoForm from '#lib/components/TodoForm.svelte';
	import { DAY_SHORT, fmtLong, fmtShort, weekday } from '#lib/dates.ts';
	import { push } from '#lib/push.svelte.ts';
	import { sfx } from '#lib/sfx.ts';
	import { AppStore, provideApp } from '#lib/store.svelte.ts';

	let { data, children } = $props();
	const app = provideApp(new AppStore(untrack(() => data)));

	const tabs = [
		{ href: '/tugas', icon: 'list-box', label: 'Tugas' },
		{ href: '/kalender', icon: 'calendar', label: 'Kalender' },
		{ href: '/makhluk', icon: 'sparkles', label: 'Makhluk' },
		{ href: '/profil', icon: 'user', label: 'Profil' }
	];

	$effect(() => {
		document.documentElement.dataset.theme = app.settings.theme;
		document.documentElement.dataset.motion = app.settings.motion ? 'on' : 'off';
		// Bilah status HP mengikuti warna header.
		document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--frame').trim());
	});
	$effect(() => app.persist());
	$effect(() => {
		if (!app.offline && !app.waiting) return;
		const id = setInterval(() => void app.reconnect(), 20_000);
		return () => clearInterval(id);
	});
	$effect(() => {
		const id = setInterval(() => app.tick(), 5000);
		untrack(() => {
			const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
			void push.start(app.settings.notify);
			if (tz && tz !== app.settings.tz) void app.saveSettings({ tz });
		});
		const fresh = (e: MessageEvent) => e.data === 'muat-ulang' && void app.refresh(true);
		navigator.serviceWorker?.addEventListener('message', fresh);
		return () => {
			clearInterval(id);
			navigator.serviceWorker?.removeEventListener('message', fresh);
		};
	});

	function visible() {
		if (document.visibilityState === 'hidden') void app.flushSync();
		else {
			app.tick();
			void (app.waiting || app.offline ? app.reconnect() : app.refresh());
		}
	}

	async function logout() {
		try {
			await app.logout();
			await runBattle(() => goto('/?keluar', { refreshAll: true }), { style: app.settings.transition });
		} catch (e) {
			app.fail(e);
		}
	}
	const add = () => {
		sfx('throw');
		const day = page.url.pathname === '/kalender' ? page.url.searchParams.get('hari') : null;
		app.editing = { date: day && day >= app.now.date ? day : undefined };
	};
</script>

<svelte:window ononline={() => app.reconnect()} onoffline={() => (app.offline = true)} />
<svelte:document onvisibilitychange={visible} />

<header>
	<div class="in">
		<a class="logo" href="/tugas"><img src="/nm/logo.png" alt="" width="40" height="40" /><b>Poké<i>Do</i></b></a>
		<nav aria-label="Halaman utama">
			{#each tabs as t}
				<a href={t.href} aria-current={page.url.pathname === t.href ? 'page' : undefined} onclick={() => sfx('tap')}><Icon name={t.icon} /><span>{t.label}</span></a>
			{/each}
		</nav>
		<a class="me" href="/profil" aria-label="{app.user.name}, level {app.level}. Buka profil">
			<span class="face"><Person who={app.user.avatar} head size={42} /></span>
			<span class="lv"><b class="nm">{app.user.name}</b><span class="num">Lv {app.level}</span><span class="xp"><i style="width:{(app.levelProgress.have / app.levelProgress.need) * 100}%"></i></span></span>
		</a>
		<time class="num" datetime="{app.now.date}T{app.now.time}" title={fmtLong(app.now.date)}><b>{app.now.time}</b><span>{DAY_SHORT[weekday(app.now.date)]}, {fmtShort(app.now.date)}</span></time>
	</div>
	{#if app.offline || app.waiting}
		<p class="net" role="status">{app.offline ? 'Sedang offline. Centangan tetap tersimpan dan dikirim saat online.' : 'Mengirim centangan...'}{app.waiting ? ` (${app.waiting} menunggu)` : ''}</p>
	{/if}
</header>

{@render children()}

<StartMenu onlogout={logout} />

<button class="fab" onclick={add}>
	<span class="glow" aria-hidden="true"></span>
	<span class="gem"><Crystal kind="biasa" size={96} /></span>
	<span class="tag">Buat to-do</span>
</button>

{#if app.editing}
	<TodoForm todo={app.editing.todo} date={app.editing.date} onclose={() => (app.editing = null)} />
{/if}
{#if app.ring}{#key app.ring}<ReminderPopup />{/key}{/if}

{#if app.encounter}{#key app.encounter}<Encounter />{/key}{/if}

<div class="toasts" aria-live="polite" popover="manual" {@attach (n) => { if (app.toasts.length) { n.hidePopover?.(); n.showPopover?.(); } }}>
	{#each app.toasts as t (t.id)}
		<div class="win toast {t.kind}" in:fly={{ y: -16, duration: 150 }}>
			{#if t.kind === 'win'}<Person who={app.user.avatar} head size={48} />{:else}<Icon name={t.kind === 'error' ? 'warning-diamond' : 'check'} />{/if}
			<span>{t.text}</span>
		</div>
	{/each}
</div>

<style>
	:global(body) { background-image: url(/nm/tema/zamrud.webp); background-size: 256px 256px; image-rendering: pixelated; }
	:global([data-theme='bara'] body) { background-image: url(/nm/tema/bara.webp); }
	:global([data-theme='samudra'] body) { background-image: url(/nm/tema/samudra.webp); }
	:global([data-theme='senja'] body) { background-image: url(/nm/tema/senja.webp); }
	:global([data-theme='malam'] body) { background-image: url(/nm/tema/malam.webp); }
	header { position: sticky; top: 0; z-index: 30; color: var(--on-frame); box-shadow: 0 3px 0 var(--frame-soft), 0 6px 0 var(--edge, #2b2d42);
		background: repeating-conic-gradient(rgb(0 0 0 / 0.16) 0 25%, transparent 0 50%) 0 100% / 12px 12px repeat-x, linear-gradient(rgb(255 255 255 / 0.14) 0 4px, transparent 4px), var(--frame); }
	header { padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) 0 env(safe-area-inset-left, 0px); }
	.net { position: relative; padding: 5px 14px; background: #2b2d42; color: #ffe6a3; text-align: center; line-height: 1.2; }
	.in { width: min(1240px, 100%); margin: 0 auto; padding: 6px 16px; display: flex; align-items: center; gap: 18px; }
	.logo { display: flex; align-items: center; gap: 10px; text-decoration: none; font: 400 1.0625rem var(--display); }
	.logo b { font-weight: 400; padding-top: 4px; }
	.logo i { font-style: normal; color: #ffd65a; }
	:global([data-theme='malam']) .logo i { color: #7a3d00; }
	nav { display: flex; gap: 4px; margin: 0 auto; }
	nav a { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 4px 16px; text-decoration: none; font-size: 1.125rem; font-weight: 600; }
	nav a:hover { background: rgb(0 0 0 / 0.16); }
	nav a[aria-current] { background: var(--paper); color: var(--ink); }
	time { display: grid; justify-items: end; line-height: 1.1; white-space: nowrap; }
	time b { font-size: 1.375rem; font-weight: 400; }
	.me { display: flex; align-items: center; gap: 9px; text-decoration: none; }
	.face { overflow: hidden; background: var(--frame-soft); box-shadow: 0 0 0 3px #2b2d42; }
	.lv { display: grid; line-height: 1.1; }
	.nm { max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; }
	.xp { width: 76px; height: 9px; margin-top: 3px; padding: 2px; background: #2b2d42; }
	.xp i { display: block; height: 100%; background: #22b8c2; }

	.fab { position: fixed; right: 20px; bottom: calc(18px + var(--safe-b)); z-index: 35; display: grid; justify-items: center; filter: drop-shadow(0 5px 0 rgb(0 0 0 / 0.28)); }
	.gem { position: relative; margin: -14px 0 -10px; animation: bob 1.6s steps(4) infinite; }
	.fab:hover .gem { scale: 1.1; }
	.glow { position: absolute; top: -16px; left: 50%; width: 104px; height: 104px; margin-left: -52px; background: conic-gradient(from 0deg, var(--g) 0 8%, transparent 8% 12.5%, var(--g) 12.5% 20.5%, transparent 20.5% 25%, var(--g) 25% 33%, transparent 33% 37.5%, var(--g) 37.5% 45.5%, transparent 45.5% 50%, var(--g) 50% 58%, transparent 58% 62.5%, var(--g) 62.5% 70.5%, transparent 70.5% 75%, var(--g) 75% 83%, transparent 83% 87.5%, var(--g) 87.5% 95.5%, transparent 95.5%); --g: rgb(255 226 110 / 0.85); border-radius: 50%; animation: halo 6s steps(24) infinite, pulse 1.6s steps(5) infinite; }
	@keyframes halo { to { rotate: 360deg; } }
	@keyframes pulse { 50% { scale: 1.14; opacity: 0.55; } }
	.tag { position: relative; margin-top: -4px; padding: 3px 10px 4px; background: #2b2d42; color: #fff; font-weight: 600; font-size: 1rem; }

	.toasts { position: fixed; inset: calc(74px + env(safe-area-inset-top, 0px)) 12px auto auto; margin: 0; padding: 0; border: 0; background: none; color: var(--ink); overflow: visible; display: grid; gap: 8px; width: min(340px, calc(100vw - 24px)); pointer-events: none; }
	.toast { display: flex; align-items: center; gap: 10px; padding: 11px 14px; font-weight: 600; overflow-wrap: anywhere; }
	.toast.error { color: var(--danger); }
	.toast.win.win { background: var(--gold-soft); }
	.toast:not(.error):not(.ok) { background: var(--gold-soft); }

	@media (max-width: 960px) { .in { gap: 10px; } nav a { padding: 4px 8px; gap: 5px; font-size: 1.0625rem; } .lv { display: none; } .nm { display: none; } }
	@media (max-width: 760px) {
		.in { padding: 6px 12px 8px; gap: 12px; }
		.logo { gap: 8px; margin-right: auto; font-size: 0.875rem; }
		.logo img { width: 32px; height: 32px; }
		.nm { display: none; }
		.lv { display: grid; }
		.xp { width: 52px; }
		time b { font-size: 1.1875rem; }
		time span { font-size: 0.9375rem; }
		nav { position: fixed; inset: auto 0 0 0; z-index: 36; margin: 0; padding: 7px 8px calc(7px + var(--safe-b)) 74px; gap: 3px; background: var(--frame); box-shadow: 0 -3px 0 var(--frame-soft), 0 -6px 0 var(--edge, #2b2d42); }
		nav a { flex: 1; flex-direction: column; justify-content: center; gap: 0; min-height: 54px; padding: 3px; font-size: 1rem; }
		.fab { right: 12px; bottom: calc(84px + var(--safe-b)); }
		.fab .tag { display: none; }
	}
</style>
