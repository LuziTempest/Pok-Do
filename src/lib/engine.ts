import { addDays, dayOfMonth, daysInMonth, diffDays, monthIndex, startOfWeek, weekday, DAY_SHORT, type Now } from './dates.ts';
import type { Category, Group, OccState, Occurrence, Repeat, SortKey, Status, Todo } from './types.ts';

export const SINGLE = 'single';
/** Tanda selesai untuk tugas tanpa subtugas */
export const SELF = '*';

export const STATUS_LABEL: Record<Status, string> = {
	todo: 'Belum Mulai',
	progress: 'On Progress',
	done: 'Done',
	missed: 'Terlewat',
	cancelled: 'Batal'
};
export const STATUS_ICON: Record<Status, string> = { todo: 'circle', progress: 'play', done: 'check', missed: 'hourglass', cancelled: 'close' };

// ------------------------------------------------------------- pengulangan

export function occursOn(todo: Todo, d: string): boolean {
	const r = todo.repeat;
	if (!r) return d === todo.date;
	if (d < todo.date || (r.until && d > r.until)) return false;
	const wd = weekday(d);
	switch (r.kind) {
		case 'daily':
			return true;
		case 'weekly':
			return wd === weekday(todo.date);
		case 'weekdays':
			return wd >= 1 && wd <= 5;
		case 'weekend':
			return wd === 0 || wd === 6;
		case 'monthly':
			return onMonthDay(todo, r, d);
		case 'custom': {
			const n = Math.max(1, r.interval);
			if (r.unit === 'day') return diffDays(d, todo.date) % n === 0;
			if (r.unit === 'week') {
				const days = r.days.length ? r.days : [weekday(todo.date)];
				return days.includes(wd) && (diffDays(startOfWeek(d), startOfWeek(todo.date)) / 7) % n === 0;
			}
			return (monthIndex(d) - monthIndex(todo.date)) % n === 0 && onMonthDay(todo, r, d);
		}
	}
}

function onMonthDay(todo: Todo, r: Repeat, d: string) {
	const dom = r.dom ?? dayOfMonth(todo.date);
	return dayOfMonth(d) === Math.min(dom, daysInMonth(+d.slice(0, 4), +d.slice(5, 7) - 1));
}

export function nextOccurrence(todo: Todo, from: string): string | null {
	if (!todo.repeat) return todo.date >= from ? todo.date : null;
	let d = from > todo.date ? from : todo.date;
	for (let i = 0; i < 1100; i++, d = addDays(d, 1)) {
		if (todo.repeat.until && d > todo.repeat.until) return null;
		if (occursOn(todo, d)) return d;
	}
	return null;
}

export function describeRepeat(r: Repeat | null, date?: string): string {
	if (!r) return 'Tidak berulang';
	const every = r.interval > 1 ? `Tiap ${r.interval} ` : 'Tiap ';
	const text = {
		daily: 'Setiap hari',
		weekly: date ? `Setiap ${DAY_SHORT[weekday(date)]}` : 'Setiap minggu',
		monthly: date ? `Setiap tanggal ${r.dom ?? dayOfMonth(date)}` : 'Setiap bulan',
		weekdays: 'Senin sampai Jumat',
		weekend: 'Sabtu dan Minggu',
		custom:
			r.unit === 'day'
				? `${every}hari`
				: r.unit === 'month'
					? `${every}bulan`
					: `${every}minggu${r.days.length ? ' (' + [...r.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((x) => DAY_SHORT[x]).join(', ') + ')' : ''}`
	}[r.kind];
	return text;
}

// ------------------------------------------------------------------ status

export function buildOccurrence(todo: Todo, date: string, state: OccState | undefined, now: Now): Occurrence {
	const single = !todo.repeat;
	const ids = todo.subtasks.length ? todo.subtasks.map((s) => s.id) : [SELF];
	const doneIds = ids.filter((id) => state?.done.includes(id));
	const total = ids.length;
	const done = doneIds.length;
	const end = addDays(date, todo.deadline?.offset ?? 0);
	// Tugas berulang tanpa deadline berakhir di penghujung harinya sendiri.
	const deadlineAt = todo.deadline ? `${end}T${todo.deadline.time}` : single ? null : `${date}T23:59`;
	const stamp = `${now.date}T${now.time}`;
	const manual = state?.status ?? null;

	let status: Status;
	if (manual === 'cancelled' || manual === 'missed' || manual === 'done') status = manual;
	else if (done === total) status = 'done';
	else if (deadlineAt && stamp > deadlineAt) status = 'missed';
	else if (done > 0 || manual === 'progress') status = 'progress';
	else status = 'todo';

	const completedAt = status === 'done' ? (state?.completedAt ?? null) : null;
	return {
		key: `${todo.id}:${date}`,
		occ: single ? SINGLE : date,
		todo, date, end, deadlineAt, doneIds, done, total, manual, status, completedAt,
		group: groupOf(status, date, end, completedAt, now.date)
	};
}

