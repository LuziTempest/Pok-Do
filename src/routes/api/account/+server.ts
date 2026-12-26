import { error } from '@sveltejs/kit';
import { allowAttempt, endOtherSessions, endSession, hashPassword, verifyPassword } from '#lib/server/auth.ts';
import { sql } from '#lib/server/db.ts';
import { avatarOf, body, text } from '#lib/server/validate.ts';
import type { RequestHandler } from './$types';

async function confirm(userId: string, password: unknown) {
	if (!(await allowAttempt(`confirm:${userId}`, 8, 10))) error(429, 'Terlalu banyak percobaan. Tunggu 10 menit.');
	const [row] = await sql('SELECT pass_hash FROM users WHERE id = $1', [userId]);
	if (typeof password !== 'string' || password.length > 200 || !(await verifyPassword(password, row.pass_hash))) error(403, 'Kata sandi saat ini salah.');
}

export const PATCH: RequestHandler = async ({ request, locals }) => {
	const b = await body(request);
	const name = text(b.name, 24, 'Nama', true);
	const avatar = avatarOf(b.avatar);
	await sql('UPDATE users SET name = $2, avatar = $3 WHERE id = $1', [locals.user!.id, name, avatar]);
	return Response.json({ name, avatar });
};

export const PUT: RequestHandler = async ({ request, locals, cookies }) => {
	const b = await body(request);
	if (typeof b.next !== 'string' || b.next.length < 8 || b.next.length > 200) error(400, 'Kata sandi baru minimal 8 huruf.');
	await confirm(locals.user!.id, b.current);
	await sql('UPDATE users SET pass_hash = $2 WHERE id = $1', [locals.user!.id, await hashPassword(b.next)]);
	await endOtherSessions(locals.user!.id, cookies);
	return Response.json({ ok: true });
};

export const DELETE: RequestHandler = async ({ request, locals, cookies }) => {
	await confirm(locals.user!.id, (await body(request)).current);
	await endSession(cookies);
	await sql('DELETE FROM users WHERE id = $1', [locals.user!.id]);
	return Response.json({ ok: true });
};
