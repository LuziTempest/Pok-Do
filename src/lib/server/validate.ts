import { error } from '@sveltejs/kit';
import { isDate, isTime } from '../dates.ts';
import { AVATAR_COUNT, CATEGORY_COLORS, CATEGORY_ICONS, THEMES } from '../defaults.ts';
import { BY_ID, TEAM_MAX } from '../makhluk.ts';
import { SORT_LABEL } from '../engine.ts';
import type { Category, Manual, Repeat, RepeatKind, Settings, TodoInput } from '../types.ts';

const bad = (message: string): never => error(400, message);
const int = (v: unknown, min: number, max: number, label: string) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : bad(`${label} tidak valid.`));

export function text(v: unknown, max: number, label: string, required = false): string {
	if (typeof v !== 'string') return required ? bad(`${label} wajib diisi.`) : '';
	const s = v.trim();
	if (required && !s) bad(`${label} wajib diisi.`);
	if (s.length > max) bad(`${label} maksimal ${max} huruf.`);
	return s;
}

export async function body(request: Request): Promise<Record<string, any>> {
	try {
		const data = await request.json();
		if (data && typeof data === 'object' && !Array.isArray(data)) return data;
	} catch {
		/* jatuh ke bawah */
	}
	return bad('Data yang dikirim tidak terbaca.');
}

const KINDS: RepeatKind[] = ['daily', 'weekly', 'monthly', 'weekdays', 'weekend', 'custom'];

function parseRepeat(r: any, date: string): Repeat | null {
	if (!r) return null;
	if (!KINDS.includes(r.kind)) bad('Jenis pengulangan tidak dikenal.');
	const unit = ['day', 'week', 'month'].includes(r.unit) ? r.unit : 'week';
	const until = r.until ? (isDate(r.until) ? r.until : bad('Tanggal akhir pengulangan tidak valid.')) : null;
	if (until && until < date) bad('Tanggal akhir pengulangan harus setelah tanggal mulai.');
	const days: number[] = Array.isArray(r.days) ? [...new Set(r.days as number[])].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [];
	return {
		kind: r.kind, unit, until, days,
		interval: r.kind === 'custom' ? int(r.interval, 1, unit === 'month' ? 24 : 99, 'Jarak pengulangan') : 1,
		dom: r.dom == null ? null : int(r.dom, 1, 31, 'Tanggal bulanan')
	};
}

export function parseTodo(b: any): TodoInput {
	const date = isDate(b.date) ? b.date : bad('Tanggal tidak valid.');
	const repeat = parseRepeat(b.repeat, date);
	let deadline: TodoInput['deadline'] = null;
	if (b.deadline) {
		if (!isTime(b.deadline.time)) bad('Jam deadline tidak valid.');
		deadline = { time: b.deadline.time, offset: repeat ? 0 : int(b.deadline.offset, 0, 3650, 'Tanggal deadline') };
	}
	const subs: any[] = Array.isArray(b.subtasks) ? b.subtasks : [];
	if (subs.length > 50) bad('Maksimal 50 subtugas.');
	const seen = new Set<string>();
	const subtasks = subs.map((s) => {
		const id = typeof s?.id === 'string' && /^[\w-]{1,40}$/.test(s.id) && !seen.has(s.id) ? s.id : crypto.randomUUID();
		seen.add(id);
		return { id, title: text(s?.title, 200, 'Nama subtugas', true) };
	});
	const reminders: string[] = Array.isArray(b.reminders) ? [...new Set(b.reminders as string[])].filter(isTime).sort().slice(0, 5) : [];
	return {
		title: text(b.title, 160, 'Judul', true),
		notes: text(b.notes, 2000, 'Catatan'),
		categoryId: typeof b.categoryId === 'string' ? b.categoryId : null,
		subtasks, date, deadline, repeat, reminders,
		creature: typeof b.creature === 'string' && BY_ID.has(b.creature) ? b.creature : null
	};
}

const MANUAL: Manual[] = ['done', 'progress', 'missed', 'cancelled'];

export function parseState(b: any) {
	const occ = b.occ === 'single' || isDate(b.occ) ? (b.occ as string) : bad('Kejadian tidak valid.');
	const done: string[] = Array.isArray(b.done) ? [...new Set(b.done as string[])].filter((x) => typeof x === 'string' && x.length <= 40).slice(0, 60) : [];
	return {
		occ, done,
		status: b.status == null ? null : MANUAL.includes(b.status) ? (b.status as Manual) : bad('Status tidak dikenal.'),
		completedAt: typeof b.completedAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(b.completedAt) ? b.completedAt : null
	};
}

export function parseCategory(b: any): Omit<Category, 'id'> {
	return {
		name: text(b.name, 24, 'Nama kategori', true),
		color: CATEGORY_COLORS.includes(b.color) ? b.color : bad('Warna tidak tersedia.'),
		icon: CATEGORY_ICONS.includes(b.icon) ? b.icon : bad('Ikon tidak tersedia.'),
		level: int(b.level, 1, 5, 'Tingkat kepentingan')
	};
}

export function parseSettings(b: any): Partial<Settings> {
	const out: Partial<Settings> = {};
	if (THEMES.some((t) => t.key === b.theme)) out.theme = b.theme;
	for (const k of ['sound', 'motion', 'notify', 'village', 'tools', 'calendarMon'] as const) if (typeof b[k] === 'boolean') out[k] = b[k];
	if (Array.isArray(b.team)) out.team = [...new Set(b.team as string[])].filter((id) => BY_ID.has(id)).slice(0, TEAM_MAX);
	if (Array.isArray(b.hidden)) out.hidden = (['prev', 'today', 'next'] as const).filter((g) => b.hidden.includes(g));
	if (b.weekStart === 0 || b.weekStart === 1) out.weekStart = b.weekStart;
	if (typeof b.sort === 'string' && Object.hasOwn(SORT_LABEL, b.sort)) out.sort = b.sort as Settings['sort'];
	if (['random', 'waves', 'spiral', 'blinds'].includes(b.transition)) out.transition = b.transition;
	if (b.defaultCategory === null || typeof b.defaultCategory === 'string') out.defaultCategory = b.defaultCategory;
	if (isZone(b.tz)) out.tz = b.tz;
	return out;
}

export function isZone(tz: unknown): tz is string {
	if (typeof tz !== 'string' || !tz || tz.length > 60) return false;
	try {
		new Intl.DateTimeFormat('id', { timeZone: tz });
		return true;
	} catch {
		return false;
	}
}

export const avatarOf = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) < AVATAR_COUNT ? Number(v) : 0);
