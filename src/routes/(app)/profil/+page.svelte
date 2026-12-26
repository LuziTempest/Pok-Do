<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import Creature from '#lib/components/Creature.svelte';
	import CategoryBadge from '#lib/components/CategoryBadge.svelte';
	import Sprite from '#lib/components/Sprite.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { addDays, DAY_NAMES, DAY_SHORT, fmtLong, fmtShort, localNow, startOfWeek, weekday } from '#lib/dates.ts';
	import { GROW_AT } from '#lib/creatures.ts';
	import { STATUS_ICON, STATUS_LABEL } from '#lib/engine.ts';
	import { doneByDay, doneDay, niceMax, STATUS_ORDER, streaks, tally, toCsv, trend } from '#lib/report.ts';
	import { sfx } from '#lib/sfx.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import type { Status } from '#lib/types.ts';

	const app = useApp();
	const RANGES = [[7, '7 hari'], [30, '30 hari'], [90, '90 hari'], [0, 'Semua']] as const;
	const HEAT = 30;

	let range = $state<number>(30);
	let only = $state<Status | ''>('');
	let rows = $state(15);
	let tip = $state<{ x: number; y: number; title: string; lines: string[] } | null>(null);

	const today = $derived(app.now.date);
	const from = $derived(range ? addDays(today, -range + 1) : app.history.reduce((a, o) => (o.date < a ? o.date : a), addDays(today, -6)));
	/** Tugas dihitung ke periode saat ia berakhir atau selesai, atau bila masih berjalan sekarang. */
	const list = $derived(app.history.filter((o) => (o.status === 'done' ? doneDay(o) : o.status === 'todo' || o.status === 'progress' ? today : o.end) >= from));
	const sum = $derived(tally(list));
	const coming = $derived(app.list.filter((o) => o.group === 'next').length);
	const days = $derived(doneByDay(app.history));
	const streak = $derived(streaks(days, today));
	const chart = $derived(trend(list, from, today));
	const top = $derived(niceMax(Math.max(0, ...chart.bins.map((b) => b.done + b.missed))));
	const every = $derived(Math.ceil(chart.bins.length / 8));

	const byCat = $derived.by(() => {
		const map = new Map<string, { id: string; done: number; total: number }>();
		for (const o of list) {
			if (o.status === 'cancelled') continue;
			const id = app.cats.has(o.todo.categoryId ?? '') ? o.todo.categoryId! : '';
			const r = map.get(id) ?? { id, done: 0, total: 0 };
			r.total++;
			if (o.status === 'done') r.done++;
			map.set(id, r);
		}
		return [...map.values()].sort((a, b) => b.total - a.total);
	});
	const catMax = $derived(Math.max(1, ...byCat.map((c) => c.total)));

	const byWeekday = $derived.by(() => {
		const n = Array(7).fill(0) as number[];
		for (const o of list) if (o.status === 'done') n[weekday(doneDay(o))]++;
		return [1, 2, 3, 4, 5, 6, 0].map((d) => ({ d, n: n[d] }));
	});
	const wdMax = $derived(Math.max(1, ...byWeekday.map((x) => x.n)));
	const bestDay = $derived(byWeekday.reduce((a, b) => (b.n > a.n ? b : a)));

	const heat = $derived.by(() => {
		const start = addDays(startOfWeek(today), -(HEAT - 1) * 7);
		return Array.from({ length: HEAT }, (_, w) => Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)));
	});
	const shade = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 5 ? 3 : 4);

	const all = $derived(tally(app.history));
	const badges = $derived([
		{ icon: 'leaf', color: '#1c7a4a', name: 'Langkah Pertama', how: 'Selesaikan 1 tugas', have: all.n.done, need: 1 },
		{ icon: 'zap', color: '#8a5a00', name: 'Sepuluh Besar', how: 'Selesaikan 10 tugas', have: all.n.done, need: 10 },
		{ icon: 'trophy', color: '#c2500a', name: 'Setengah Abad', how: 'Selesaikan 50 tugas', have: all.n.done, need: 50 },
		{ icon: 'crown', color: '#7a3fb0', name: 'Legenda', how: 'Selesaikan 200 tugas', have: all.n.done, need: 200 },
		{ icon: 'fire', color: '#b3261e', name: 'Tiga Hari Panas', how: 'Runtun 3 hari', have: streak.best, need: 3 },
		{ icon: 'sun', color: '#a8327a', name: 'Seminggu Penuh', how: 'Runtun 7 hari', have: streak.best, need: 7 },
		{ icon: 'shield', color: '#1f5fae', name: 'Tak Tergoyahkan', how: 'Runtun 30 hari', have: streak.best, need: 30 },
		{ icon: 'label', color: '#0f7276', name: 'Serba Bisa', how: 'Selesai di 5 kategori', have: new Set(app.history.filter((o) => o.status === 'done').map((o) => o.todo.categoryId)).size, need: 5 }
	]);

	const report = $derived([...list].filter((o) => !only || o.status === only).sort((a, b) => b.date.localeCompare(a.date)));

	function show(e: PointerEvent | FocusEvent, title: string, lines: string[]) {
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		tip = { x: Math.min(innerWidth - 100, Math.max(100, r.left + r.width / 2)), y: r.top, title, lines };
	}
	const hide = () => (tip = null);

	function download() {
		sfx('check');
		const url = URL.createObjectURL(new Blob([toCsv(report, app.cats)], { type: 'text/csv;charset=utf-8' }));
		const a = Object.assign(document.createElement('a'), { href: url, download: `laporan-pokedo-${today}.csv` });
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}
	const pct = (n: number, t: number) => (t ? (n / t) * 100 : 0);
