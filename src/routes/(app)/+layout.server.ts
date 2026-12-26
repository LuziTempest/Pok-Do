import { redirect } from '@sveltejs/kit';
import { loadAll } from '#lib/server/data.ts';
import { sheetsEnabled } from '#lib/server/sheets.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/');
	return { user: locals.user, sheets: sheetsEnabled(), ...(await loadAll(locals.user.id)) };
};
