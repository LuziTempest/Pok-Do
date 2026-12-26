import { createTodo } from '#lib/server/data.ts';
import { body, parseTodo } from '#lib/server/validate.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => Response.json(await createTodo(locals.user!.id, parseTodo(await body(request))), { status: 201 });
