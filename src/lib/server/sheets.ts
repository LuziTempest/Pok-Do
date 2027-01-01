import { SHEETS_WEBHOOK_SECRET, SHEETS_WEBHOOK_URL } from '$app/env/private';
import { sql } from './db.ts';
import { upcoming } from './push.ts';
import { loadAll } from './data.ts';
import { localNow } from '../dates.ts';
import { describeRepeat, mainList, stateKey, STATUS_LABEL } from '../engine.ts';
import type { SessionUser } from '../types.ts';

export const sheetsEnabled = () => Boolean(SHEETS_WEBHOOK_URL && SHEETS_WEBHOOK_SECRET);

/** Teks yang diawali = + - @ bisa terbaca sebagai rumus, jadi diberi tanda petik. */
const safe = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

export async function buildRows(user: SessionUser) {
	const { todos, states, categories } = await loadAll(user.id);
	const now = localNow(user.settings.tz);
	const cats = new Map(categories.map((c) => [c.id, c.name]));
	const map = Object.fromEntries(states.map((s) => [stateKey(s.todoId, s.occ), s]));
	return mainList(todos, map, now)
		.sort((a, b) => b.date.localeCompare(a.date))
		.map((o) => [
			o.date, safe(o.todo.title), safe(cats.get(o.todo.categoryId ?? '') ?? 'Tanpa kategori'), STATUS_LABEL[o.status], `${o.done}/${o.total}`,
			o.todo.deadline ? o.deadlineAt!.replace('T', ' ') : '',
			o.completedAt?.replace('T', ' ') ?? '',
			safe(o.todo.subtasks.map((s) => `${o.doneIds.includes(s.id) ? '[x]' : '[ ]'} ${s.title}`).join('\n')),
			describeRepeat(o.todo.repeat, o.todo.date), o.todo.reminders.join(', '), safe(o.todo.notes), o.key
		]);
}

export async function pushToSheets(user: SessionUser): Promise<{ rows: number; syncedAt: string }> {
	if (!sheetsEnabled()) throw new Error('Spreadsheet belum dihubungkan.');
	const rows = await buildRows(user);
	const at = new Date();
	const res = await fetch(SHEETS_WEBHOOK_URL!, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ secret: SHEETS_WEBHOOK_SECRET, version: at.getTime(), user: { id: user.id, name: safe(user.name), email: user.email }, rows, jadwal: await upcoming() }),
		signal: AbortSignal.timeout(25_000)
	});
	const out = await res.text();
	let parsed: { ok?: boolean; error?: string };
	try {
		parsed = JSON.parse(out);
	} catch {
		throw new Error('Balasan spreadsheet tidak dikenali. Pastikan Web App dibuka untuk "Anyone" dan URL berakhiran /exec.');
	}
	if (!parsed.ok) throw new Error(parsed.error ?? 'Spreadsheet menolak data.');
	await sql('UPDATE users SET synced_at = $2 WHERE id = $1', [user.id, at.toISOString()]);
	return { rows: rows.length, syncedAt: at.toISOString() };
}
