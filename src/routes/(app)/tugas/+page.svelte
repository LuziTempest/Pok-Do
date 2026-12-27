<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import Item from '#lib/components/Item.svelte';
	import Mon from '#lib/components/Mon.svelte';
	import Person from '#lib/components/Person.svelte';
	import TodoCard from '#lib/components/TodoCard.svelte';
	import Village from '#lib/components/Village.svelte';
	import TypeText from '#lib/components/TypeText.svelte';
	import { SORT_LABEL, sortOccurrences, STATUS_LABEL } from '#lib/engine.ts';
	import { sfx } from '#lib/sfx.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import type { Group, SortKey, Status } from '#lib/types.ts';

	const app = useApp();
	const PAGE = 20;

	let query = $state('');
	let cat = $state('');
	let status = $state<Status | ''>('');
	let tab = $state<Group>('today');
	let past = $state<'all' | 'missed' | 'done' | 'cancelled'>('all');
	let limit = $state({ prev: PAGE, today: 60, next: PAGE });

	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return app.list.filter(
			(o) =>
				(!cat || (o.todo.categoryId ?? 'none') === cat) && (!status || o.status === status) &&
				(!q || o.todo.title.toLowerCase().includes(q) || o.todo.notes.toLowerCase().includes(q) || o.todo.subtasks.some((s) => s.title.toLowerCase().includes(q)))
		);
	});
	const today = $derived(sortOccurrences(filtered.filter((o) => o.group === 'today'), app.settings.sort, app.cats));
	// Akan datang selalu dikelompokkan dari yang terdekat, kecuali diurutkan lain.
	const next = $derived(sortOccurrences(filtered.filter((o) => o.group === 'next'), app.settings.sort === 'priority' ? 'date' : app.settings.sort, app.cats));
	const prevAll = $derived(sortOccurrences(filtered.filter((o) => o.group === 'prev'), app.settings.sort === 'priority' || app.settings.sort === 'deadline' ? 'date' : app.settings.sort, app.cats, -1));
	const prev = $derived(past === 'all' ? prevAll : prevAll.filter((o) => o.status === past));
	const count = (s: Status) => prevAll.filter((o) => o.status === s).length;

	const allToday = $derived(app.list.filter((o) => o.group === 'today' && o.status !== 'cancelled'));
	const left = $derived(allToday.filter((o) => o.status !== 'done').length);
	const line = $derived(
		!app.todos.length
			? `Halo ${app.user.name}! Belum ada to-do. Tulis di kolom cepat atau tekan kristal di kanan bawah untuk membuat yang pertama.`
			: left
				? `Ada ${left} tugas menunggu hari ini. Ayo mulai dari yang paling mendesak!`
				: allToday.length
					? 'Semua tugas hari ini selesai. Kerja bagus!'
					: 'Hari ini kosong. Waktunya istirahat, atau siapkan tugas berikutnya.'
	);
	const finished = $derived(allToday.length - left);

	// Tambah cepat: cukup judul, sisanya memakai pilihan bawaan.
	let quick = $state('');
	let adding = $state(false);
	async function addQuick(e: SubmitEvent) {
		e.preventDefault();
		const title = quick.trim();
		if (!title || adding) return;
		adding = true;
		try {
			const base = app.settings.defaultCategory ?? app.categories.find((c) => c.name === 'Biasa Saja')?.id ?? null;
			await app.saveTodo({ title: title.slice(0, 160), notes: '', categoryId: cat && cat !== 'none' ? cat : base, subtasks: [], date: app.now.date, deadline: null, repeat: null, reminders: [], creature: null });
			quick = '';
		} catch (err) {
			app.fail(err);
		} finally {
			adding = false;
		}
	}

	const cols = $derived([
		{ key: 'prev' as const, name: 'Sebelumnya', items: prev, n: prevAll.length },
		{ key: 'today' as const, name: 'Hari Ini', items: today, n: today.length },
		{ key: 'next' as const, name: 'Akan Datang', items: next, n: next.length }
	]);
	const empty: Record<Group, string> = { prev: 'Belum ada riwayat di sini.', today: 'Tidak ada tugas untuk hari ini.', next: 'Belum ada tugas yang dijadwalkan.' };
	const hidden = (g: Group) => app.settings.hidden.includes(g);
	function toggleList(g: Group) {
		sfx(hidden(g) ? 'open' : 'close');
		void app.saveSettings({ hidden: hidden(g) ? app.settings.hidden.filter((x) => x !== g) : [...app.settings.hidden, g] });
	}
	function toggleTools() {
		sfx(app.settings.tools ? 'close' : 'open');
		void app.saveSettings({ tools: !app.settings.tools });
	}
	// Daftar yang disembunyikan menyempit supaya yang lain lebih lega.
	const widths = $derived(cols.every((c) => hidden(c.key)) ? 'repeat(3, minmax(0, 1fr))' : cols.map((c) => (hidden(c.key) ? '236px' : c.key === 'today' ? 'minmax(0, 1.35fr)' : 'minmax(0, 1fr)')).join(' '));
	const clear = () => { query = ''; cat = ''; status = ''; };
	const filtering = $derived(Boolean(query.trim() || cat || status));
