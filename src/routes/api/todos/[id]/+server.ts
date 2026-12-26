import { error } from '@sveltejs/kit';
import { isDate } from '#lib/dates.ts';
import { loadAll, updateTodo } from '#lib/server/data.ts';
import { sql } from '#lib/server/db.ts';
import { body, parseTodo } from '#lib/server/validate.ts';
import type { RequestHandler } from './$types';

// Mengubah tugas berulang bisa memecah seri, jadi seluruh data terbaru dikirim balik.
export const PUT: RequestHandler = async ({ request, locals, params }) => {
	const saved = await updateTodo(locals.user!, params.id, parseTodo(await body(request)));
	return Response.json({ id: saved.id, ...(await loadAll(locals.user!.id)) });
};

/** ?until=YYYY-MM-DD menghentikan pengulangan setelah tanggal itu, tanpa menghapus riwayat. */
export const DELETE: RequestHandler = async ({ locals, params, url }) => {
	const until = url.searchParams.get('until');
	if (until) {
		if (!isDate(until)) error(400, 'Tanggal tidak valid.');
		await sql(`UPDATE todos SET repeat = repeat || jsonb_build_object('until', $3::text) WHERE id = $1 AND user_id = $2 AND repeat IS NOT NULL`, [params.id, locals.user!.id, until]);
		return Response.json({ ok: true });
	}
	await sql('DELETE FROM todos WHERE id = $1 AND user_id = $2', [params.id, locals.user!.id]);
	return Response.json({ ok: true });
};
