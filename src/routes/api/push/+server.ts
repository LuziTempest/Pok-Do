import { error } from '@sveltejs/kit';
import { allowAttempt } from '#lib/server/auth.ts';
import { notifyUser, publicKey, schedulerAlive, subscribe, unsubscribe, validSubscription } from '#lib/server/push.ts';
import { body } from '#lib/server/validate.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => Response.json({ key: await publicKey(), scheduler: await schedulerAlive() });

export const POST: RequestHandler = async ({ request, locals }) => {
	const { subscription } = await body(request);
	if (!validSubscription(subscription)) error(400, 'Perangkat ini tidak bisa menerima notifikasi.');
	await subscribe(locals.user!.id, subscription);
	return Response.json({ ok: true });
};

export const DELETE: RequestHandler = async ({ request, locals }) => {
	const { endpoint } = await body(request);
	if (typeof endpoint === 'string') await unsubscribe(locals.user!.id, endpoint);
	return Response.json({ ok: true });
};

/** Notifikasi percobaan */
export const PUT: RequestHandler = async ({ locals }) => {
	if (!(await allowAttempt(`push-test:${locals.user!.id}`, 10, 10))) error(429, 'Terlalu sering mencoba. Tunggu beberapa menit.');
	const r = await notifyUser(locals.user!.id, { title: 'Notifikasi PokéDo aktif', body: 'Pengingatmu akan muncul seperti ini.', tag: 'percobaan', url: '/tugas' });
	if (!r.sent) error(502, 'Notifikasi belum terkirim. Matikan lalu nyalakan lagi saklarnya.');
	return Response.json(r);
};
