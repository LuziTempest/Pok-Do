<script lang="ts">
	import { untrack } from 'svelte';
	import { addDays, DAY_SHORT, dayOfMonth, diffDays, fmtLong, isDate, weekday } from '#lib/dates.ts';
	import { describeRepeat, nextOccurrence } from '#lib/engine.ts';
	import { monFor } from '#lib/makhluk.ts';
	import { sfx } from '#lib/sfx.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import type { Repeat, RepeatKind, Todo, TodoInput } from '#lib/types.ts';
	import ClockPicker from './ClockPicker.svelte';
	import Icon from './Icon.svelte';
	import Modal from './Modal.svelte';
	import Mon from './Mon.svelte';
	import MonGrid from './MonGrid.svelte';

	let { todo, date: startDate, onclose }: { todo?: Todo; date?: string; onclose: () => void } = $props();
	const app = useApp();
	const uid = () => crypto.randomUUID().slice(0, 8);

	const init = untrack(() => {
		const today = app.now.date;
		// Seri yang sudah berjalan dilanjutkan dari jadwal berikutnya supaya riwayatnya utuh.
		const next = todo?.repeat && todo.date < today ? (nextOccurrence(todo, today) ?? todo.date) : todo?.date;
		return { date: next ?? startDate ?? today, running: Boolean(todo?.repeat && next !== todo.date) };
	});

	let title = $state(untrack(() => todo?.title ?? ''));
	let notes = $state(untrack(() => todo?.notes ?? ''));
	let categoryId = $state<string | null>(untrack(() => (todo ? todo.categoryId : (app.settings.defaultCategory ?? app.categories.find((c) => c.name === 'Biasa Saja')?.id ?? null))));
	let subs = $state<{ id: string; title: string }[]>(untrack(() => todo?.subtasks.map((s) => ({ ...s })) ?? []));
	let date = $state(init.date);
	let hasDeadline = $state(untrack(() => Boolean(todo?.deadline)));
	let dueDate = $state(untrack(() => addDays(init.date, todo?.deadline?.offset ?? 0)));
	let dueTime = $state(untrack(() => todo?.deadline?.time ?? '17:00'));
	let repeats = $state(untrack(() => Boolean(todo?.repeat)));
	let kind = $state<RepeatKind>(untrack(() => todo?.repeat?.kind ?? 'daily'));
	let interval = $state(untrack(() => todo?.repeat?.interval ?? 1));
	let unit = $state<Repeat['unit']>(untrack(() => todo?.repeat?.unit ?? 'week'));
	let days = $state<number[]>(untrack(() => [...(todo?.repeat?.days ?? [])]));
	let hasEnd = $state(untrack(() => Boolean(todo?.repeat?.until)));
	let until = $state(untrack(() => todo?.repeat?.until ?? addDays(init.date, 30)));
	let reminders = $state<string[]>(untrack(() => [...(todo?.reminders ?? [])]));

	let creature = $state<string | null>(untrack(() => todo?.creature ?? null));
	let choosing = $state(false);
	const mon = $derived(monFor({ id: todo?.id ?? 'baru', creature, repeat: null }, date, app.cats.get(categoryId ?? '')));

	let clock = $state<{ kind: 'due' | 'remind'; index: number; value: string } | null>(null);
	let error = $state('');
	let saving = $state(false);
	let draft = $state('');

	const KINDS: [RepeatKind, string][] = [['daily', 'Harian'], ['weekly', 'Mingguan'], ['monthly', 'Bulanan'], ['weekdays', 'Hari kerja'], ['weekend', 'Weekend'], ['custom', 'Custom']];
	const WEEK = [1, 2, 3, 4, 5, 6, 0];

	const repeat = $derived<Repeat | null>(
		repeats
			? {
					kind, unit, interval: kind === 'custom' ? Math.max(1, Math.floor(interval || 1)) : 1,
					days: kind === 'custom' && unit === 'week' ? $state.snapshot(days) : [],
					until: hasEnd ? until : null,
					dom: (kind === 'monthly' || (kind === 'custom' && unit === 'month')) && isDate(date) ? (todo?.repeat?.dom != null && date === init.date ? todo.repeat.dom : dayOfMonth(date)) : null
				}
			: null
	);
	const first = $derived(isDate(date) && repeat ? nextOccurrence({ repeat, date } as Todo, date) : null);

	function addSub() {
		const t = draft.trim();
		if (!t) return;
		sfx('tap');
		subs.push({ id: uid(), title: t });
		draft = '';
	}
	function pickClock(v: string) {
		if (!clock) return;
		if (clock.kind === 'due') dueTime = v;
		else {
			if (clock.index < 0) reminders.push(v);
			else reminders[clock.index] = v;
			reminders = [...new Set(reminders)].sort();
		}
		clock = null;
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (saving) return;
		addSub();
		error = '';
		if (!title.trim()) error = 'Judul wajib diisi.';
		else if (!isDate(date)) error = 'Pilih tanggal yang benar.';
		else if (hasDeadline && !repeats && (!isDate(dueDate) || dueDate < date)) error = 'Tanggal deadline tidak boleh sebelum tanggal mulai.';
		else if (repeats && hasEnd && (!isDate(until) || until < date)) error = 'Tanggal akhir pengulangan harus setelah tanggal mulai.';
		else if (repeats && !first) error = 'Tidak ada jadwal yang cocok dengan pengulangan ini.';
		if (error) return sfx('error');
		saving = true;
		const input: TodoInput = {
			title: title.trim(), notes: notes.trim(), categoryId, date,
			subtasks: subs.filter((s) => s.title.trim()).map((s) => ({ id: s.id, title: s.title.trim() })),
			deadline: hasDeadline ? { offset: repeats ? 0 : diffDays(dueDate, date), time: dueTime } : null,
			repeat, reminders: $state.snapshot(reminders), creature
		};
		try {
			await app.saveTodo(input, todo?.id);
			if (todo) {
				sfx('open');
				app.toast('Perubahan tersimpan.');
			}
			onclose();
		} catch (err) {
			sfx('error');
			error = err instanceof Error ? err.message : 'Gagal menyimpan. Coba lagi.';
		} finally {
			saving = false;
		}
	}