</script>

<svelte:head><title>Tugas | PokéDo</title></svelte:head>

{#if app.settings.village}<div class="scene"><Village /></div>{/if}
<main class={['page', { joined: app.settings.village }]}>
	<h1 class="sr">Tugas</h1>
	<section class="win hero">
		<div class="say">
			<span class="face"><Person who="guntur" head size={76} /></span>
			<div class="talk">
				<b>Ki Guntur</b>
				<p><TypeText text={line} speed={18} /></p>
				{#if allToday.length}<div class="day"><span class="track" role="img" aria-label="{finished} dari {allToday.length} tugas hari ini selesai"><i style="width:{(finished / allToday.length) * 100}%"></i></span><span class="num">{finished}/{allToday.length} hari ini</span></div>{/if}
			</div>
		</div>
	</section>

	<div class="bar">
		<button class="btn small" aria-expanded={app.settings.tools} aria-controls="tools" onclick={toggleTools}><Icon name={app.settings.tools ? 'eye-off' : 'search'} size={18} />{app.settings.tools ? 'Sembunyikan pencarian' : 'Tampilkan pencarian'}</button>
		{#if filtering}<button class="btn small gold" onclick={clear}><Icon name="close" size={18} />Hapus saringan</button>{/if}
	</div>
	{#if app.settings.tools}
	<section class="tools" id="tools" aria-label="Cari, saring, dan urutkan">
		<label class="search"><Icon name="search" size={20} /><span class="sr">Cari to-do</span><input class="input" type="search" placeholder="Cari to-do" bind:value={query} /></label>
		<label><span class="sr">Kategori</span>
			<select class="input" bind:value={cat}><option value="">Semua kategori</option>{#each app.categories as c}<option value={c.id}>{c.name}</option>{/each}<option value="none">Tanpa kategori</option></select>
		</label>
		<label><span class="sr">Status</span>
			<select class="input" bind:value={status}><option value="">Semua status</option>{#each Object.entries(STATUS_LABEL) as [k, v]}<option value={k}>{v}</option>{/each}</select>
		</label>
		<label><span class="sr">Urutkan</span>
			<select class="input" value={app.settings.sort} onchange={(e) => app.saveSettings({ sort: e.currentTarget.value as SortKey })}>{#each Object.entries(SORT_LABEL) as [k, v]}<option value={k}>Urut: {v}</option>{/each}</select>
		</label>
	</section>
	{/if}

	<div class="tabs" role="tablist" aria-label="Kelompok to-do">
		{#each cols as c}
			<button role="tab" id="tab-{c.key}" aria-selected={tab === c.key} aria-controls="col-{c.key}" onclick={() => { sfx('tap'); tab = c.key; }}>{c.name}<span class="num">{c.n}</span></button>
		{/each}
	</div>

	<div class="cols" style="--widths:{widths}">
		{#each cols as c (c.key)}
			<section class={[`col ${c.key}`, { on: tab === c.key }]} id="col-{c.key}" aria-labelledby="head-{c.key}">
				<div class="head">
					<h2 id="head-{c.key}">{c.name}</h2>
					<span class="num">{c.n}</span>
					<button aria-expanded={!hidden(c.key)} aria-controls="list-{c.key}" aria-label="{hidden(c.key) ? 'Tampilkan' : 'Sembunyikan'} {c.name}" title={hidden(c.key) ? 'Tampilkan daftar' : 'Sembunyikan daftar'} onclick={() => toggleList(c.key)}><Icon name={hidden(c.key) ? 'eye-off' : 'eye'} /></button>
				</div>
				{#if !hidden(c.key)}
				<div class="items" id="list-{c.key}">
				{#if c.key === 'today'}
					<form class="quick" onsubmit={addQuick}>
						<input class="input" bind:value={quick} maxlength="160" placeholder="Tambah cepat untuk hari ini" aria-label="Tambah cepat untuk hari ini" />
						<button class="btn square gold" aria-label="Tambah" disabled={adding || !quick.trim()}><Icon name="plus" /></button>
					</form>
				{/if}
				{#if c.key === 'prev' && prevAll.length}
					<div class="past" role="group" aria-label="Saring riwayat">
						{#each [['all', 'Semua', prevAll.length], ['done', 'Selesai', count('done')], ['missed', 'Terlewat', count('missed')], ['cancelled', 'Batal', count('cancelled')]] as const as [k, label, n]}
							<button class="chip" aria-pressed={past === k} onclick={() => { sfx('tap'); past = k; }}>{label} <span class="num">{n}</span></button>
						{/each}
					</div>
				{/if}
				{#each c.items.slice(0, limit[c.key]) as o (o.key)}
					<TodoCard {o} />
				{:else}
					<div class="win none">{#if filtering}<Item id="kompas" size={64} />{:else}<Mon id={{ prev: '03-lampuhu', today: '39-kelincawan', next: '43-nagatuk' }[c.key]} />{/if}<p class="muted">{filtering ? 'Tidak ada yang cocok dengan saringan.' : empty[c.key]}</p></div>
				{/each}
				{#if c.items.length > limit[c.key]}
					<button class="btn" onclick={() => (limit[c.key] += PAGE * 2)}>Tampilkan {c.items.length - limit[c.key]} lagi</button>
				{/if}
				</div>
				{/if}
			</section>
		{/each}
	</div>
</main>

<style>
	.hero { padding: 6px; }
	.scene { margin-top: 6px; box-shadow: 0 3px 0 var(--edge, #2b2d42); }
	.joined { padding-top: 0; }
	.joined .hero { margin-top: -14px; }
	.say { display: flex; align-items: center; gap: 14px; padding: 9px 14px; }
	.hero p { font-size: 1.1875rem; min-height: 1.4em; }
	.face { flex: none; background: var(--frame-soft); box-shadow: 0 0 0 3px #2b2d42; }
	.talk { flex: 1; min-width: 0; }
	.talk b { font-weight: 400; color: var(--frame); }
	.day { display: flex; align-items: center; gap: 12px; margin-top: 5px; }
	.track { flex: 1; max-width: 420px; height: 14px; padding: 3px; background: #2b2d42; }
	.track i { display: block; height: 100%; background: linear-gradient(#8ff0b0 40%, var(--st-done) 40%); transition: width 0.4s steps(10); }
	.quick { display: flex; align-items: center; gap: 6px; }
	.quick .input { background-color: var(--paper); }
	.tools { display: grid; grid-template-columns: 1.4fr 1fr 1fr 1.4fr; gap: 10px; margin: 10px 3px 16px; align-items: center; }
	.tools .input { background-color: var(--paper); }
	.search { position: relative; display: block; }
	.search :global(svg) { position: absolute; left: 12px; top: 14px; z-index: 1; color: var(--ink-soft); }
	.search .input { padding-left: 40px; }
	.bar { display: flex; flex-wrap: wrap; gap: 6px; margin: 16px 0 12px; }
	.tabs { display: none; }
	.cols { display: grid; grid-template-columns: var(--widths); gap: 18px; align-items: start; }
	.col, .items { display: grid; gap: 14px; min-width: 0; }
	.head { display: flex; align-items: center; gap: 8px; margin: 0 3px; padding: 0 0 0 14px; background: #2b2d42; color: #fff; font-family: var(--display); font-size: 0.8125rem; }
	.head h2 { flex: 1; font-size: inherit; padding-top: 2px; }
	.head button { display: grid; place-items: center; width: 44px; height: 44px; }
	.head button:hover { background: rgb(255 255 255 / 0.18); }
	.col.today .head { background: var(--frame); color: var(--on-frame); font-size: 0.9375rem; box-shadow: 0 0 0 3px #2b2d42; }
	.past { display: flex; flex-wrap: wrap; gap: 4px; margin-top: -4px; }
	.past .chip { min-height: 34px; padding: 2px 9px; background-color: var(--paper); font-size: 1rem; }
	.past .chip[aria-pressed='true'] { background-color: var(--frame); }
	.none { display: flex; align-items: center; gap: 14px; }
	@media (max-width: 1020px) {
		.tools { grid-template-columns: 1fr 1fr; }
		.tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; margin: 0 3px 14px; box-shadow: 0 0 0 3px #2b2d42; }
		.tabs button { min-height: 50px; padding: 5px; background: var(--paper-2); font-weight: 600; font-size: 1.0625rem; line-height: 1.1; }
		.tabs span { display: block; font-size: 0.9375rem; opacity: 0.85; }
		.tabs [aria-selected='true'] { background: var(--frame); color: var(--on-frame); }
		.cols { display: block; }
		.col { display: none; }
		.col.on { display: grid; }
	}
	@media (max-width: 480px) { .say { padding: 9px 8px; gap: 10px; } .hero p { font-size: 1.0625rem; } .tools { gap: 6px; } }
</style>
