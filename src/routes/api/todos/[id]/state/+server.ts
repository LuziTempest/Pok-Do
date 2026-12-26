import { saveState } from '#lib/server/data.ts';
import { body, parseState } from '#lib/server/validate.ts';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ request, locals, params }) => {
	await saveState(locals.user!.id, params.id, parseState(await body(request)));
	return Response.json({ ok: true });
};
