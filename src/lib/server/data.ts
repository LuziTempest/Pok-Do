import { randomUUID } from 'node:crypto';
import { error } from '@sveltejs/kit';
import { sql } from './db.ts';
import { addDays, dayOfMonth, localNow } from '../dates.ts';
import { SINGLE } from '../engine.ts';
import type { Category, OccState, SessionUser, Todo, TodoInput } from '../types.ts';

const toTodo = (r: any): Todo => ({
	id: r.id, title: r.title, notes: r.notes, categoryId: r.category_id, subtasks: r.subtasks, date: r.date,
	deadline: r.deadline, repeat: r.repeat, reminders: r.reminders, creature: r.creature ?? null, createdAt: new Date(r.created_at).toISOString()
});

export async function loadAll(userId: string) {
	const [todos, states, categories] = await Promise.all([
		sql('SELECT * FROM todos WHERE user_id = $1 ORDER BY created_at', [userId]),
		sql('SELECT s.* FROM todo_states s JOIN todos t ON t.id = s.todo_id WHERE t.user_id = $1', [userId]),
		sql<Category>('SELECT id, name, color, icon, level FROM categories WHERE user_id = $1 ORDER BY position, name', [userId])
	]);
	return {
		todos: todos.map(toTodo),
		states: states.map((r): OccState => ({ todoId: r.todo_id, occ: r.occ, done: r.done, status: r.status, completedAt: r.completed_at })),
		categories
	};
}

async function checkCategory(userId: string, id: string | null) {
	if (!id) return null;
	const rows = await sql('SELECT 1 FROM categories WHERE id = $1 AND user_id = $2', [id, userId]);
	return rows.length ? id : null;
}

async function insertTodo(userId: string, t: TodoInput): Promise<Todo> {
	const [row] = await sql(
		`INSERT INTO todos (id, user_id, category_id, title, notes, subtasks, date, deadline, repeat, reminders, creature)
		 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
		[randomUUID(), userId, await checkCategory(userId, t.categoryId), t.title, t.notes, JSON.stringify(t.subtasks), t.date,
			t.deadline && JSON.stringify(t.deadline), t.repeat && JSON.stringify(t.repeat), JSON.stringify(t.reminders), t.creature]
	);
	return toTodo(row);
}

export async function createTodo(userId: string, t: TodoInput) {
	const [{ n }] = await sql<{ n: number }>('SELECT count(*)::int AS n FROM todos WHERE user_id = $1', [userId]);
	if (n >= 3000) error(400, 'Jumlah to-do sudah mencapai batas 3000. Hapus beberapa yang lama dulu.');
	return insertTodo(userId, t);
}

/**
 * Mengubah to-do. Untuk tugas berulang yang sudah berjalan, seri lama ditutup
 * kemarin dan seri baru dimulai, supaya riwayat yang lalu tidak ikut berubah.
 */
export async function updateTodo(user: SessionUser, id: string, t: TodoInput) {
	const [row] = await sql('SELECT * FROM todos WHERE id = $1 AND user_id = $2', [id, user.id]);
	if (!row) error(404, 'To-do tidak ditemukan.');
	const old = toTodo(row);
	const today = localNow(user.settings.tz).date;

	if (old.repeat && old.date < today && t.date > old.date) {
		const cut = t.date < today ? t.date : today;
		const until = addDays(cut, -1);
		const next = await insertTodo(user.id, t);
		await sql('UPDATE todos SET repeat = $2 WHERE id = $1', [id, JSON.stringify({ ...old.repeat, dom: old.repeat.dom ?? dayOfMonth(old.date), until })]);
		if (t.repeat) await sql('UPDATE todo_states SET todo_id = $2 WHERE todo_id = $1 AND occ >= $3', [id, next.id, t.date]);
		else await sql('UPDATE todo_states SET todo_id = $2, occ = $4 WHERE todo_id = $1 AND occ = $3', [id, next.id, t.date, SINGLE]);
		return next;
	}

	const [saved] = await sql(
		`UPDATE todos SET category_id=$3, title=$4, notes=$5, subtasks=$6, date=$7, deadline=$8, repeat=$9, reminders=$10, creature=$11
		 WHERE id = $1 AND user_id = $2 RETURNING *`,
		[id, user.id, await checkCategory(user.id, t.categoryId), t.title, t.notes, JSON.stringify(t.subtasks), t.date,
			t.deadline && JSON.stringify(t.deadline), t.repeat && JSON.stringify(t.repeat), JSON.stringify(t.reminders), t.creature]
	);
	if (!old.repeat !== !t.repeat) {
		// Centangan yang sudah ada ikut pindah saat tugas berubah dari sekali menjadi berulang atau sebaliknya.
		const [from, to] = t.repeat ? [SINGLE, t.date] : [t.date, SINGLE];
		await sql('DELETE FROM todo_states WHERE todo_id = $1 AND occ = $2', [id, to]);
		await sql('UPDATE todo_states SET occ = $3 WHERE todo_id = $1 AND occ = $2', [id, from, to]);
	}
	return toTodo(saved);
}

export async function saveState(userId: string, todoId: string, s: Omit<OccState, 'todoId'>) {
	const rows = await sql(
		`INSERT INTO todo_states (todo_id, occ, done, status, completed_at)
		 SELECT id, $3, $4, $5, $6 FROM todos WHERE id = $1 AND user_id = $2
		 ON CONFLICT (todo_id, occ) DO UPDATE SET done = EXCLUDED.done, status = EXCLUDED.status, completed_at = EXCLUDED.completed_at
		 RETURNING todo_id`,
		[todoId, userId, s.occ, JSON.stringify(s.done), s.status, s.completedAt]
	);
	if (!rows.length) error(404, 'To-do tidak ditemukan.');
}
