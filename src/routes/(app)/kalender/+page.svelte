<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Icon from '#lib/components/Icon.svelte';
	import Item from '#lib/components/Item.svelte';
	import Mon from '#lib/components/Mon.svelte';
	import TodoCard from '#lib/components/TodoCard.svelte';
	import { addDays, DAY_NAMES, DAY_SHORT, dayOfMonth, fmtLong, isDate, MONTHS, MONTHS_SHORT, startOfWeek, ymd } from '#lib/dates.ts';
	import { coversDay, expand, sortOccurrences } from '#lib/engine.ts';
	import { ELEMEN, monOfDay } from '#lib/makhluk.ts';
	import { sfx } from '#lib/sfx.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import type { Occurrence } from '#lib/types.ts';

	const app = useApp();
	const AHEAD = 30;

	// Tanggal terpilih disimpan di alamat supaya tombol kembali dan "Buat to-do" ikut mengerti.
	const picked = $derived.by(() => {
		const d = page.url.searchParams.get('hari');
		return isDate(d) ? d : null;
	});
	let view = $state.raw((() => { const d = isDate(page.url.searchParams.get('hari')) ? page.url.searchParams.get('hari')! : app.now.date; return { y: +d.slice(0, 4), m: +d.slice(5, 7) - 1 }; })());
	let choosing = $state(false);

	const from = $derived(startOfWeek(ymd(view.y, view.m, 1), app.settings.weekStart));
	const weeks = $derived.by(() => {
		const out: string[][] = [];
		let d = from;
		do {
			out.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
			d = addDays(d, 7);
		} while (+d.slice(5, 7) - 1 === view.m && +d.slice(0, 4) === view.y);
		return out;
	});
	const heads = $derived(Array.from({ length: 7 }, (_, i) => (i + app.settings.weekStart) % 7));

	/** Peta tanggal ke to-do, termasuk tugas yang rentangnya beberapa hari. */
	const byDay = $derived.by(() => {
		const map = new Map<string, Occurrence[]>();
		const last = addDays(from, weeks.length * 7 - 1);
		const lead = Math.max(0, ...app.todos.map((t) => t.deadline?.offset ?? 0));
		for (const o of expand(app.todos, app.states, addDays(from, -lead), last, app.now)) {
			for (let d = o.date < from ? from : o.date; d <= o.end && d <= last; d = addDays(d, 1)) {
				if (!map.has(d)) map.set(d, []);
				map.get(d)!.push(o);
			}
		}
		for (const [d, list] of map) map.set(d, sortOccurrences(list, 'priority', app.cats));
		return map;
	});
	const dayList = $derived.by(() => {
		if (!picked) return [];
		const lead = Math.max(0, ...app.todos.map((t) => t.deadline?.offset ?? 0));
		return sortOccurrences(expand(app.todos, app.states, addDays(picked, -lead), picked, app.now).filter((o) => coversDay(o, picked)), app.settings.sort, app.cats);
	});
	/** Tanpa pilihan tanggal: hari ini dan mendatang saja, yang lampau tidak ditampilkan. */
	const agenda = $derived.by(() => {
		const groups: { day: string; items: Occurrence[] }[] = [];
		const active = app.list.filter((o) => o.group === 'today');
		if (active.length) groups.push({ day: app.now.date, items: sortOccurrences(active, app.settings.sort, app.cats) });
		const map = new Map<string, Occurrence[]>();
		for (const o of expand(app.todos, app.states, addDays(app.now.date, 1), addDays(app.now.date, AHEAD), app.now)) map.set(o.date, [...(map.get(o.date) ?? []), o]);
		for (const day of [...map.keys()].sort()) groups.push({ day, items: sortOccurrences(map.get(day)!, app.settings.sort, app.cats) });
		return groups;
	});
	let shown = $state(6);
	const guard = $derived(monOfDay(picked ?? app.now.date));
	let over = $state('');

	function move(n: number) {
		sfx('tap');
		const t = view.y * 12 + view.m + n;
		view = { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
	}
	function pick(d: string | null) {
		sfx('tap');
		void goto(d ? `/kalender?hari=${d}` : '/kalender', { reset: false, replace: true });
	}
	const isNow = $derived(view.y === +app.now.date.slice(0, 4) && view.m === +app.now.date.slice(5, 7) - 1);
	const label = (d: string) => {
		const n = byDay.get(d)?.length ?? 0;
		return `${fmtLong(d)}${d === app.now.date ? ', hari ini' : ''}, ${n ? `${n} to-do` : 'kosong'}`;
	};
</script>

<svelte:head><title>Kalender | PokéDo</title></svelte:head>

<main class="page">
	<section class="win cal">
		<div class="bar">
			<button class="btn small square" aria-label="Bulan sebelumnya" onclick={() => move(-1)}><Icon name="chevron-left" /></button>
			<h1><button aria-expanded={choosing} onclick={() => { sfx('tap'); choosing = !choosing; }}>{MONTHS[view.m]} {view.y}<Icon name={choosing ? 'chevron-up' : 'chevron-down'} /></button></h1>
			<button class="btn small square" aria-label="Bulan berikutnya" onclick={() => move(1)}><Icon name="chevron-right" /></button>
			<button class="btn small show" aria-pressed={app.settings.calendarMon} onclick={() => { sfx('tap'); void app.saveSettings({ calendarMon: !app.settings.calendarMon }); }}><Icon name={app.settings.calendarMon ? 'eye' : 'eye-off'} size={18} /><span>Makhluk</span></button>
			{#if !isNow || picked}<button class="btn small gold now" onclick={() => { view = { y: +app.now.date.slice(0, 4), m: +app.now.date.slice(5, 7) - 1 }; pick(null); }}>Bulan ini</button>{/if}
		</div>
		{#if choosing}
			<div class="months">
				<div class="year"><button class="btn small square" aria-label="Tahun sebelumnya" onclick={() => (view = { ...view, y: view.y - 1 })}><Icon name="chevron-left" /></button><strong class="num">{view.y}</strong><button class="btn small square" aria-label="Tahun berikutnya" onclick={() => (view = { ...view, y: view.y + 1 })}><Icon name="chevron-right" /></button></div>
				<div class="grid12">{#each MONTHS_SHORT as m, i}<button class="chip" aria-pressed={view.m === i} aria-label={MONTHS[i]} onclick={() => { sfx('tap'); view = { ...view, m: i }; choosing = false; }}>{m}</button>{/each}</div>
			</div>
		{/if}

		<div class="week head" aria-hidden="true">{#each heads as h}<span class={{ sun: h === 0 }}>{DAY_SHORT[h]}</span>{/each}</div>
		{#key `${view.y}-${view.m}`}
			<div class="days">
				{#each weeks as w}
					<div class="week">
						{#each w as d}
							{const items = $derived(byDay.get(d) ?? [])}
							{const day = $derived(monOfDay(d))}
							{const open = $derived(items.filter((o) => o.status !== 'done' && o.status !== 'cancelled'))}
							<button class={['day', { out: +d.slice(5, 7) - 1 !== view.m, past: d < app.now.date, today: d === app.now.date, has: items.length }]} aria-pressed={picked === d} aria-label={label(d)} title={DAY_NAMES[new Date(d + 'T00:00Z').getUTCDay()]} onpointerenter={() => (over = d)} onpointerleave={() => (over = '')} onclick={() => pick(picked === d ? null : d)}>
								<span class="n num">{dayOfMonth(d)}</span>
								{#if app.settings.calendarMon}<span class="guard"><Mon id={day.mon.id} rare={day.rare} size={96} act={over === d || picked === d ? 'serang' : 'diam'} /></span>{/if}
								{#if items.length}
									<span class={['orb', { clear: !open.length }]}>{#if open.length}<i class="gem"></i><b class="num">{open.length}</b>{:else}<Item id="lencana" size={24} />{/if}</span>
									<span class="lines">{#each (app.settings.calendarMon ? items.slice(0, 1) : items.slice(0, 2)) as o}<i class={{ struck: o.status === 'done' || o.status === 'cancelled' }} style="--c:{app.cats.get(o.todo.categoryId ?? '')?.color ?? '#5a5e78'}">{o.todo.title}</i>{/each}</span>
								{/if}
							</button>
						{/each}
					</div>
				{/each}
			</div>
		{/key}
	</section>

	{#if app.settings.calendarMon}
		<section class="win keeper">
			{#key guard.mon.id}<Mon id={guard.mon.id} rare={guard.rare} size={96} act="serang" />{/key}
			<div>
				<p class="muted">Penjaga tanggal {dayOfMonth(picked ?? app.now.date)} {MONTHS[+(picked ?? app.now.date).slice(5, 7) - 1]}</p>
				<p class="name"><strong>{guard.mon.nama}</strong>{#if guard.rare}<span class="tag rare">Langka</span>{/if}<span class="tag" style="--c:{ELEMEN[guard.mon.elemen].color}">{guard.mon.elemen}</span></p>
				<p>{guard.mon.konsep}</p>
			</div>
			<button class="btn small" onclick={() => app.toggleTeam(guard.mon.id)}>{app.settings.team.includes(guard.mon.id) ? 'Lepas dari desa' : 'Ajak ke desa'}</button>
		</section>
	{/if}

	<section class="list" aria-live="polite">
		{#if picked}
			<div class="top"><h2>{fmtLong(picked)}</h2><button class="btn small" onclick={() => pick(null)}>Lihat semua yang mendatang</button></div>
			{#key picked}
				<div class="cards">
					{#each dayList as o (o.key)}<TodoCard {o} />{:else}
						<div class="win none"><Mon id="39-kelincawan" /><p class="muted">Tidak ada to-do di tanggal ini.</p></div>
					{/each}
				</div>
			{/key}
			{#if picked >= app.now.date}<button class="btn primary" onclick={() => (app.editing = { date: picked })}><Icon name="plus" />Tambah to-do di tanggal ini</button>{/if}
		{:else}
			<div class="top"><h2>Hari ini dan mendatang</h2><span class="muted note">{AHEAD} hari ke depan</span></div>
			{#each agenda.slice(0, shown) as g (g.day)}
				<h3>{g.day === app.now.date ? 'Hari ini' : fmtLong(g.day)}</h3>
				<div class="cards">{#each g.items as o (o.key)}<TodoCard {o} />{/each}</div>
			{:else}
				<div class="win none"><Mon id="39-kelincawan" /><p class="muted">Belum ada to-do untuk hari ini dan {AHEAD} hari ke depan.</p></div>
			{/each}
			{#if agenda.length > shown}<button class="btn" onclick={() => (shown += 10)}>Tampilkan hari berikutnya</button>{/if}
		{/if}
	</section>
</main>

<style>
	.page { max-width: 1080px; }
	.cal { padding: 16px 18px 18px; }
	.bar { display: flex; align-items: center; gap: 8px; }
	h1 { font-size: clamp(0.8125rem, 3vw, 1.125rem); }
	h1 button { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 4px 8px; }
	.show { margin-left: auto; }
	.months { margin: 10px 0; padding: 12px; background: var(--paper-2); display: grid; gap: 10px; }
	.months .chip { background-color: var(--paper); justify-content: center; }
	.months .chip[aria-pressed='true'] { background-color: var(--frame); }
	.year { display: flex; justify-content: center; align-items: center; gap: 16px; font-size: 1.25rem; }
	.grid12 { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; }
	.week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
	.head { margin: 12px 0 6px; text-align: center; font-weight: 700; }
	.sun { color: var(--danger); }
	.days { display: grid; gap: 4px; animation: rise 0.18s steps(4); }
	.day { position: relative; min-height: 118px; padding: 5px 7px; display: flex; flex-direction: column; align-items: stretch; gap: 4px; text-align: left; background: var(--paper-2); overflow: hidden; }
	.day.past { background: transparent; box-shadow: inset 0 0 0 2px var(--paper-2); }
	.day.past .n { color: var(--ink-soft); }
	.day.out { opacity: 0.45; }
	.n, .orb, .lines { position: relative; z-index: 1; }
	.guard { position: absolute; left: 50%; bottom: 4px; margin-left: -48px; }
	.past .guard { filter: saturate(0.7); opacity: 0.78; }
	.has .guard { bottom: 14px; }
	.day:hover { background: var(--gold-soft); }
	.n { font-size: 1.125rem; font-weight: 600; }
	.today { box-shadow: inset 0 0 0 3px var(--frame); }
	.today .n { align-self: flex-start; margin: -5px 0 0 -7px; padding: 2px 8px; background: var(--frame); color: var(--on-frame); }
	.day[aria-pressed='true'] { background: var(--gold-soft); box-shadow: inset 0 0 0 4px var(--gold); }
	.orb { position: absolute; right: 4px; top: 4px; display: flex; align-items: center; }
	.gem { width: 26px; height: 26px; margin-right: -7px; background: url(/nm/kristal/biasa.webp) 0 0 / 312px 26px; image-rendering: pixelated; animation: spin 0.9s steps(8) infinite; }
	@keyframes spin { to { background-position-x: -208px; } }
	.orb b { min-width: 18px; padding: 0 4px; background: #2b2d42; color: #fff; font-size: 0.9375rem; line-height: 18px; text-align: center; }
	.keeper { margin-top: 18px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; padding: 12px 18px; }
	.keeper > div { flex: 1; min-width: 180px; }
	.keeper strong { font-size: 1.375rem; }
	.name { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
	.tag { padding: 1px 8px 2px; background: var(--c); color: #fff; }
	.rare { --c: #f0a020; color: #2b2d42; }
	.show[aria-pressed='false'] { opacity: 0.75; }
	.lines { display: grid; gap: 2px; margin-top: auto; }
	.lines i { font-style: normal; font-size: 0.875rem; line-height: 1.25; padding: 0 5px; background: var(--c); color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.struck { text-decoration: line-through; opacity: 0.65; }
	.list { margin-top: 24px; display: grid; gap: 12px; }
	.top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin: 0 3px; padding: 9px 14px; background: #2b2d42; color: #fff; }
	.top h2 { font-size: 0.875rem; }
	.top .note { color: #cfd3ea; }
	.top .btn { color: var(--t); }
	h3 { font: 700 1.1875rem var(--body); margin: 8px 3px 0; padding: 4px 12px; justify-self: start; background: var(--paper); }
	.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 400px), 1fr)); gap: 14px; align-items: start; }
	.none { display: flex; align-items: center; gap: 14px; }
	@media (max-width: 640px) {
		.cal { padding: 12px 11px 14px; }
		.week, .days { gap: 3px; }
		.day { min-height: 74px; padding: 3px 4px; }
		.guard, .has .guard { bottom: 0; scale: 0.6; transform-origin: 50% 100%; }
		.show span { display: none; }
		.now { padding: 5px 8px; }
		.today .n { margin: -3px 0 0 -4px; padding: 1px 6px; }
		.lines { display: none; }
		.orb { right: 1px; top: 2px; }
		.gem { display: none; }
		.orb b { background: var(--frame); color: var(--on-frame); }
		.today .n + .guard + .orb b { background: #2b2d42; color: #fff; }
		.grid12 { grid-template-columns: repeat(4, 1fr); }
	}
</style>
