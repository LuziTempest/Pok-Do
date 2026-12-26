import { sql } from '#lib/server/db.ts';
import { body, parseSettings } from '#lib/server/validate.ts';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = async ({ request, locals }) => {
	const patch = parseSettings(await body(request));
	await sql('UPDATE users SET settings = settings || $2::jsonb WHERE id = $1', [locals.user!.id, JSON.stringify(patch)]);
	return Response.json(patch);
};
