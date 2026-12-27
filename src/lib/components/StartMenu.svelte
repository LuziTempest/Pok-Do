<script lang="ts">
	/** Dashboard di kiri bawah yang bisa dibuka dan ditutup. */
	import { page } from '$app/state';
	import { THEMES } from '#lib/defaults.ts';
	import { sfx } from '#lib/sfx.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import Icon from './Icon.svelte';
	import Item from './Item.svelte';
	import Person from './Person.svelte';

	let { onlogout }: { onlogout: () => void } = $props();
	const app = useApp();
	let open = $state(false);
	let button = $state<HTMLButtonElement>();

	const today = $derived(app.list.filter((o) => o.group === 'today' && o.status !== 'cancelled'));
	const left = $derived(today.filter((o) => o.status !== 'done').length);
	const missed = $derived(app.list.filter((o) => o.status === 'missed').length);
	const links = [
		{ href: '/tugas', icon: 'gulungan', label: 'Tugas' },
		{ href: '/kalender', icon: 'peta', label: 'Kalender' },
		{ href: '/profil', icon: 'lencana', label: 'Profil dan laporan' },
		{ href: '/makhluk', icon: 'buku', label: 'Makhluk dan desa' },
		{ href: '/pengaturan#kategori', icon: 'permata-daun', label: 'Atur kategori' },
		{ href: '/pengaturan#todo', icon: 'kompas', label: 'Atur to-do dan urutan' },
		{ href: '/pengaturan', icon: 'tas', label: 'Semua pengaturan' }
	];

	function set(v: boolean) {
		if (v === open) return;
		sfx(v ? 'open' : 'close');
		open = v;
		if (!v) button?.focus();
	}
	async function sync() {
		if (await app.sync()) app.toast('Spreadsheet sudah diperbarui.');
		else app.toast(app.syncError, 'error');
	}
</script>

<svelte:window onkeydown={(e) => open && e.key === 'Escape' && set(false)} />

{#if open}
	<button class="veil" tabindex="-1" aria-label="Tutup dashboard" onclick={() => set(false)}></button>
	<div class="win panel" id="dashboard" role="region" aria-label="Dashboard">
		<div class="who">
			<Person who={app.user.avatar} head size={76} />
			<div>
				<strong>{app.user.name}</strong>
				<span class="muted">Level {app.level}</span>
				<div class="xp" role="img" aria-label="{app.levelProgress.have} dari {app.levelProgress.need} XP"><i style="width:{(app.levelProgress.have / app.levelProgress.need) * 100}%"></i></div>
			</div>
		</div>
		<p class="sum">{left ? `${left} tugas menunggu hari ini` : 'Hari ini sudah beres'}{missed ? `, ${missed} terlewat` : ''}.</p>
		<nav aria-label="Menu dashboard">
			{#each links as l}
				<a href={l.href} aria-current={page.url.pathname === l.href ? 'page' : undefined} onclick={() => set(false)}><Item id={l.icon} size={32} />{l.label}</a>
			{/each}
		</nav>
		<div class="tema">
			<span class="label">Tema</span>
			<div>
				{#each THEMES as t}
					<button title={t.name} aria-label="Tema {t.name}" aria-pressed={app.settings.theme === t.key} style="--a:{t.swatch[0]};--b:{t.swatch[1]}" onclick={() => { sfx('tap'); void app.saveSettings({ theme: t.key }); }}></button>
				{/each}
			</div>
		</div>
		<label class="switch"><span>Efek suara</span><input type="checkbox" checked={app.settings.sound} onchange={(e) => { void app.saveSettings({ sound: e.currentTarget.checked }); sfx('tap'); }} /></label>
		{#if app.sheets}
			<button class="act" onclick={sync} disabled={app.syncState === 'busy'}><Icon name="refresh" size={20} />{app.syncState === 'busy' ? 'Mengirim ke spreadsheet...' : 'Kirim ke spreadsheet'}</button>
		{/if}
		<button class="act out" onclick={() => { set(false); onlogout(); }}><Icon name="logout" size={20} />Sign out</button>
	</div>
{/if}

<button bind:this={button} class={['btn menu', { open }]} aria-expanded={open} aria-controls="dashboard" onclick={() => set(!open)}>
	<Icon name={open ? 'close' : 'menu'} /><span>Dashboard</span>
</button>

<style>
	.menu { position: fixed; left: 12px; bottom: calc(12px + var(--safe-b)); z-index: 41; min-height: 52px; font-size: 1.125rem; --b: var(--paper); }
	.veil { position: fixed; inset: 0; z-index: 39; background: rgb(20 22 42 / 0.35); }
	.panel { position: fixed; left: 12px; bottom: calc(82px + var(--safe-b)); z-index: 40; width: min(320px, calc(100vw - 30px)); max-height: calc(100dvh - 104px); overflow-y: auto; padding: 14px; display: grid; gap: 9px; animation: up 0.16s steps(4); transform-origin: left bottom; }
	@keyframes up { from { transform: translateY(24px) scaleY(0.4); opacity: 0.3; } }
	.who { display: flex; align-items: center; gap: 12px; }
	.who > :global(.p) { background-color: var(--frame-soft); }
	.who div { flex: 1; min-width: 0; display: grid; }
	.who strong { font-size: 1.25rem; overflow-wrap: anywhere; line-height: 1.15; }
	.xp { height: 9px; margin-top: 5px; padding: 2px; background: #2b2d42; }
	.xp i { display: block; height: 100%; background: #22b8c2; }
	.sum { padding: 7px 10px; background: var(--paper-2); }
	nav { display: grid; }
	nav a, .act { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 42px; padding: 4px 8px; text-decoration: none; font-weight: 600; text-align: left; }
	nav a:hover, .act:hover { background: var(--paper-2); }
	nav a[aria-current] { background: var(--frame); color: var(--on-frame); }
	.tema { display: flex; align-items: center; justify-content: space-between; padding: 0 8px; }
	.tema div { display: flex; gap: 8px; }
	.tema button { width: 30px; height: 30px; background: linear-gradient(135deg, var(--a) 50%, var(--b) 50%); box-shadow: 0 0 0 2px var(--ink-soft); }
	.tema button[aria-pressed='true'] { box-shadow: 0 0 0 2px var(--paper), 0 0 0 5px var(--gold); }
	.switch { padding: 0 8px; font-weight: 600; }
	.out { color: var(--danger); border-top: 3px dotted var(--line); }
	@media (max-width: 760px) {
		.menu { left: 6px; bottom: calc(8px + var(--safe-b)); min-height: 54px; width: 54px; padding: 0; --b: var(--paper-2); }
		.menu span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
	}
</style>
