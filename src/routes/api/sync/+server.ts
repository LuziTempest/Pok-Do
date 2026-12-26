import { error } from '@sveltejs/kit';
import { pushToSheets, sheetsEnabled } from '#lib/server/sheets.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals }) => {
	if (!sheetsEnabled()) error(400, 'Spreadsheet belum dihubungkan. Isi SHEETS_WEBHOOK_URL dan SHEETS_WEBHOOK_SECRET.');
	try {
		return Response.json(await pushToSheets(locals.user!));
	} catch (e) {
		console.error('[sheets]', e);
		error(502, e instanceof Error && e.name !== 'TimeoutError' ? e.message : 'Spreadsheet terlalu lama merespons. Coba lagi.');
	}
};
