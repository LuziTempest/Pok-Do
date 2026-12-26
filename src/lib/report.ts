import { addDays, DAY_SHORT, diffDays, fmtShort, startOfWeek, weekday } from './dates.ts';
import { describeRepeat, STATUS_LABEL } from './engine.ts';
import type { Category, Occurrence, Status } from './types.ts';

export const STATUS_ORDER: Status[] = ['done', 'progress', 'missed', 'todo', 'cancelled'];

export function tally(list: Occurrence[]) {
	const n: Record<Status, number> = { done: 0, progress: 0, missed: 0, todo: 0, cancelled: 0 };
	let onTime = 0;
	for (const o of list) {
		n[o.status]++;
		if (o.status === 'done' && (!o.deadlineAt || !o.completedAt || o.completedAt <= o.deadlineAt)) onTime++;
	}
	const counted = list.length - n.cancelled;
	return { n, total: list.length, rate: counted ? Math.round((n.done / counted) * 100) : null, onTime: n.done ? Math.round((onTime / n.done) * 100) : null };
}

export const doneDay = (o: Occurrence) => o.completedAt?.slice(0, 10) ?? o.end;

/** Jumlah selesai per tanggal */
export function doneByDay(list: Occurrence[]) {
	const map = new Map<string, number>();
	for (const o of list) if (o.status === 'done') map.set(doneDay(o), (map.get(doneDay(o)) ?? 0) + 1);
	return map;
}

export function streaks(byDay: Map<string, number>, today: string) {
	let current = 0;
	for (let d = byDay.has(today) ? today : addDays(today, -1); byDay.has(d); d = addDays(d, -1)) current++;
	let best = 0, run = 0, prev = '';
	for (const d of [...byDay.keys()].sort()) {
		run = prev && diffDays(d, prev) === 1 ? run + 1 : 1;
		best = Math.max(best, run);
		prev = d;
	}
	return { current, best };
}

/** Batang tren: harian sampai 31 hari, mingguan sampai 26 minggu, selebihnya bulanan */
export function trend(list: Occurrence[], from: string, to: string) {
	const span = diffDays(to, from) + 1;
	const unit = span <= 31 ? 'day' : span <= 182 ? 'week' : 'month';
	const keyOf = (d: string) => (unit === 'day' ? d : unit === 'week' ? startOfWeek(d) : d.slice(0, 7) + '-01');
	const bins = new Map<string, { key: string; label: string; done: number; missed: number }>();
	for (let d = from; d <= to; d = addDays(d, 1)) {
		const key = keyOf(d);
		if (!bins.has(key)) bins.set(key, { key, label: unit === 'day' ? (span <= 7 ? `${DAY_SHORT[weekday(d)]} ${+d.slice(8)}` : fmtShort(d)) : unit === 'week' ? `Minggu ${fmtShort(key)}` : `${fmtShort(key).split(' ')[1]} ${key.slice(0, 4)}`, done: 0, missed: 0 });
	}
	for (const o of list) {
		if (o.status === 'done') { const b = bins.get(keyOf(doneDay(o))); if (b) b.done++; }
		if (o.status === 'missed') { const b = bins.get(keyOf(o.end)); if (b) b.missed++; }
	}
	return { unit, bins: [...bins.values()] };
}

export function niceMax(n: number) {
	if (n <= 4) return 4;
	const step = 10 ** Math.floor(Math.log10(n));
	for (const m of [1, 2, 4, 5, 10]) if (n <= m * step && (m * step) % 2 === 0) return m * step;
	return 10 * step;
}

export function toCsv(list: Occurrence[], cats: Map<string, Category>) {
	const head = ['Tanggal', 'To-do', 'Kategori', 'Status', 'Selesai', 'Jumlah subtugas', 'Deadline', 'Selesai pada', 'Subtugas', 'Pengulangan', 'Pengingat', 'Catatan'];
	const rows = list.map((o) => [
		o.date, o.todo.title, cats.get(o.todo.categoryId ?? '')?.name ?? 'Tanpa kategori', STATUS_LABEL[o.status], o.done, o.total,
		o.todo.deadline ? o.deadlineAt!.replace('T', ' ') : '', o.completedAt?.replace('T', ' ') ?? '',
		o.todo.subtasks.map((s) => `${o.doneIds.includes(s.id) ? '[x]' : '[ ]'} ${s.title}`).join('; '), describeRepeat(o.todo.repeat, o.todo.date), o.todo.reminders.join(' '), o.todo.notes
	]);
	const cell = (v: string | number) => {
		let s = String(v);
		if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // cegah terbaca sebagai rumus
		return /[",\n\r;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
	};
	return '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}
