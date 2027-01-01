import { error } from '@sveltejs/kit';
import { secretOk, sendDue } from '#lib/server/push.ts';
import type { RequestHandler } from './$types';

/** Hanya untuk Apps Script, dijaga kata rahasia yang sama dengan spreadsheet. */
export const POST: RequestHandler = async ({ request }) => {
	if (!secretOk(request.headers.get('x-pokedo-secret'))) error(403, 'Kata rahasia tidak cocok.');
	return Response.json({ ok: true, ...(await sendDue()) });
};
