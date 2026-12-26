import type { Category } from './types.ts';

/** Makhluk orisinal PokéDo. Urutannya sama dengan baris di static/sprites/creatures.png. */
export interface Creature {
	row: number;
	name: string;
	grown: string;
	about: string;
	icons: string[];
}

export const CREATURES: Creature[] = [
	{ row: 0, name: 'Kodara', grown: 'Kodarion', about: 'Kodok dengan lampu tanda bahaya di kepalanya.', icons: ['siren'] },
	{ row: 1, name: 'Anglora', grown: 'Anglogra', about: 'Tungku tanah liat yang apinya tak pernah padam.', icons: ['fire', 'zap'] },
	{ row: 2, name: 'Tarsila', grown: 'Tarsibima', about: 'Tarsius bermata besar, ekornya berujung bintang.', icons: ['star', 'gamepad'] },
	{ row: 3, name: 'Trengga', grown: 'Trenggala', about: 'Trenggiling yang sisiknya berbentuk wajik.', icons: ['warning-diamond', 'briefcase'] },
	{ row: 4, name: 'Kupustaka', grown: 'Kupusarja', about: 'Ngengat yang sayapnya buku terbuka.', icons: ['book-open', 'music'] },
	{ row: 5, name: 'Lipata', grown: 'Lipantara', about: 'Burung dari catatan yang terlipat.', icons: ['note', 'money'] },
	{ row: 6, name: 'Kancilo', grown: 'Kancirimba', about: 'Kancil bertelinga daun yang suka bersantai.', icons: ['leaf', 'heart', 'potion'] },
	{ row: 7, name: 'Keongga', grown: 'Keongraha', about: 'Keong emas yang membawa rumahnya.', icons: ['home', 'cart', 'label'] }
];

/** Jumlah tugas selesai supaya makhluk tumbuh besar */
export const GROW_AT = 10;

export const creatureOf = (cat?: Pick<Category, 'icon'>) => CREATURES.find((c) => c.icons.includes(cat?.icon ?? 'label')) ?? CREATURES[7];