function groupOf(status: Status, date: string, end: string, completedAt: string | null, today: string): Group {
	if (status === 'missed') return 'prev';
	if (status === 'done') return (completedAt?.slice(0, 10) ?? end) < today ? 'prev' : date > today && !completedAt ? 'next' : 'today';
	if (status === 'cancelled') return end < today ? 'prev' : date > today ? 'next' : 'today';
	return date > today ? 'next' : 'today';
}

export type StateMap = Record<string, OccState>;
export const stateKey = (todoId: string, occ: string) => `${todoId}|${occ}`;

/** Semua kejadian yang tanggal mulainya berada di antara from dan to. */
export function expand(todos: Todo[], states: StateMap, from: string, to: string, now: Now): Occurrence[] {
	const out: Occurrence[] = [];
	for (const t of todos) {
		if (!t.repeat) {
			if (t.date >= from && t.date <= to) out.push(buildOccurrence(t, t.date, states[stateKey(t.id, SINGLE)], now));
			continue;
		}
		const last = t.repeat.until && t.repeat.until < to ? t.repeat.until : to;
		for (let d = t.date > from ? t.date : from; d <= last; d = addDays(d, 1)) {
			if (occursOn(t, d)) out.push(buildOccurrence(t, d, states[stateKey(t.id, d)], now));
		}
	}
	return out;
}

/** Daftar untuk halaman utama: riwayat, hari ini, dan satu jadwal berikutnya per tugas berulang. */
export function mainList(todos: Todo[], states: StateMap, now: Now, historyDays = 120): Occurrence[] {
	const out: Occurrence[] = [];
	for (const t of todos) {
		if (!t.repeat) {
			out.push(buildOccurrence(t, t.date, states[stateKey(t.id, SINGLE)], now));
			continue;
		}
		out.push(...expand([t], states, addDays(now.date, -historyDays), now.date, now));
		const next = nextOccurrence(t, addDays(now.date, 1));
		if (next) out.push(buildOccurrence(t, next, states[stateKey(t.id, next)], now));
	}
	return out;
}

/** Apakah kejadian ini aktif pada tanggal tertentu (untuk kalender)? */
export const coversDay = (o: Occurrence, d: string) => o.date <= d && d <= o.end;

// ------------------------------------------------------------------ urutan

export const SORT_LABEL: Record<SortKey, string> = {
	priority: 'Kategori paling mendesak',
	deadline: 'Deadline terdekat',
	date: 'Tanggal',
	title: 'Nama A sampai Z',
	progress: 'Progres tertinggi',
	newest: 'Terbaru dibuat'
};

export function sortOccurrences(list: Occurrence[], key: SortKey, cats: Map<string, Category>, dir: 1 | -1 = 1): Occurrence[] {
	const level = (o: Occurrence) => (o.todo.categoryId ? (cats.get(o.todo.categoryId)?.level ?? 0) : 0);
	const settled = (o: Occurrence) => (o.status === 'done' || o.status === 'cancelled' ? 1 : 0);
	const byDate = (a: Occurrence, b: Occurrence) => dir * a.date.localeCompare(b.date);
	const far = (o: Occurrence) => o.deadlineAt ?? '9999';
	const cmp: Record<SortKey, (a: Occurrence, b: Occurrence) => number> = {
		priority: (a, b) => level(b) - level(a) || far(a).localeCompare(far(b)),
		deadline: (a, b) => far(a).localeCompare(far(b)),
		date: byDate,
		title: (a, b) => a.todo.title.localeCompare(b.todo.title, 'id'),
		progress: (a, b) => b.done / b.total - a.done / a.total,
		newest: (a, b) => b.todo.createdAt.localeCompare(a.todo.createdAt)
	};
	// Yang sudah selesai turun ke bawah, kecuali di riwayat.
	return [...list].sort((a, b) => (dir === 1 ? settled(a) - settled(b) : 0) || cmp[key](a, b) || byDate(a, b) || a.todo.title.localeCompare(b.todo.title));
}
