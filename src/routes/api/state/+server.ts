import { loadAll } from '#lib/server/data.ts';
import { sheetsEnabled } from '#lib/server/sheets.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) =>
	Response.json({ user: locals.user, sheets: sheetsEnabled(), ...(await loadAll(locals.user!.id)) }, { headers: { 'cache-control': 'no-store' } });
