import type { Handle } from '@sveltejs/kit/hooks';
import { readSession } from '#lib/server/auth.ts';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = await readSession(event.cookies);
	if (event.url.pathname.startsWith('/api/') && event.url.pathname !== '/api/pengingat' && !event.locals.user) {
		return Response.json({ message: 'Sesi berakhir. Silakan masuk lagi.' }, { status: 401 });
	}
	const response = await resolve(event, {
		// Tema dipasang sejak dari server supaya tidak berkedip saat dimuat.
		transformPageChunk: ({ html }) => html.replace('%theme%', event.locals.user?.settings.theme ?? 'zamrud')
	});
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'same-origin');
	return response;
};
