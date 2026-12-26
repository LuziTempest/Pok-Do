<script lang="ts">
	/** Adegan pembuka: seseorang melempar bola, bola pecah, lalu Dodo dan kalimat sambutan keluar. */
	import { sfx } from '#lib/sfx.ts';

	let { instant = false, avatar = 0, onburst, canvas = $bindable() }: { instant?: boolean; avatar?: number; onburst: (x: number, y: number) => void; canvas?: HTMLCanvasElement } = $props();

	const T = { wind: 0.7, swing: 1.1, release: 1.24, land: 2.05, settle: 2.5, shake1: 2.75, shake2: 3.25, crack: 3.65, burst: 4.15 };
	type Sky = { bands: string[]; hill: string; hill2: string; grass: string; grass2: string; night?: boolean };

	const hour = new Date().getHours();
	const SKY: Sky =
		hour >= 18 || hour < 5
			? { bands: ['#1b2050', '#232a66', '#2f3a80', '#43509a', '#5a68ae'], hill: '#28376b', hill2: '#1f2c58', grass: '#2f6b57', grass2: '#285c4c', night: true }
			: hour >= 16
				? { bands: ['#5a6fc0', '#8f86c8', '#d391b4', '#f2ab8c', '#ffd08a'], hill: '#a06a92', hill2: '#7f557f', grass: '#7fae5c', grass2: '#6b9c50' }
				: { bands: ['#58b0ec', '#74c2f2', '#93d3f6', '#b4e2f9', '#d6f1fb'], hill: '#8fcf9a', hill2: '#6bbb80', grass: '#86d070', grass2: '#72c060' };

	let skipTo: ((t: number) => void) | undefined;
	export function skip() {
		skipTo?.(T.burst);
	}

	const load = (name: string) =>
		new Promise<HTMLImageElement>((ok, no) => {
			const im = new Image();
			im.onload = () => ok(im);
			im.onerror = no;
			im.src = `/sprites/${name}.png`;
		});

	function scene(node: HTMLCanvasElement) {
		canvas = node;
		const g = node.getContext('2d')!;
		let raf = 0, dead = false, W = 0, H = 0, S = 1;
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';

		function resize() {
			S = Math.max(2, Math.round(Math.min(innerWidth / 200, innerHeight / 185)));
			W = node.width = Math.ceil(innerWidth / S);
			H = node.height = Math.ceil(innerHeight / S);
			node.style.width = `${W * S}px`;
			node.style.height = `${H * S}px`;
			g.imageSmoothingEnabled = false;
		}
		resize();
		addEventListener('resize', resize);

		Promise.all(['thrower', 'orb', 'orb-crack', 'dodo', 'tree', 'cloud', 'house', 'plants', 'fence', 'creatures'].map(load)).then(([thrower, orb, crack, dodo, tree, cloud, house, plants, fence, creatures]) => {
			if (dead) return;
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
			let bits: { x: number; y: number; vx: number; vy: number; c: string; s: number }[] = [];

			const draw = (now: number) => {
				if (dead) return;
				const t = (now - base) / 1000;
				const ground = Math.round(H * (H > W ? 0.6 : 0.66));
				const px = Math.round(W * 0.3 - 36);
				const ox = Math.round(W * 0.68), oy = ground + 10;

				// langit
				SKY.bands.forEach((c, i) => {
					g.fillStyle = c;
					const y = Math.floor((ground * i) / SKY.bands.length);
					g.fillRect(0, y, W, Math.ceil(ground / SKY.bands.length) + 1);
					if (i) for (let x = 0; x < W; x += 4) g.fillRect(x, y - 2, 2, 2); // gradasi titik
				});
				if (SKY.night) {
					g.fillStyle = '#fff6c8';
					for (let i = 0; i < 40; i++) if ((i + Math.floor(now / 600)) % 7) g.fillRect((i * 67) % W, (i * 41) % Math.max(1, ground - 50), 1, 1);
				}
				g.globalAlpha = SKY.night ? 0.25 : 1;
				for (let i = 0; i < 4; i++) g.drawImage(cloud, Math.round(((i * 97 + now * 0.004 * (1 + (i % 2))) % (W + 60)) - 54), 12 + ((i * 23) % Math.max(24, ground * 0.45)));
				g.globalAlpha = 1;
				// bukit bertangga
				for (const [c, amp, len, lift] of [[SKY.hill, 16, 0.021, 26], [SKY.hill2, 10, 0.034, 12]] as [string, number, number, number][]) {
					g.fillStyle = c;
					for (let x = 0; x < W; x += 4) {
						const y = Math.round((ground - lift - Math.abs(Math.sin(x * len + lift)) * amp) / 2) * 2;
						g.fillRect(x, y, 4, ground - y);
					}
				}
				for (let i = 0, x = -10; x < W + 20; i++, x += 25) g.drawImage(tree, x + ((i * 7) % 9), ground - 34 - ((i * 5) % 7));
				const hut = Math.round(W * 0.5 - 38);
				if (W > 210) g.drawImage(house, hut, ground - 52);
				if (SKY.night) { g.fillStyle = 'rgb(20 28 70 / 0.45)'; g.fillRect(0, ground - 42, W, 46); }
				// rumput
				g.fillStyle = SKY.grass;
				g.fillRect(0, ground, W, H - ground);
				g.fillStyle = SKY.grass2;
				g.fillRect(0, ground, W, 2);
				for (let y = ground + 6, r = 0; y < H; y += 9, r++)
					for (let x = (r % 2) * 9; x < W; x += 18) {
						const sway = Math.sin(now * 0.002 + x * 0.1) > 0.4 ? 1 : 0;
						g.fillRect(x + sway, y, 1, 3); g.fillRect(x + 2, y + 1, 1, 2); g.fillRect(x + 4 + sway, y, 1, 3);
					}
				for (let x = -4; x < W; x += 16) if (W <= 210 || x < hut - 6 || x > hut + 74) g.drawImage(fence, x, ground - 8);
				if (SKY.night && W > 210) { g.fillStyle = '#ffd97a'; g.fillRect(hut + 17, ground - 11, 7, 8); g.fillRect(hut + 52, ground - 11, 7, 8); }
				for (let i = 0; i < W / 26; i++) g.drawImage(plants, (i % 3) * 16, 0, 16, 14, (i * 61) % W, ground + 12 + ((i * 37) % Math.max(20, H - ground - 20)), 16, 14);
				// pijakan
				const pad = (cx: number, cy: number, rw: number) => {
					for (let i = -5; i <= 5; i++) {
						const half = Math.round(rw * Math.sqrt(1 - (i / 6) ** 2));
						g.fillStyle = i > 3 ? 'rgb(0 0 0 / 0.18)' : SKY.grass2;
						g.fillRect(cx - half, cy + i, half * 2, 1);
					}
				};
				pad(px + 34, ground + 34, 34);
				pad(ox, oy + 3, 28);

				// pelempar
				const f = t < T.wind ? 0 : t < T.swing ? 1 : t < T.release ? 2 : t < T.release + 0.35 ? 3 : t < T.release + 0.8 ? 4 : 5;
				const breath = (f === 0 || f === 5) && Math.floor(now / 500) % 2 ? 1 : 0;
				g.drawImage(thrower, f * 72, avatar * 72, 72, 60, px, ground - 36 + breath, 72, 60);
				g.drawImage(thrower, f * 72, avatar * 72 + 60, 72, 12, px, ground + 24, 72, 12);

				// bola
				const R = 22;
				const ball = (img: HTMLImageElement, frame: number, x: number, y: number, size = R) => g.drawImage(img, frame * 32, 0, 32, 32, Math.round(x - size / 2), Math.round(y - size), size, size);
				if (t >= T.release && t < T.burst) {
					const sx = px + 66, sy = ground - 4;
					if (t < T.land) {
						once('throw', () => sfx('throw'));
						const p = (t - T.release) / (T.land - T.release);
						ball(orb, Math.floor(p * 20) % 8, sx + (ox - sx) * p, sy + (oy - sy) * p - Math.sin(p * Math.PI) * Math.min(70, ground * 0.55), 14 + p * (R - 14));
					} else if (t < T.settle) {
						once('bounce', () => sfx('bounce'));
						const p = (t - T.land) / (T.settle - T.land);
						ball(orb, Math.floor(p * 8) % 8, ox, oy - Math.sin(p * Math.PI) * 12);
					} else if (t < T.crack) {
						const at = t > T.shake2 ? T.shake2 : t > T.shake1 ? T.shake1 : 0;
						const p = at ? (t - at) / 0.32 : 1;
						if (at) once(`shake${at}`, () => sfx('shake'));
						ball(orb, 0, ox + (p < 1 ? Math.round(Math.sin(p * Math.PI * 2) * 3) : 0), oy);
					} else {
						const p = (t - T.crack) / (T.burst - T.crack);
						once('crack', () => sfx('shake'));
						const glow = 10 + p * 26;
						g.fillStyle = '#fff6b0';
						g.globalAlpha = 0.5;
						for (let i = 0; i < 8; i++) {
							const a = (i / 8) * Math.PI * 2 + p * 2;
							for (let d = 8; d < glow; d += 3) g.fillRect(Math.round(ox + Math.cos(a) * d), Math.round(oy - 11 + Math.sin(a) * d), 2, 2);
						}
						g.globalAlpha = 1;
						ball(crack, Math.min(2, Math.floor(p * 3)), ox + (Math.floor(now / 40) % 2), oy);
					}
				}
				if (t >= T.burst) {
					once('burst', () => {
						if (!instant && !still) sfx('burst');
						const colors = ['#22b8c2', '#7ee8e0', '#ffd65a', '#f0a020', '#fffbe8', '#0c5a6b'];
						bits = still ? [] : Array.from({ length: 70 }, (_, i) => {
							const a = Math.random() * Math.PI * 2, v = 25 + Math.random() * 95;
							return { x: ox, y: oy - 11, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 45, c: colors[i % 6], s: 1 + (i % 4) };
						});
						onburst(ox * S, (oy - 11) * S);
					});
					const u = t - T.burst;
					// cincin cahaya
					if (u < 0.5 && !still) {
						g.fillStyle = '#fffbe8';
						const r = u * 190;
						for (let i = 0; i < 60; i++) g.fillRect(Math.round(ox + Math.cos((i / 60) * 6.283) * r), Math.round(oy - 11 + Math.sin((i / 60) * 6.283) * r), 3, 3);
						g.globalAlpha = Math.max(0, 0.75 - u * 1.6);
						g.fillRect(0, 0, W, H);
						g.globalAlpha = 1;
					}
					// Dodo melompat keluar
					const jump = still ? 0 : u < 0.6 ? Math.sin((u / 0.6) * Math.PI) * 26 : Math.abs(Math.sin(now * 0.005)) * (u < 2.4 ? 5 : 0);
					const df = u < 2.4 ? 2 : Math.floor(now / 450) % 2;
					g.save();
					g.translate(ox + 16, Math.round(oy + 3 - 32 - jump));
					g.scale(-1, 1);
					g.drawImage(dodo, df * 32, 0, 32, 32, 0, 0, 32, 32);
					g.restore();
					// tiga makhluk ikut melompat keluar ke sekelilingnya
					for (const [i, row, dx, dy] of [[0, 6, -44, 14], [1, 2, 46, 6], [2, 5, 8, 34]]) {
						const p = still ? 1 : Math.min(1, Math.max(0, (u - 0.25 - i * 0.18) / 0.5));
						if (!p) continue;
						const x = Math.min(W - 22, Math.round(ox + dx * p)), y = Math.round(oy + dy * p - Math.sin(p * Math.PI) * 24);
						g.save();
						g.translate(x + 20, y - 38);
						g.scale(-1, 1);
						g.drawImage(creatures, (Math.floor(now / 480 + i * 0.5) % 2) * 40, row * 40, 40, 40, 0, 0, 40, 40);
						g.restore();
					}
					if (u < 1.4) for (const b of bits) {
						g.fillStyle = b.c;
						g.fillRect(Math.round(b.x + b.vx * u), Math.round(b.y + b.vy * u + 110 * u * u), b.s, b.s);
					}
				}
				// buka tirai
				if (t < 0.45) {
					g.fillStyle = '#14162a';
					const k = Math.round((1 - t / 0.45) * (H / 2));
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
