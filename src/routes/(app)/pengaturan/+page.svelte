<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import { runBattle } from '#lib/battle.svelte.ts';
	import Item from '#lib/components/Item.svelte';
	import Mon from '#lib/components/Mon.svelte';
	import CategoryBadge from '#lib/components/CategoryBadge.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import Person from '#lib/components/Person.svelte';
	import { AVATAR_COUNT, CATEGORY_COLORS, CATEGORY_ICONS, LEVEL_LABEL, THEMES } from '#lib/defaults.ts';
	import { elementOf, monFor, ORANG } from '#lib/makhluk.ts';
	import { push } from '#lib/push.svelte.ts';
	import { pwa } from '#lib/pwa.svelte.ts';
	import { SORT_LABEL } from '#lib/engine.ts';
	import { sfx } from '#lib/sfx.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import type { Category, Settings, SortKey } from '#lib/types.ts';

	const app = useApp();
	const TRANSITIONS: [Settings['transition'], string][] = [['random', 'Acak'], ['waves', 'Gelombang glitch'], ['spiral', 'Spiral blok'], ['blinds', 'Tirai piksel']];

	let editing = $state<(Omit<Category, 'id'> & { id?: string }) | null>(null);
	let catError = $state('');
	let removing = $state<Category | null>(null);
	let name = $state(untrack(() => app.user.name));
	let avatar = $state(untrack(() => app.user.avatar));
	let current = $state('');
	let next = $state('');
	let pwMsg = $state<{ ok: boolean; text: string } | null>(null);
	let closing = $state(false);
	let closePw = $state('');
	let closeMsg = $state('');
	let permission = $state('Notification' in window ? Notification.permission : 'unsupported');

	const used = (id: string) => app.todos.filter((t) => t.categoryId === id).length;
	const synced = $derived(app.user.syncedAt ? new Date(app.user.syncedAt).toLocaleString('id-ID', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : null);

	async function saveCat(e: SubmitEvent) {
		e.preventDefault();
		const { id, ...c } = $state.snapshot(editing)!;
		if (!c.name.trim()) return void (catError = 'Nama kategori wajib diisi.');
		try {
			await app.saveCategory(c, id);
			sfx('check');
			editing = null;
		} catch (err) {
			catError = err instanceof Error ? err.message : 'Gagal menyimpan.';
		}
	}
	async function saveProfile(e: SubmitEvent) {
		e.preventDefault();
		try {
			await app.saveProfile(name, avatar);
			sfx('check');
			app.toast('Profil tersimpan.');
		} catch (err) {
			app.fail(err);
		}
	}
	async function savePassword(e: SubmitEvent) {
		e.preventDefault();
		try {
			await app.changePassword(current, next);
			current = next = '';
			pwMsg = { ok: true, text: 'Kata sandi diganti. Perangkat lain sudah dikeluarkan.' };
		} catch (err) {
			pwMsg = { ok: false, text: err instanceof Error ? err.message : 'Gagal mengganti kata sandi.' };
		}
	}
	async function closeAccount(e: SubmitEvent) {
		e.preventDefault();
		try {
			await app.deleteAccount(closePw);
			location.href = '/?keluar';
		} catch (err) {
			closeMsg = err instanceof Error ? err.message : 'Gagal menghapus akun.';
		}
	}
	let working = $state(false);
	onMount(() => void push.check());
	async function toggleNotify(on: boolean) {
		working = true;
		try {
			if (on) {
				permission = await Notification.requestPermission();
				if (permission !== 'granted') throw new Error('Izin notifikasi ditolak. Aktifkan lewat setelan situs di browser atau setelan aplikasi di HP.');
				await push.enable();
			} else await push.disable();
			await app.saveSettings({ notify: on });
			// Kirim jadwal pengingat terbaru ke Apps Script.
			if (app.sheets) void app.sync();
		} catch (e) {
			app.fail(e);
		} finally {
			working = false;
		}
	}
	async function testNotify() {
		try {
			await push.test();
			app.toast('Notifikasi percobaan dikirim.');
		} catch (e) {
			app.fail(e);
		}
	}
	async function sync() {
		if (await app.sync()) app.toast('Spreadsheet sudah diperbarui.');
		else app.toast(app.syncError, 'error');
	}
	const tryTransition = () => runBattle(() => goto('/pengaturan', { reset: false }), { style: app.settings.transition });
</script>

<svelte:head><title>Pengaturan | PokéDo</title></svelte:head>

<main class="page">
	<h1 class="title">Pengaturan</h1>

	<section class="win" id="tampilan">
		<h2><Item id="lentera" size={32} />Tampilan</h2>
		<div class="themes" role="group" aria-label="Tema">
			{#each THEMES as t}
				<button aria-pressed={app.settings.theme === t.key} onclick={() => { sfx('tap'); void app.saveSettings({ theme: t.key }); }}>
					<span class="sw" style="--a:{t.swatch[0]};--b:{t.swatch[1]};--c:{t.swatch[2]}"></span>{t.name}
				</button>
			{/each}
		</div>
		<label class="switch"><span>Efek suara 8-bit</span><input type="checkbox" checked={app.settings.sound} onchange={(e) => { void app.saveSettings({ sound: e.currentTarget.checked }); sfx('tap'); }} /></label>
		<label class="switch"><span>Animasi<small class="muted">Matikan bila gerakan membuat pusing</small></span><input type="checkbox" checked={app.settings.motion} onchange={(e) => app.saveSettings({ motion: e.currentTarget.checked })} /></label>
		<label class="switch"><span>Desa di halaman Tugas</span><input type="checkbox" checked={app.settings.village} onchange={(e) => app.saveSettings({ village: e.currentTarget.checked })} /></label>
		<label class="switch"><span>Makhluk di tiap tanggal kalender</span><input type="checkbox" checked={app.settings.calendarMon} onchange={(e) => app.saveSettings({ calendarMon: e.currentTarget.checked })} /></label>
		<a class="btn" href="/makhluk">Pilih makhluk yang tampil</a>
		<div class="line">
			<label class="field"><span>Transisi masuk</span><select class="input" value={app.settings.transition} onchange={(e) => app.saveSettings({ transition: e.currentTarget.value as Settings['transition'] })}>{#each TRANSITIONS as [k, v]}<option value={k}>{v}</option>{/each}</select></label>
			<button class="btn" onclick={tryTransition}>Coba</button>
		</div>
	</section>

	<section class="win" id="todo">
		<h2><Item id="kompas" size={32} />To-do dan urutan</h2>
		<label class="field"><span>Urutan bawaan</span><select class="input" value={app.settings.sort} onchange={(e) => app.saveSettings({ sort: e.currentTarget.value as SortKey })}>{#each Object.entries(SORT_LABEL) as [k, v]}<option value={k}>{v}</option>{/each}</select></label>
		<label class="field"><span>Kategori bawaan untuk to-do baru</span><select class="input" value={app.settings.defaultCategory ?? ''} onchange={(e) => app.saveSettings({ defaultCategory: e.currentTarget.value || null })}><option value="">Biasa Saja, bila ada</option>{#each app.categories as c}<option value={c.id}>{c.name}</option>{/each}</select></label>
		<label class="field"><span>Kalender dimulai hari</span><select class="input" value={String(app.settings.weekStart)} onchange={(e) => app.saveSettings({ weekStart: +e.currentTarget.value as 0 | 1 })}><option value="1">Senin</option><option value="0">Minggu</option></select></label>
	</section>

	<section class="win wide" id="kategori">
		<div class="cap"><h2><Item id="permata-daun" size={32} />Kategori</h2><button class="btn small primary" onclick={() => { sfx('open'); catError = ''; editing = { name: '', color: CATEGORY_COLORS[5], icon: 'star', level: 2 }; }}><Icon name="plus" size={18} />Kategori baru</button></div>
		<p class="muted">Tingkat kepentingan menentukan urutan "Kategori paling mendesak". Ikon menentukan elemen makhluk yang muncul.</p>
		<ul class="cats">
			{#each app.categories as c (c.id)}
				<li>
					<Mon id={monFor({ id: c.id, creature: null, repeat: null }, '', c).id} size={48} />
					<CategoryBadge cat={c} />
					<span class="muted">{LEVEL_LABEL[c.level]}, {used(c.id)} to-do</span>
					<button class="btn small square" aria-label="Ubah {c.name}" onclick={() => { sfx('open'); catError = ''; editing = { ...c }; }}><Icon name="pencil" size={18} /></button>
					<button class="btn small square" aria-label="Hapus {c.name}" onclick={() => (removing = c)}><Icon name="trash" size={18} /></button>
				</li>
			{/each}
		</ul>
	</section>

	<section class="win" id="pengingat">
		<h2><Item id="genta" size={32} />Pengingat</h2>
		{#if push.supported}
			<label class="switch"><span>Notifikasi di perangkat ini</span><input type="checkbox" checked={push.on} disabled={working} onchange={async (e) => { const el = e.currentTarget; await toggleNotify(el.checked); el.checked = push.on; }} /></label>
			{#if push.on}<div><button class="btn small" onclick={testNotify}><Icon name="bell" size={18} />Kirim percobaan</button></div>{/if}
			{#if push.scheduler}<p class="muted">Jam pengingat aktif. Notifikasi muncul walau PokéDo ditutup.</p>
			{:else if push.scheduler === false}<p class="muted">Jam pengingat belum dipasang, jadi pengingat baru muncul saat PokéDo terbuka. Ikuti bagian "Pengingat ke HP" di <strong>integrations/google-sheets/PANDUAN.md</strong>.</p>{/if}
		{:else if pwa.ios && !pwa.installed}<p>Di iPhone, pasang PokéDo ke layar utama dulu, lalu nyalakan notifikasi dari aplikasinya.</p>
		{:else}<p class="muted">Browser ini tidak mendukung notifikasi. Pengingat tetap muncul di dalam aplikasi.</p>{/if}
	</section>

	<section class="win" id="spreadsheet">
		<h2><Item id="peta" size={32} />Google Spreadsheet</h2>
		{#if app.sheets}
			<p>Terhubung. Setiap perubahan terkirim otomatis beberapa detik kemudian.</p>
			<p class="muted">{app.syncState === 'busy' ? 'Sedang mengirim...' : app.syncState === 'waiting' ? 'Menunggu perubahan selesai...' : synced ? `Terakhir dikirim ${synced}.` : 'Belum pernah dikirim.'}</p>
			{#if app.syncState === 'error'}<p class="err">{app.syncError}</p>{/if}
			<button class="btn" onclick={sync} disabled={app.syncState === 'busy'}><Icon name="refresh" size={20} />Kirim sekarang</button>
		{:else}
			<p>Belum terhubung. Ikuti <strong>integrations/google-sheets/PANDUAN.md</strong> di folder proyek, lalu isi SHEETS_WEBHOOK_URL dan SHEETS_WEBHOOK_SECRET.</p>
			<p class="muted">Sementara itu, laporan bisa diunduh sebagai CSV dari halaman Profil.</p>
		{/if}
	</section>

	<section class="win wide" id="aplikasi">
		<h2><Item id="tas" size={32} />Aplikasi di HP</h2>
		{#if pwa.installed}<p>PokéDo sudah terpasang dan sedang dibuka sebagai aplikasi.</p>
		{:else if pwa.canInstall}<p>Pasang PokéDo ke layar utama supaya terbuka penuh tanpa bilah alamat.</p><button class="btn primary" onclick={() => pwa.install()}><Icon name="download" size={20} />Pasang aplikasi</button>
		{:else if pwa.ios}<p>Buka halaman ini di Safari, tekan tombol <strong>Bagikan</strong>, lalu pilih <strong>Tambahkan ke Layar Utama</strong>.</p>
		{:else}<p>Buka menu browser (titik tiga di Chrome), lalu pilih <strong>Tambahkan ke layar utama</strong> atau <strong>Instal aplikasi</strong>.</p>{/if}
		<p class="muted">Tanpa internet, to-do tetap bisa dibuka dan dicentang. Membuat dan mengubah to-do butuh internet.</p>
	</section>

	<section class="win wide" id="akun">
		<h2><Item id="lencana" size={32} />Akun</h2>
		<div class="two">
			<form onsubmit={saveProfile}>
				<fieldset><legend class="label">Karakter</legend>
					<div class="avatars">{#each { length: AVATAR_COUNT } as _, i}<label class={{ on: avatar === i }}><input class="sr" type="radio" name="avatar" value={i} bind:group={avatar} /><Person who={i} head size={76} /><small>{ORANG[i].nama}</small></label>{/each}</div>
				</fieldset>
				<label class="field"><span>Nama</span><input class="input" bind:value={name} required maxlength="24" /></label>
				<p class="muted">Email: {app.user.email}</p>
				<button class="btn primary">Simpan profil</button>
			</form>
			<form onsubmit={savePassword}>
				<input type="hidden" autocomplete="username" value={app.user.email} />
				<label class="field"><span>Kata sandi saat ini</span><input class="input" type="password" autocomplete="current-password" required bind:value={current} /></label>
				<label class="field"><span>Kata sandi baru (minimal 8 huruf)</span><input class="input" type="password" autocomplete="new-password" minlength="8" maxlength="200" required bind:value={next} /></label>
				{#if pwMsg}<p class={pwMsg.ok ? '' : 'err'} role="status">{pwMsg.text}</p>{/if}
				<button class="btn">Ganti kata sandi</button>
				<button type="button" class="btn danger" onclick={() => { closing = true; closePw = closeMsg = ''; }}>Hapus akun</button>
			</form>
		</div>
	</section>
</main>

{#if editing}
	<Modal title={editing.id ? 'Ubah kategori' : 'Kategori baru'} onclose={() => (editing = null)} width={460}>
		<form onsubmit={saveCat}>
			<div class="prev"><Mon id={monFor({ id: editing.icon, creature: null, repeat: null }, '', editing).id} size={96} /><strong>Elemen {elementOf(editing)}</strong><CategoryBadge cat={{ id: '', ...editing, name: editing.name || 'Contoh' }} /></div>
			<label class="field"><span>Nama</span><input class="input" bind:value={editing.name} maxlength="24" /></label>
			<fieldset><legend class="label">Warna</legend><div class="pick">{#each CATEGORY_COLORS as c}<button type="button" class="color" style="background:{c}" aria-label="Warna {c}" aria-pressed={editing.color === c} onclick={() => (editing!.color = c)}></button>{/each}</div></fieldset>
			<fieldset><legend class="label">Ikon</legend><div class="pick">{#each CATEGORY_ICONS as i}<button type="button" class="icon" aria-label="Ikon {i}" aria-pressed={editing.icon === i} onclick={() => (editing!.icon = i)}><Icon name={i} /></button>{/each}</div></fieldset>
			<label class="field"><span>Tingkat kepentingan</span><select class="input" bind:value={editing.level}>{#each [5, 4, 3, 2, 1] as l}<option value={l}>{LEVEL_LABEL[l]}</option>{/each}</select></label>
			{#if catError}<p class="err" role="alert">{catError}</p>{/if}
			<button class="btn primary">Simpan kategori</button>
		</form>
	</Modal>
{/if}

{#if removing}
	<Modal title="Hapus kategori?" onclose={() => (removing = null)} width={440}>
		<div class="gap">
			<p>{used(removing.id) ? `${used(removing.id)} to-do dengan kategori ${removing.name} akan menjadi tanpa kategori.` : `Kategori ${removing.name} tidak dipakai to-do mana pun.`}</p>
			<button class="btn danger" onclick={() => { void app.removeCategory(removing!.id); removing = null; }}>Hapus kategori</button>
			<button class="btn" onclick={() => (removing = null)}>Tidak jadi</button>
		</div>
	</Modal>
{/if}

{#if closing}
	<Modal title="Hapus akun?" onclose={() => (closing = false)} width={440}>
		<form onsubmit={closeAccount}>
			<p>Semua to-do, riwayat, dan kategori akan dihapus permanen dari PokéDo. Data yang sudah ada di spreadsheet tidak ikut terhapus.</p>
			<label class="field"><span>Kata sandi</span><input class="input" type="password" autocomplete="current-password" required bind:value={closePw} /></label>
			{#if closeMsg}<p class="err" role="alert">{closeMsg}</p>{/if}
			<button class="btn danger">Hapus akun selamanya</button>
			<button type="button" class="btn" onclick={() => (closing = false)}>Tidak jadi</button>
		</form>
	</Modal>
{/if}

<style>
	.page { max-width: 1000px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
	.title { grid-column: 1 / -1; justify-self: start; margin: 6px 3px 0; padding: 9px 14px 7px; background: var(--paper); font-size: 1.0625rem; }
	.wide { grid-column: 1 / -1; }
	section { display: grid; gap: 13px; padding: 18px; scroll-margin-top: 90px; }
	h2 { display: flex; align-items: center; gap: 10px; font-size: 0.875rem; }
	small { display: block; font-size: 0.9375rem; font-weight: 400; }
	.switch { font-weight: 600; }
	.themes { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 9px; }
	.themes button { display: grid; justify-items: center; gap: 5px; padding: 8px 3px; font-weight: 600; font-size: 1rem; line-height: 1.1; align-content: start; }
	.themes button[aria-pressed='true'] { background: var(--gold-soft); box-shadow: inset 0 0 0 3px var(--gold); }
	.sw { width: 54px; height: 38px; background: linear-gradient(var(--b) 30%, var(--a) 30%); box-shadow: 0 0 0 3px #2b2d42; position: relative; }
	.sw::after { content: ''; position: absolute; right: 6px; bottom: 6px; width: 12px; height: 12px; background: var(--c); }
	.line { display: grid; grid-template-columns: 1fr auto; align-items: end; gap: 8px; }
	.cap { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
	ul { list-style: none; margin: 0; padding: 0; }
	.cats { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr)); gap: 4px 28px; }
	.cats li { display: grid; grid-template-columns: auto auto 1fr auto auto; align-items: center; gap: 8px; min-height: 50px; border-bottom: 2px dotted var(--shade); }
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: 26px; }
	form, .gap { display: grid; gap: 13px; align-content: start; }
	fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
	.avatars { display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 6px; margin-top: 6px; }
	.avatars label { display: grid; place-items: center; padding: 4px; background: var(--paper-2); cursor: pointer; }
	.avatars .on { background: var(--gold-soft); box-shadow: inset 0 0 0 3px var(--gold); }
	.avatars label:focus-within { outline: 3px solid var(--ink); }
	.prev { display: grid; gap: 5px; place-items: center; padding: 14px; background: var(--paper-2); }
	.pick { display: flex; flex-wrap: wrap; gap: 9px; margin-top: 7px; }
	.color, .icon { width: 40px; height: 40px; display: grid; place-items: center; }
	.icon { background: var(--paper-2); }
	.pick [aria-pressed='true'] { box-shadow: 0 0 0 3px var(--paper), 0 0 0 6px var(--gold); }
	@media (max-width: 760px) { .page { grid-template-columns: minmax(0, 1fr); } .two { grid-template-columns: minmax(0, 1fr); } }
</style>
