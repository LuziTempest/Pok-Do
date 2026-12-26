/** Efek suara 8-bit yang dibuat langsung di browser, tanpa file audio. */
type Note = [freq: number, at: number, len: number, type?: OscillatorType, slideTo?: number];

const SOUNDS = {
	tap: [[660, 0, 0.05]],
	open: [[440, 0, 0.05], [660, 0.05, 0.05], [880, 0.1, 0.08]],
	close: [[660, 0, 0.05], [440, 0.05, 0.08]],
	check: [[784, 0, 0.06], [1175, 0.06, 0.1]],
	uncheck: [[520, 0, 0.07, 'square', 390]],
	done: [[523, 0, 0.09], [659, 0.09, 0.09], [784, 0.18, 0.09], [1047, 0.27, 0.22], [523, 0.27, 0.22, 'triangle']],
	error: [[196, 0, 0.1], [165, 0.12, 0.16]],
	throw: [[300, 0, 0.32, 'square', 1300]],
	bounce: [[220, 0, 0.07, 'triangle', 120]],
	shake: [[330, 0, 0.05], [294, 0.06, 0.05]],
	burst: [[180, 0, 0.3, 'sawtooth', 1600], [880, 0.12, 0.1], [1320, 0.2, 0.22]],
	battle: [[622, 0, 0.07], [587, 0.07, 0.07], [554, 0.14, 0.07], [523, 0.21, 0.07], [622, 0.3, 0.07], [587, 0.37, 0.07], [554, 0.44, 0.07], [523, 0.51, 0.07], [165, 0.6, 0.5, 'sawtooth', 660]],
	alarm: [[988, 0, 0.09], [1319, 0.11, 0.09], [988, 0.3, 0.09], [1319, 0.41, 0.09], [988, 0.6, 0.09], [1319, 0.71, 0.16]]
} satisfies Record<string, Note[]>;

let ctx: AudioContext | undefined;
let enabled = true;

export const setSound = (on: boolean) => (enabled = on);

export function sfx(name: keyof typeof SOUNDS) {
	if (!enabled || typeof window === 'undefined') return;
	// Browser baru mengizinkan suara setelah pengguna menyentuh halaman.
	if (!ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
	try {
		ctx ??= new AudioContext();
		if (ctx.state === 'suspended') void ctx.resume();
		const t0 = ctx.currentTime + 0.01;
		for (const [freq, at, len, type = 'square', slide] of SOUNDS[name] as Note[]) {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = type;
			osc.frequency.setValueAtTime(freq, t0 + at);
			if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t0 + at + len);
			gain.gain.setValueAtTime(type === 'triangle' ? 0.12 : 0.045, t0 + at);
			gain.gain.exponentialRampToValueAtTime(0.001, t0 + at + len);
			osc.connect(gain).connect(ctx.destination);
			osc.start(t0 + at);
			osc.stop(t0 + at + len + 0.02);
		}
	} catch {
		/* perangkat tanpa audio */
	}
}