</script>

<Modal title={todo ? 'Ubah to-do' : 'To-do baru'} {onclose}>
	<form onsubmit={save}>
		<label class="field">
			<span>Mau mengerjakan apa?</span>
			<!-- svelte-ignore a11y_autofocus -->
			<input class="input" bind:value={title} maxlength="160" autofocus={!todo} placeholder="Contoh: Siapkan presentasi" />
		</label>

		<fieldset>
			<legend class="label">Kategori</legend>
			<div class="chips">
				{#each app.categories as c (c.id)}
					<button type="button" class="chip" style="--c:{c.color};--ct:#fff" aria-pressed={categoryId === c.id} onclick={() => (categoryId = categoryId === c.id ? null : c.id)}><Icon name={c.icon} size={18} />{c.name}</button>
				{/each}
			</div>
		</fieldset>

		<div class="mon">
			<Mon id={mon.id} size={96} act={creature ? 'serang' : 'diam'} />
			<div>
				<strong>{creature ? mon.nama : 'Makhluk otomatis'}</strong>
				<p class="muted">{creature ? mon.konsep : `Muncul dari elemen ${mon.elemen}, sesuai kategorinya.`}</p>
				<div class="chips"><button type="button" class="btn small" onclick={() => { sfx('open'); choosing = true; }}>Pilih sendiri</button>{#if creature}<button type="button" class="btn small" onclick={() => (creature = null)}>Otomatis</button>{/if}</div>
			</div>
		</div>

		<fieldset>
			<legend class="label">Subtugas {#if subs.length}<span class="muted num">({subs.length})</span>{/if}</legend>
			<ul>
				{#each subs as s, i (s.id)}
					<li>
						<input class="input" bind:value={s.title} maxlength="200" aria-label="Subtugas {i + 1}" />
						<button type="button" class="btn small square" aria-label="Naikkan {s.title}" disabled={i === 0} onclick={() => ([subs[i - 1], subs[i]] = [subs[i], subs[i - 1]])}><Icon name="arrow-up" size={18} /></button>
						<button type="button" class="btn small square" aria-label="Hapus {s.title}" onclick={() => subs.splice(i, 1)}><Icon name="close" size={18} /></button>
					</li>
				{/each}
				<li>
					<input class="input" bind:value={draft} maxlength="200" placeholder="Tambah langkah" aria-label="Subtugas baru" onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } }} />
					<button type="button" class="btn small square" aria-label="Tambah subtugas" onclick={addSub}><Icon name="plus" size={20} /></button>
				</li>
			</ul>
		</fieldset>

		<label class="field">
			<span>{repeats ? 'Mulai tanggal' : 'Tanggal'}</span>
			<input class="input" type="date" bind:value={date} oninput={() => { if (isDate(date) && dueDate < date) dueDate = date; }} />
			{#if init.running}<small class="muted">Perubahan berlaku mulai tanggal ini. Riwayat sebelumnya tidak berubah.</small>{/if}
		</label>

		<section>
			<label class="switch"><span><Icon name="flag" /> Pakai deadline</span><input type="checkbox" bind:checked={hasDeadline} onchange={() => sfx('tap')} /></label>
			{#if hasDeadline}
				<div class="pair">
					{#if !repeats}<label class="field"><span>Batas tanggal</span><input class="input" type="date" min={date} bind:value={dueDate} /></label>{/if}
					<div class="field">
						<span>Batas jam{repeats ? ' di setiap harinya' : ''}</span>
						<button type="button" class="btn time" onclick={() => (clock = { kind: 'due', index: 0, value: dueTime })}><Icon name="clock" /><span class="num">{dueTime}</span></button>
					</div>
				</div>
			{:else}
				<p class="muted note">{repeats ? 'Bila tidak selesai di harinya, otomatis menjadi Terlewat.' : 'Tetap muncul di Hari Ini sampai selesai.'}</p>
			{/if}
		</section>

		<section>
			<label class="switch"><span><Icon name="repeat" /> Berulang</span><input type="checkbox" bind:checked={repeats} onchange={() => sfx('tap')} /></label>
			{#if repeats}
				<div class="chips" role="group" aria-label="Jenis pengulangan">
					{#each KINDS as [k, label]}<button type="button" class="chip" aria-pressed={kind === k} onclick={() => { sfx('tap'); kind = k; if (k === 'custom' && !days.length && isDate(date)) days = [weekday(date)]; }}>{label}</button>{/each}
				</div>
				{#if kind === 'custom'}
					<div class="every">
						<span>Tiap</span>
						<input class="input num" type="number" min="1" max={unit === 'month' ? 24 : 99} bind:value={interval} aria-label="Jarak pengulangan" />
						<select class="input" bind:value={unit} aria-label="Satuan pengulangan"><option value="day">hari</option><option value="week">minggu</option><option value="month">bulan</option></select>
					</div>
					{#if unit === 'week'}
						<div class="days" role="group" aria-label="Hari">
							{#each WEEK as d}<button type="button" class="chip" aria-pressed={days.includes(d)} onclick={() => (days = days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}>{DAY_SHORT[d]}</button>{/each}
						</div>
					{/if}
				{/if}
				<label class="switch"><span>Ada tanggal berakhir</span><input type="checkbox" bind:checked={hasEnd} /></label>
				{#if hasEnd}<input class="input" type="date" min={date} bind:value={until} aria-label="Berakhir pada" />{/if}
				<p class="note">{describeRepeat(repeat, isDate(date) ? date : undefined)}{#if first}, mulai {fmtLong(first)}{/if}.</p>
			{/if}
		</section>

		<section>
			<div class="switch as-row">
				<span><Icon name="bell" /> Pengingat</span>
				<button type="button" class="btn small" disabled={reminders.length >= 5} onclick={() => (clock = { kind: 'remind', index: -1, value: app.now.time })}><Icon name="plus" size={18} />Atur jam</button>
			</div>
			{#if reminders.length}
				<div class="chips">
					{#each reminders as r, i (r)}
						<span class="chip rem"><button type="button" aria-label="Ubah pengingat {r}" onclick={() => (clock = { kind: 'remind', index: i, value: r })}><Icon name="alarm-clock" size={20} /><span class="num">{r}</span></button><button type="button" aria-label="Hapus pengingat {r}" onclick={() => reminders.splice(i, 1)}><Icon name="close" size={18} /></button></span>
					{/each}
				</div>
			{:else}<p class="muted note">Belum ada. Bisa sampai 5 jam berbeda dalam sehari.</p>{/if}
		</section>

		<label class="field"><span>Catatan</span><textarea class="input" bind:value={notes} maxlength="2000" placeholder="Opsional"></textarea></label>

		{#if error}<p class="err" role="alert">{error}</p>{/if}
		<div class="foot">
			<button type="button" class="btn" onclick={onclose}>Batal</button>
			<button class="btn primary" disabled={saving}>{saving ? 'Menyimpan...' : todo ? 'Simpan perubahan' : 'Simpan to-do'}</button>
		</div>
	</form>
</Modal>

{#if choosing}
	<Modal title="Pilih makhluk" onclose={() => (choosing = false)} width={760}><MonGrid selected={creature ? [creature] : []} onpick={(id) => { creature = creature === id ? null : id; choosing = false; }} /></Modal>
{/if}

{#if clock}
	<ClockPicker title={clock.kind === 'due' ? 'Jam deadline' : 'Jam pengingat'} value={clock.value} onpick={pickClock} onclose={() => (clock = null)} />
{/if}

<style>
	form { display: grid; gap: 18px; }
	fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
	.chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; }
	ul { list-style: none; margin: 6px 0 0; padding: 0; display: grid; gap: 7px; }
	li { display: flex; align-items: center; gap: 4px; }
	section { padding: 5px 12px 10px; background: var(--paper-2); display: grid; gap: 9px; --paper-2: var(--paper-2x, #f3eedb); }
	:global([data-theme='malam']) section { --paper-2x: #2d3454; }
	section .input, section .chip:not([aria-pressed='true']) { background-color: var(--paper); }
	.mon { display: flex; align-items: center; gap: 12px; padding: 6px 12px; background: var(--paper-2); }
	.mon strong { font-size: 1.1875rem; }
	.switch > span { display: flex; align-items: center; gap: 9px; font-weight: 600; }
	.as-row { cursor: default; }
	.pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
	.time { font-size: 1.25rem; min-height: 46px; }
	.note { font-size: 1rem; }
	.every { display: grid; grid-template-columns: auto 84px 1fr; align-items: center; gap: 8px; }
	.days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
	.days .chip { justify-content: center; padding: 4px 0; }
	.rem { padding: 0 4px; background: var(--paper); }
	.rem button { display: flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 6px; font-size: 1.125rem; font-weight: 600; }
	.foot { display: grid; grid-template-columns: 1fr 2fr; gap: 8px; }
</style>
