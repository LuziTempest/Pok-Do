/** Salinan data di perangkat, supaya PokéDo bisa dibuka dan dicentang tanpa internet. */
import type { Category, OccState, SessionUser, Todo } from './types.ts';

export interface AppData {
	user: SessionUser;
	sheets: boolean;
	todos: Todo[];
	states: OccState[];
	categories: Category[];
}

const DATA = 'pokedo-data';
const QUEUE = 'pokedo-antrean-';
const PAGES = 'pokedo-pages';

function read<T>(key: string): T | null {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null');
	} catch {
		return null;
	}
}
function write(key: string, value: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		/* penyimpanan penuh atau diblokir: aplikasi tetap jalan, hanya tanpa salinan offline */
	}
}

export const readData = () => read<AppData>(DATA);
export const writeData = (d: AppData) => write(DATA, d);

/** Centangan yang belum sampai ke server, dipisah per akun */
export const readQueue = (userId: string) => read<Record<string, OccState>>(QUEUE + userId) ?? {};
export const writeQueue = (userId: string, q: Record<string, OccState>) => write(QUEUE + userId, q);

/** Simpan kerangka halaman supaya aplikasi bisa dibuka saat offline. */
export async function savePage() {
	if (!('caches' in window)) return;
	try {
		const res = await fetch('/tugas', { headers: { accept: 'text/html' } });
		if (res.ok && !res.redirected) await (await caches.open(PAGES)).put('/tugas', res);
	} catch {
		/* dicoba lagi saat dibuka berikutnya */
	}
}

/** Dipanggil saat keluar akun: tidak ada data pribadi yang tertinggal di perangkat. */
export async function forget(userId?: string) {
	try {
		localStorage.removeItem(DATA);
		if (userId) localStorage.removeItem(QUEUE + userId);
		await caches?.delete(PAGES);
	} catch {
		/* tidak ada yang perlu dibersihkan */
	}
}
