import { error } from '@sveltejs/kit';
import { sql } from '#lib/server/db.ts';
import { body, parseCategory } from '#lib/server/validate.ts';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ request, locals, params }) => {
	const c = parseCategory(await body(request));
	const rows = await sql('UPDATE categories SET name=$3, color=$4, icon=$5, level=$6 WHERE id=$1 AND user_id=$2 RETURNING id', [params.id, locals.user!.id, c.name, c.color, c.icon, c.level]);
	if (!rows.length) error(404, 'Kategori tidak ditemukan.');
	return Response.json({ id: params.id, ...c });
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	await sql('DELETE FROM categories WHERE id = $1 AND user_id = $2', [params.id, locals.user!.id]);
	return Response.json({ ok: true });
};
