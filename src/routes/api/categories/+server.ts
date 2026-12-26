import { randomUUID } from 'node:crypto';
import { error } from '@sveltejs/kit';
import { sql } from '#lib/server/db.ts';
import { body, parseCategory } from '#lib/server/validate.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	const c = parseCategory(await body(request));
	const [{ n }] = await sql<{ n: number }>('SELECT count(*)::int AS n FROM categories WHERE user_id = $1', [locals.user!.id]);
	if (n >= 30) error(400, 'Maksimal 30 kategori.');
	const id = randomUUID();
	await sql('INSERT INTO categories (id, user_id, name, color, icon, level, position) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, locals.user!.id, c.name, c.color, c.icon, c.level, n]);
	return Response.json({ id, ...c }, { status: 201 });
};
