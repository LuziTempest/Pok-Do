import type { Settings } from './types.ts';

export type BattleStyle = Exclude<Settings['transition'], 'random'>;
interface Request {
	style: BattleStyle;
	source?: HTMLCanvasElement;
	/** Dijalankan saat layar sudah tertutup penuh, misalnya pindah halaman */
	midway: () => Promise<unknown> | unknown;
	resolve: () => void;
}

export const battle = $state<{ request: Request | null }>({ request: null });

export function runBattle(midway: Request['midway'], opts: { style?: Settings['transition']; source?: HTMLCanvasElement } = {}) {
	const all: BattleStyle[] = ['waves', 'spiral', 'blinds'];
	const style = !opts.style || opts.style === 'random' ? all[Math.floor(Math.random() * all.length)] : opts.style;
	return new Promise<void>((resolve) => {
		battle.request = { style, source: opts.source, midway, resolve };
	});
}
