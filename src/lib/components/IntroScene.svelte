<script lang="ts">
	/** Adegan pembuka: karaktermu melempar Kristal Segel, lalu makhluk dan kalimat sambutan keluar. */
	import { untrack } from 'svelte';
	import { ELEMEN, ORANG, SEMUA, sheetOf } from '#lib/makhluk.ts';
	import { sfx } from '#lib/sfx.ts';

	let { instant = false, avatar = 0, onburst, canvas = $bindable() }: { instant?: boolean; avatar?: number; onburst: (x: number, y: number) => void; canvas?: HTMLCanvasElement } = $props();

	const T = { wind: 0.15, release: 0.4, land: 0.82, settle: 1.0, shake: 1.02, open: 1.22, burst: 1.4 };
	const hour = new Date().getHours();
	const place = hour >= 18 || hour < 5 ? 'malam' : hour >= 16 || hour < 7 ? 'pantai' : 'padang';
	const mon = SEMUA[Math.floor(Math.random() * SEMUA.length)];
	const rare = Math.random() < 0.12;
	// Titik penting pada latar 320x180
	const ME = { x: 82, y: 172 }, FOE = { x: 232, y: 117 };

	let skipTo: ((t: number) => void) | undefined;
	export function skip() {
		skipTo?.(T.burst);
	}

	const load = (src: string) =>
		new Promise<HTMLImageElement>((ok, no) => {
			const im = new Image();
			im.onload = () => ok(im);
			im.onerror = no;
			im.src = src;
		});

	function scene(node: HTMLCanvasElement) {
		canvas = node;
		const g = node.getContext('2d')!;
		let raf = 0, dead = false, W = 0, H = 0, S = 1, ox = 0, oy = 0;
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
		const hero = () => ORANG[untrack(() => avatar)]?.id ?? 'bima';
		const asked = new Set<string>();
		const people = new Map<string, HTMLImageElement>();

		function resize() {
			const tall = innerHeight > innerWidth;
			S = tall ? innerWidth / 250 : Math.max(innerWidth / 320, innerHeight / 180);
			const dpr = Math.min(3, devicePixelRatio || 1);
			const k = Math.max(1, Math.round(S * dpr * 2) / 2);
			S = k / dpr;
			W = Math.ceil(innerWidth / S);
			H = Math.ceil(innerHeight / S);
			node.width = Math.round(W * k);
			node.height = Math.round(H * k);
			node.style.width = `${W * S}px`;
			node.style.height = `${H * S}px`;
			ox = tall ? Math.round(W / 2 - 157) : Math.round((W - 320) / 2);
			oy = tall ? Math.round(H * 0.42 - 90) : Math.round((H - 180) / 2);
			g.setTransform(k, 0, 0, k, 0, 0);
			g.imageSmoothingEnabled = false;
		}
		resize();
		addEventListener('resize', resize);

		Promise.all([
			load(`/nm/latar/${place}.webp`), load(`/nm/kristal/${ELEMEN[mon.elemen].kristal}.webp`), load(sheetOf(mon.id, rare)), load(`/nm/efek/${mon.elemen.toLowerCase()}.webp`),
			load(`/nm/orang/${hero()}.webp`).then((im) => (people.set(hero(), im), im))
		]).then((all) => {
			if (dead) return;
			const [bg, gem, sheet, fx] = all as HTMLImageElement[];
			let base = performance.now() - (instant || still ? T.burst * 1000 : 0);
			skipTo = (t) => {
				if ((performance.now() - base) / 1000 < t) base = performance.now() - t * 1000;
			};
			const played = new Set<string>();
			const once = (name: string, fn: () => void) => {
				if (played.has(name)) return;
				played.add(name);
				fn();
			};
			const px = document.createElement('canvas').getContext('2d')!;
			px.drawImage(bg, 0, 0);
			const skyColor = `rgb(${[...px.getImageData(4, 0, 1, 1).data.slice(0, 3)].join(' ')})`;
			const shadow = (x: number, y: number, w: number) => { g.fillStyle = 'rgb(20 30 40 / 0.25)'; g.beginPath(); g.ellipse(x, y, w, w * 0.26, 0, 0, 7); g.fill(); };

			const draw = (now: number) => {
				if (dead) return;
				const t = (now - base) / 1000, u = t - T.burst;
				g.fillStyle = skyColor;
				g.fillRect(0, 0, W, Math.max(0, oy) + 1);
				for (let x = ox - 320; x < W; x += 320) {
					if (x + 320 < 0) continue;
					g.drawImage(bg, x, oy);
					// tanah diteruskan ke bawah untuk layar HP yang tinggi
					for (let y = oy + 180; y < H; y += 14) g.drawImage(bg, 0, 131, 320, 14, x, y, 320, 14);
				}
				if (place === 'malam' && !still) for (let i = 0; i < 18; i++) { g.fillStyle = `rgb(220 255 140 / ${0.4 + 0.4 * Math.sin(now / 420 + i * 2)})`; g.fillRect((i * 53 + now / 80) % W, oy + 95 + ((i * 37) % 80) + Math.sin(now / 700 + i) * 6, 1.5, 1.5); }

				// karakter, tampak belakang saat melempar
				const id = hero();
				if (!people.has(id) && !asked.has(id)) {
					asked.add(id);
					void load(`/nm/orang/${id}.webp`).then((im) => people.set(id, im)).catch(() => {});
				}
				const who = people.get(id) ?? [...people.values()][0];
				const f = t < T.wind ? Math.floor(now / 550) % 2 : t < T.release ? 2 + Math.min(2, Math.floor((t - T.wind) / 0.085)) : t < T.release + 0.6 ? 5 + Math.min(1, Math.floor((t - T.release) / 0.14)) : u > 0 && u < 2.6 ? (Math.floor(now / 260) % 2 ? 7 : 0) : Math.floor(now / 550) % 2;
				shadow(ox + ME.x, oy + ME.y - 1, 18);
				g.drawImage(who, f * 96, 96, 96, 96, ox + ME.x - 48, oy + ME.y - 91, 96, 96);

				const tx = ox + FOE.x, ty = oy + FOE.y;
				const ball = (frame: number, x: number, y: number) => g.drawImage(gem, frame * 32, 0, 32, 32, Math.round(x - 16), Math.round(y - 29), 32, 32);
				if (t >= T.release && t < T.burst) {
					const sx = ox + ME.x + 22, sy = oy + ME.y - 48;
					if (t < T.land) {
						once('throw', () => sfx('throw'));
						const p = (t - T.release) / (T.land - T.release);
						ball(Math.floor(p * 20) % 8, sx + (tx - sx) * p, sy + (ty - sy) * p - Math.sin(p * Math.PI) * 46);
					} else {
						shadow(tx, ty - 1, 9);
						if (t < T.settle) {
							once('bounce', () => sfx('bounce'));
							const p = (t - T.land) / (T.settle - T.land);
							ball(Math.floor(p * 8) % 8, tx, ty - Math.sin(p * Math.PI) * 12);
						} else if (t < T.open) {
							const p = Math.min(1, Math.max(0, (t - T.shake) / 0.18));
							once('shake', () => sfx('shake'));
							ball(0, tx + (p < 1 ? Math.sin(p * Math.PI * 2) * 3 : 0), ty);
						} else {
							once('open', () => sfx('shake'));
							ball(8 + Math.min(3, Math.floor(((t - T.open) / (T.burst - T.open)) * 4)), tx, ty);
						}
					}
				}
				if (u >= 0) {
					once('burst', () => {
						if (!instant && !still) sfx('burst');
						onburst(tx * S, (ty - 30) * S);
					});
					const p = still ? 1 : Math.min(1, u / 0.3);
					const roar = !still && ((u > 0.9 && u < 1.7) || u % 7 > 6.4);
					const mf = roar ? 4 + (Math.floor(now / 190) % 3) : still ? 0 : Math.floor(now / 200) % 4;
					shadow(tx, ty - 1, 26 * p);
					g.save();
					g.translate(tx, ty);
					g.scale(p, p);
					g.drawImage(sheet, mf * 96, 0, 96, 96, -48, -mon.foot, 96, 96);
					g.restore();
					if (!still && u < 0.72) g.drawImage(fx, Math.min(7, Math.floor(u / 0.09)) * 64, 0, 64, 64, tx - 56, ty - 92, 112, 112);
					if (u < 0.45 && !still) { g.fillStyle = `rgb(255 251 232 / ${0.7 - u * 1.55})`; g.fillRect(0, 0, W, H); }
				}
				if (t < 0.16) {
					g.fillStyle = '#14162a';
					const k = Math.round((1 - t / 0.16) * (H / 2));
					g.fillRect(0, 0, W, k);
					g.fillRect(0, H - k, W, k);
				}
				raf = requestAnimationFrame(draw);
			};
			raf = requestAnimationFrame(draw);
		}).catch(() => onburst(innerWidth / 2, innerHeight / 2));

		return () => {
			dead = true;
			cancelAnimationFrame(raf);
			removeEventListener('resize', resize);
		};
	}
</script>

<canvas {@attach scene} aria-hidden="true"></canvas>

<style>
	canvas { position: fixed; inset: 0 auto auto 0; background: #14162a; }
</style>
