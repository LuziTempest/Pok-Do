import { error, redirect } from '@sveltejs/kit';
import { readData, type AppData } from '#lib/offline.ts';
import type { LayoutLoad } from './$types';

// "Hari ini" bergantung pada jam di perangkat pengguna, jadi halaman ini dirender di browser.
export const ssr = false;

export const load: LayoutLoad = async ({ fetch }): Promise<AppData & { offline: boolean }> => {
	const saved = readData();
	let res: Response;
	try {
		res = await fetch('/api/state', { signal: AbortSignal.timeout(saved ? 7000 : 25_000) });
	} catch {
		if (saved) return { ...saved, offline: true };
		error(503, 'Tidak bisa terhubung. Periksa internet kamu, lalu coba lagi.');
	}
	if (res.status === 401) redirect(303, '/');
	if (!res.ok) {
		if (saved) return { ...saved, offline: true };
		error(500, 'Server belum bisa menjawab. Pastikan database sudah terhubung, lalu muat ulang halaman ini.');
	}
	return { ...((await res.json()) as AppData), offline: false };
};
