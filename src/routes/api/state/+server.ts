import { loadAll } from '#lib/server/data.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => Response.json(await loadAll(locals.user!.id));