</script>

<svelte:head><title>Profil | PokéDo</title></svelte:head>
<svelte:window onscroll={hide} />

<main class="page">
	<section class="win trainer">
		<div class="pic"><Sprite sheet="avatars" frame={app.user.avatar} size={128} label="Karakter {app.user.name}" /></div>
		<div class="bio">
			<p class="muted">Kartu petualang</p>
			<h1>{app.user.name}</h1>
			<dl>
				<div><dt>Level</dt><dd class="num">{app.level}</dd></div>
				<div><dt>Total XP</dt><dd class="num">{app.xp}</dd></div>
				<div><dt>Mulai</dt><dd>{fmtShort(localNow(undefined, new Date(app.user.createdAt)).date)} {app.user.createdAt.slice(0, 4)}</dd></div>
				<div><dt>Runtun terbaik</dt><dd class="num">{streak.best} hari</dd></div>
			</dl>
			<div class="xp" role="img" aria-label="{app.levelProgress.have} dari {app.levelProgress.need} XP menuju level berikutnya"><i style="width:{pct(app.levelProgress.have, app.levelProgress.need)}%"></i></div>
			<small class="muted num">{app.levelProgress.need - app.levelProgress.have} XP lagi ke level {app.level + 1}</small>
		</div>
		<a class="btn small edit" href="/pengaturan#akun"><Icon name="pencil" size={18} />Ubah profil</a>
	</section>

	<div class="ranges" role="group" aria-label="Periode laporan">
		<h2>Laporan</h2>
		{#each RANGES as [n, label]}<button class="chip" aria-pressed={range === n} onclick={() => { sfx('tap'); range = n; rows = 15; }}>{label}</button>{/each}
	</div>

	<section class="tiles">
		<div class="win"><span>Selesai</span><strong class="num">{sum.n.done}</strong><small class="muted">dari {sum.total - sum.n.cancelled} tugas</small></div>
		<div class="win"><span>Tingkat selesai</span><strong class="num">{sum.rate === null ? '-' : `${sum.rate}%`}</strong><small class="muted">tugas batal tidak dihitung</small></div>
		<div class="win"><span>Tepat waktu</span><strong class="num">{sum.onTime === null ? '-' : `${sum.onTime}%`}</strong><small class="muted">dari yang selesai</small></div>
		<div class="win"><span>Tertunda</span><strong class="num">{sum.n.todo + sum.n.progress}</strong><small class="muted">belum mulai dan berjalan</small></div>
		<div class="win"><span>Terlewat</span><strong class="num">{sum.n.missed}</strong><small class="muted">melewati deadline</small></div>
		<div class="win"><span>Runtun</span><strong class="num">{streak.current} hari</strong><small class="muted">{coming} tugas akan datang</small></div>
	</section>

	<div class="charts">
		<section class="win wide">
			<h3>Status tugas</h3>
			{#if sum.total}
				<div class="stack">
					{#each STATUS_ORDER.filter((s) => sum.n[s]) as s}
						<button style="flex-grow:{sum.n[s]};background:var(--st-{s})" aria-label="{STATUS_LABEL[s]}: {sum.n[s]}" onpointerenter={(e) => show(e, STATUS_LABEL[s], [`${sum.n[s]} tugas`, `${Math.round(pct(sum.n[s], sum.total))}% dari semua`])} onpointerleave={hide} onfocus={(e) => show(e, STATUS_LABEL[s], [`${sum.n[s]} tugas`, `${Math.round(pct(sum.n[s], sum.total))}% dari semua`])} onblur={hide}></button>
					{/each}
				</div>
				<ul class="legend big">
					{#each STATUS_ORDER as s}<li><i style="background:var(--st-{s})"><Icon name={STATUS_ICON[s]} size={16} /></i>{STATUS_LABEL[s]}<b class="num">{sum.n[s]}</b></li>{/each}
				</ul>
			{:else}<p class="muted">Belum ada tugas di periode ini.</p>{/if}
		</section>

		<section class="win wide">
			<div class="cap"><h3>Selesai dan terlewat per {{ day: 'hari', week: 'minggu', month: 'bulan' }[chart.unit]}</h3>
				<ul class="legend"><li><i style="background:var(--st-done)"></i>Selesai</li><li><i style="background:var(--st-missed)"></i>Terlewat</li></ul></div>
			<div class="plot">
				<div class="axis num" aria-hidden="true"><span>{top}</span><span>{top / 2}</span><span>0</span></div>
				<div class="cols" role="list">
					{#each chart.bins as b, i (b.key)}
						<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
						<div class="slot" role="listitem" tabindex="0" aria-label="{b.label}: {b.done} selesai, {b.missed} terlewat" onpointerenter={(e) => show(e, b.label, [`${b.done} selesai`, `${b.missed} terlewat`])} onpointerleave={hide} onfocus={(e) => show(e, b.label, [`${b.done} selesai`, `${b.missed} terlewat`])} onblur={hide}>
							<div class="col">
								{#if b.missed}<i class="m" style="height:{pct(b.missed, top)}%"></i>{/if}
								{#if b.done}<i class={['d', { tip: !b.missed }]} style="height:{pct(b.done, top)}%"></i>{/if}
							</div>
							{#if i % every === 0}<span>{b.label.replace('Minggu ', '')}</span>{/if}
						</div>
					{/each}
				</div>
			</div>
		</section>

		<section class="win">
			<div class="cap"><h3>Per kategori</h3><ul class="legend"><li><i style="background:var(--st-done)"></i>Selesai</li><li><i class="rest"></i>Belum</li></ul></div>
			{#if byCat.length}
				<ul class="hbars">
					{#each byCat as c (c.id)}
						{const cat = $derived(app.cats.get(c.id))}
						<li onpointerenter={(e) => show(e, cat?.name ?? 'Tanpa kategori', [`${c.done} selesai dari ${c.total}`, `${Math.round(pct(c.done, c.total))}%`])} onpointerleave={hide}>
							<span class="lab"><Icon name={cat?.icon ?? 'label'} size={18} />{cat?.name ?? 'Tanpa kategori'}</span>
							<span class="track"><span class="fill" style="width:{pct(c.total, catMax)}%">{#if c.done}<i class="d" style="flex-grow:{c.done}"></i>{/if}{#if c.total - c.done}<i class="rest" style="flex-grow:{c.total - c.done}"></i>{/if}</span></span>
							<b class="num">{c.done}/{c.total}</b>
						</li>
					{/each}
				</ul>
			{:else}<p class="muted">Belum ada data.</p>{/if}
		</section>

		<section class="win">
			<h3>Hari paling produktif</h3>
			<p class="muted lead">{bestDay.n ? `${DAY_NAMES[bestDay.d]}, dengan ${bestDay.n} tugas selesai` : 'Belum ada tugas yang selesai'}</p>
			<ul class="hbars days">
				{#each byWeekday as x}
					<li><span class="lab">{DAY_NAMES[x.d]}</span><span class="track"><span class="fill" style="width:{pct(x.n, wdMax)}%">{#if x.n}<i class="d" style="flex-grow:1"></i>{/if}</span></span><b class="num">{x.n}</b></li>
				{/each}
			</ul>
		</section>

		<section class="win wide">
			<div class="cap"><h3>Jejak {HEAT} minggu terakhir</h3><ul class="legend"><li>Sedikit</li>{#each [0, 1, 2, 3, 4] as s}<li><i class="cell s{s}"></i></li>{/each}<li>Banyak</li></ul></div>
			<div class="heat">
				<div class="hd" aria-hidden="true">{#each [1, 2, 3, 4, 5, 6, 0] as d, i}<span>{i % 2 ? '' : DAY_SHORT[d]}</span>{/each}</div>
				{#each heat as w}
					<div class="hw">{#each w as d}{#if d <= today}{const n = $derived(days.get(d) ?? 0)}<span class="cell s{shade(n)}" role="img" aria-label="{fmtLong(d)}: {n} selesai" onpointerenter={(e) => show(e, fmtLong(d), [`${n} tugas selesai`])} onpointerleave={hide}></span>{:else}<span></span>{/if}{/each}</div>
				{/each}
			</div>
		</section>

		<section class="win wide" id="makhluk">
			<div class="cap"><h3>Buku makhluk</h3><span class="muted num">{app.dex.filter((d) => d.count).length} dari {app.dex.length} tertangkap</span></div>
			<ul class="dex">
				{#each app.dex as d (d.creature.row)}
					{const c = $derived(d.creature)}
					<li class={{ got: d.count }}>
						<div class="stage"><Creature row={c.row} grown={d.grown} size={96} play={d.count > 0} shadow={!d.count} /></div>
						<strong>{d.count ? (d.grown ? c.grown : c.name) : '???'}</strong>
						<small class="muted">{d.count ? c.about : 'Selesaikan satu tugas dari kategorinya untuk menangkapnya.'}</small>
						{#if d.count}<div class="xp" role="img" aria-label="{Math.min(d.count, GROW_AT)} dari {GROW_AT} tugas"><i style="width:{Math.min(100, pct(d.count, GROW_AT))}%"></i></div><small class="num">{d.grown ? `${d.count} tugas selesai` : `${d.count}/${GROW_AT} menuju ${c.grown}`}</small>{/if}
					</li>
				{/each}
			</ul>
		</section>

		<section class="win wide">
			<h3>Lencana</h3>
			<ul class="badges">
				{#each badges as b}
					{const got = $derived(b.have >= b.need)}
					<li class={{ got }}><span class="medal" style="--c:{b.color}"><Icon name={got ? b.icon : 'lock'} size={32} /></span><strong>{b.name}</strong><small class="muted num">{got ? 'Didapat' : `${b.how} (${Math.min(b.have, b.need)}/${b.need})`}</small></li>
				{/each}
			</ul>
		</section>

		<section class="win wide">
			<div class="cap">
				<h3>Rincian laporan</h3>
				<div class="acts">
					<label><span class="sr">Saring status</span><select class="input" bind:value={only}><option value="">Semua status</option>{#each STATUS_ORDER as s}<option value={s}>{STATUS_LABEL[s]}</option>{/each}</select></label>
					<button class="btn small" onclick={download} disabled={!report.length}><Icon name="download" size={18} />Unduh CSV</button>
				</div>
			</div>
			{#if report.length}
				<div class="scroll">
					<table>
						<thead><tr><th>Tanggal</th><th>To-do</th><th>Kategori</th><th>Progres</th><th>Status</th><th>Selesai pada</th></tr></thead>
						<tbody>
							{#each report.slice(0, rows) as o (o.key)}
								<tr><td class="num nw">{fmtShort(o.date)} {o.date.slice(0, 4)}</td><td class="t">{o.todo.title}</td><td><CategoryBadge cat={app.cats.get(o.todo.categoryId ?? '')} /></td><td class="num">{o.done}/{o.total}</td><td><StatusBadge status={o.status} /></td><td class="num nw">{o.completedAt ? `${fmtShort(o.completedAt.slice(0, 10))} ${o.completedAt.slice(11)}` : '-'}</td></tr>
							{/each}
						</tbody>
					</table>
				</div>
				{#if report.length > rows}<button class="btn small" onclick={() => (rows += 30)}>Tampilkan {Math.min(30, report.length - rows)} baris lagi</button>{/if}
			{:else}<p class="muted">Tidak ada tugas yang cocok.</p>{/if}
		</section>
	</div>
</main>

{#if tip}<div class="tooltip" role="status" style="left:{tip.x}px;top:{tip.y}px"><b>{tip.title}</b>{#each tip.lines as l}<span class="num">{l}</span>{/each}</div>{/if}

<style>
	h3 { font-size: 0.8125rem; }
	ul { list-style: none; margin: 0; padding: 0; }
	.trainer { display: grid; grid-template-columns: auto 1fr; gap: 20px; align-items: center; padding: 18px 20px; }
	.pic { background: linear-gradient(var(--frame-soft) 72%, var(--bg-2) 72%); box-shadow: 0 0 0 3px #2b2d42; }
	.bio { min-width: 0; }
	h1 { font-size: clamp(1rem, 4vw, 1.5rem); overflow-wrap: anywhere; }
	dl { display: flex; flex-wrap: wrap; gap: 4px 26px; margin: 8px 0; }
	dt { color: var(--ink-soft); font-size: 1rem; }
	dd { margin: 0; font-weight: 700; font-size: 1.1875rem; }
	.xp { height: 13px; padding: 3px; background: #2b2d42; max-width: 460px; }
	.xp i { display: block; height: 100%; background: #22b8c2; }
	.edit { position: absolute; right: 14px; top: 14px; }
	.ranges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 24px 3px 14px; }
	.ranges h2 { font-size: 1rem; margin-right: 10px; background: var(--paper); padding: 8px 12px 6px; }
	.ranges .chip { background-color: var(--paper); }
	.ranges .chip[aria-pressed='true'] { background-color: var(--frame); }
	.tiles { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; }
	.tiles .win { display: grid; align-content: start; padding: 13px 14px; }
	.tiles span { font-weight: 600; }
	.tiles strong { font-size: 1.875rem; font-weight: 700; line-height: 1.2; }
	.tiles small { font-size: 0.9375rem; line-height: 1.15; }
	.charts { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; }
	.charts .win { display: grid; gap: 14px; align-content: start; padding: 18px; min-width: 0; }
	.wide { grid-column: 1 / -1; }
	.cap { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 18px; }
	.legend { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 14px; }
	.legend li { display: flex; align-items: center; gap: 7px; }
	.legend i { width: 14px; height: 14px; }
	.big i { width: 24px; height: 24px; display: grid; place-items: center; color: var(--st-ink); }
	.big b { margin-left: 2px; }
	.stack { display: flex; gap: 2px; height: 34px; }
	.stack button { flex: 1 1 0; min-width: 6px; }
	.stack button:hover { filter: brightness(1.12); }

	.plot { display: grid; grid-template-columns: auto 1fr; gap: 8px; }
	.axis { display: flex; flex-direction: column; justify-content: space-between; align-items: flex-end; height: 190px; margin: -10px 0; color: var(--ink-soft); line-height: 20px; }
	.cols { display: flex; min-width: 0; background: linear-gradient(var(--shade), var(--shade)) 0 0 / 100% 1px no-repeat, linear-gradient(var(--shade), var(--shade)) 0 85px / 100% 1px no-repeat, linear-gradient(var(--line), var(--line)) 0 169px / 100% 1px no-repeat; }
	.slot { flex: 1 1 0; min-width: 0; position: relative; padding-bottom: 28px; }
	.slot:hover { background: rgb(128 128 128 / 0.13); }
	.slot > span { position: absolute; top: 175px; left: 50%; translate: -50% 0; white-space: nowrap; font-size: 0.9375rem; color: var(--ink-soft); }
	.slot:first-child > span { left: 0; translate: 0 0; }
	.col { height: 170px; display: flex; flex-direction: column; justify-content: flex-end; gap: 2px; align-items: center; }
	.col i { width: min(24px, 72%); }
	.d { background: var(--st-done); } .m { background: var(--st-missed); }
	.rest { background: var(--paper-3); }

	.hbars { display: grid; gap: 9px; }
	.hbars li { display: grid; grid-template-columns: minmax(96px, 34%) 1fr 46px; align-items: center; gap: 10px; }
	.lab { display: flex; align-items: center; gap: 7px; overflow-wrap: anywhere; line-height: 1.1; }
	.track { height: 18px; }
	.fill { display: flex; gap: 2px; height: 100%; }
	.fill i { flex: 1 1 0; }
	.hbars b { text-align: right; font-weight: 600; }
	.days li { grid-template-columns: 66px 1fr 30px; }
	.lead { margin-top: -8px; }

	.heat { display: flex; gap: 4px; overflow-x: auto; padding-bottom: 4px; }
	.hw, .hd { display: grid; grid-template-rows: repeat(7, 1fr); gap: 4px; flex: 1 1 0; min-width: 14px; max-width: 34px; }
	.hw span { aspect-ratio: 1; }
	.hd { flex: none; min-width: 34px; max-width: none; font-size: 0.9375rem; color: var(--ink-soft); }
	.hd span { display: flex; align-items: center; line-height: 1; height: 0; min-height: 100%; }
	.cell { background: var(--paper-2); box-shadow: inset 0 0 0 1px var(--shade); }
	.s1 { background: #b7e0c3; } .s2 { background: #72c08e; } .s3 { background: #2f9a5c; } .s4 { background: #125c34; }
	.s1, .s2, .s3, .s4 { box-shadow: none; }
	:global([data-theme='malam']) .s1 { background: #23533c; } :global([data-theme='malam']) .s2 { background: #2e7d54; } :global([data-theme='malam']) .s3 { background: #48b277; } :global([data-theme='malam']) .s4 { background: #a3e8bd; }

	.dex { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
	#makhluk { scroll-margin-top: 90px; }
	.dex li { display: grid; align-content: start; gap: 5px; padding: 8px; background: var(--paper-2); line-height: 1.2; }
	.stage { display: grid; place-items: end center; height: 112px; padding-bottom: 8px; background: var(--paper-3); }
	.got .stage { background: linear-gradient(var(--frame-soft) 68%, var(--bg-2) 68%); }
	.dex .xp { height: 10px; padding: 2px; }
	.badges { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 14px 8px; }
	.badges li { display: grid; justify-items: center; text-align: center; gap: 3px; line-height: 1.15; }
	.medal { display: grid; place-items: center; width: 68px; height: 68px; margin-bottom: 5px; background: var(--paper-3); color: var(--ink-soft); clip-path: polygon(25% 0, 75% 0, 75% 8%, 92% 8%, 92% 25%, 100% 25%, 100% 75%, 92% 75%, 92% 92%, 75% 92%, 75% 100%, 25% 100%, 25% 92%, 8% 92%, 8% 75%, 0 75%, 0 25%, 8% 25%, 8% 8%, 25% 8%); }
	.got .medal { background: var(--c); color: #fff; box-shadow: inset 0 -8px 0 rgb(0 0 0 / 0.22), inset 0 6px 0 rgb(255 255 255 / 0.25); }

	.acts { display: flex; align-items: center; gap: 8px; }
	.scroll { overflow-x: auto; }
	table { width: 100%; border-collapse: collapse; text-align: left; }
	th { padding: 7px 10px; background: var(--paper-2); font-weight: 700; white-space: nowrap; }
	td { padding: 8px 10px; border-bottom: 2px dotted var(--shade); }
	.t { min-width: 170px; overflow-wrap: anywhere; font-weight: 600; }
	.nw { white-space: nowrap; }
	.tooltip { position: fixed; z-index: 60; translate: -50% calc(-100% - 8px); display: grid; padding: 7px 12px; background: #2b2d42; color: #fff; pointer-events: none; box-shadow: 0 0 0 2px #fffdf4; white-space: nowrap; }
	@media (max-width: 1020px) { .tiles { grid-template-columns: repeat(3, 1fr); } }
	@media (max-width: 760px) {
		.dex { grid-template-columns: repeat(2, minmax(0, 1fr)); }
		.charts { grid-template-columns: minmax(0, 1fr); }
		.tiles { grid-template-columns: 1fr 1fr; gap: 8px; }
		.trainer { gap: 14px; padding: 14px; padding-bottom: 62px; }
		.trainer .pic { zoom: 0.72; }
		.edit { top: auto; bottom: 12px; right: 12px; }
		.charts .win { padding: 15px 13px; }
		.acts { flex-wrap: wrap; }
	}
</style>
