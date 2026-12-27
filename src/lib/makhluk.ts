import { MAKHLUK, ORANG, ITEM, BENDA, TILE } from './makhluk-data.ts';
import type { Category, Todo } from './types.ts';

export { ORANG, BENDA, TILE };
export type Elemen = 'Api' | 'Air' | 'Daun' | 'Listrik' | 'Es' | 'Batu' | 'Bayangan' | 'Logam' | 'Mistik' | 'Naga';
export type Kristal = 'biasa' | 'api' | 'air' | 'rimba' | 'guruh' | 'malam' | 'mawar' | 'raja';
export interface Makhluk {
	id: string;
	nama: string;
	konsep: string;
	elemen: Elemen;
	/** Garis kaki pada kotak 96 piksel */
	foot: number;
}

export const SEMUA = MAKHLUK as unknown as readonly Makhluk[];
export const BY_ID = new Map(SEMUA.map((m) => [m.id, m]));
export const ITEM_AT = new Map<string, { x: number; y: number }>(ITEM.map((i) => [i.id, { x: i.x, y: i.y }]));

/** Warna, kristal, dan ikon kategori untuk tiap elemen */
export const ELEMEN: Record<Elemen, { color: string; kristal: Kristal; latar: 'padang' | 'pantai' | 'kawah' | 'malam'; icons: string[] }> = {
	Api: { color: '#b3261e', kristal: 'api', latar: 'kawah', icons: ['siren'] },
	Listrik: { color: '#8a5a00', kristal: 'guruh', latar: 'padang', icons: ['fire', 'zap'] },
	Naga: { color: '#a8327a', kristal: 'raja', latar: 'kawah', icons: ['star'] },
	Bayangan: { color: '#5b3a8c', kristal: 'malam', latar: 'malam', icons: ['warning-diamond', 'music'] },
	Mistik: { color: '#b0407f', kristal: 'mawar', latar: 'malam', icons: ['book-open', 'heart'] },
	Batu: { color: '#6b5840', kristal: 'raja', latar: 'kawah', icons: ['note', 'home'] },
	Daun: { color: '#1c7a4a', kristal: 'rimba', latar: 'padang', icons: ['leaf'] },
	Air: { color: '#1f5fae', kristal: 'air', latar: 'pantai', icons: ['cart', 'potion'] },
	Logam: { color: '#4d5a66', kristal: 'raja', latar: 'padang', icons: ['briefcase', 'gamepad', 'money'] },
	Es: { color: '#0f7276', kristal: 'biasa', latar: 'malam', icons: ['label'] }
};
export const ELEMENTS = Object.keys(ELEMEN) as Elemen[];

/** Tangkap makhluk yang sama sebanyak ini untuk membuka warna langka */
export const RARE_AT = 5;
export const TEAM_MAX = 8;
export const STARTERS = ['43-nagatuk', '07-karangsol', '39-kelincawan'];

function hash(s: string) {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
	h = Math.imul(h ^ (h >>> 15), 2246822507);
	return (h ^ (h >>> 13)) >>> 0;
}

export const elementOf = (cat?: Pick<Category, 'icon'>): Elemen => ELEMENTS.find((e) => ELEMEN[e].icons.includes(cat?.icon ?? 'label')) ?? 'Es';

/** Makhluk milik satu tugas. Tugas berulang mendapat makhluk berbeda setiap harinya. */
export function monFor(todo: Pick<Todo, 'id' | 'creature' | 'repeat'>, date: string, cat?: Pick<Category, 'icon'>): Makhluk {
	const chosen = todo.creature && BY_ID.get(todo.creature);
	if (chosen) return chosen;
	const el = elementOf(cat);
	const pool = SEMUA.filter((m) => m.elemen === el);
	return pool[hash(todo.repeat ? `${todo.id}${date}` : todo.id) % pool.length];
}

const months = new Map<string, Makhluk[]>();
/** Penjaga tanggal: tetap untuk tanggal itu, dan tidak ada yang kembar dalam satu bulan. */
export function monOfDay(date: string): { mon: Makhluk; rare: boolean } {
	const ym = date.slice(0, 7);
	let order = months.get(ym);
	if (!order) {
		order = [...SEMUA].sort((a, b) => hash(ym + a.id) - hash(ym + b.id));
		months.set(ym, order);
	}
	return { mon: order[+date.slice(8) - 1], rare: hash(`langka${date}`) % 11 === 0 };
}

export const sheetOf = (id: string, rare = false) => `/nm/${rare ? 'langka' : 'makhluk'}/${id}.webp`;
