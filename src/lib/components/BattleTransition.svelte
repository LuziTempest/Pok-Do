<script lang="ts">
	/**
	 * Transisi "bertemu lawan": layar berkedip, gambarnya bergelombang dan pecah menjadi
	 * piksel, lalu blok menutup layar. Setelah halaman berganti, blok membuka lagi.
	 */
	import { battle, type BattleStyle } from '#lib/battle.svelte.ts';
	import { sfx } from '#lib/sfx.ts';

	const INK = '#14162a';
	const CELL = 8; // ukuran blok penutup dalam piksel virtual

	const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
	const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';

	/** Urutan blok menutup layar, nilai 0 sampai 1 per blok */
	function order(style: BattleStyle, cols: number, rows: number) {
		const map = new Float32Array(cols * rows);
		if (style === 'spiral') {
			let [l, t, r, b, i] = [0, 0, cols - 1, rows - 1, 0];
			const put = (x: number, y: number) => (map[y * cols + x] = i++ / (cols * rows));
			while (l <= r && t <= b) {
				for (let x = l; x <= r; x++) put(x, t);
				for (let y = t + 1; y <= b; y++) put(r, y);
				if (b > t) for (let x = r - 1; x >= l; x--) put(x, b);
				if (r > l) for (let y = b - 1; y > t; y--) put(l, y);
				l++; t++; r--; b--;
			}
		} else {
			for (let y = 0; y < rows; y++)
				for (let x = 0; x < cols; x++) {
					const sweep = style === 'waves' ? (y % 2 ? x : cols - 1 - x) / cols : (y % 4) / 4 + (x / cols) * 0.25;
					map[y * cols + x] = sweep * 0.8 + Math.random() * 0.2;
				}
		}
		return map;
	}

	function play(canvas: HTMLCanvasElement) {
		const req = battle.request!;
		const g = canvas.getContext('2d')!;
		let stopped = false;

		(async () => {
			const scale = Math.max(3, Math.round(innerWidth / 320));
			const w = (canvas.width = Math.ceil(innerWidth / scale));
			const h = (canvas.height = Math.ceil(innerHeight / scale));
			canvas.style.width = `${w * scale}px`;
			canvas.style.height = `${h * scale}px`;
			g.imageSmoothingEnabled = false;

			if (calm()) {
				canvas.style.transition = 'opacity .15s';
				g.fillStyle = INK;
				g.fillRect(0, 0, w, h);
				await req.midway();
				await wait(60);
				canvas.style.opacity = '0';
				await wait(160);
				return;
			}

			// Salinan gambar sebelumnya yang akan dirusak.
			const shot = document.createElement('canvas');
			shot.width = w;
			shot.height = h;
			const s = shot.getContext('2d')!;
			s.imageSmoothingEnabled = false;
			if (req.source) s.drawImage(req.source, 0, 0, w, h);
			const tiny = document.createElement('canvas');
			const tg = tiny.getContext('2d')!;

			const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL);
			const map = order(req.style, cols, rows);
			const cover = (p: number, invert = false) => {
				g.fillStyle = INK;
				for (let y = 0; y < rows; y++)
					for (let x = 0; x < cols; x++) if (map[y * cols + x] < p !== invert) g.fillRect(x * CELL, y * CELL, CELL, CELL);
			};
			const animate = (ms: number, draw: (p: number) => void) =>
				new Promise<void>((done) => {
					const t0 = performance.now();
					const step = (t: number) => {
						const p = Math.min(1, Math.max(0, (t - t0) / ms));
						draw(p);
						if (p < 1 && !stopped) requestAnimationFrame(step);
						else done();
					};
					requestAnimationFrame(step);
				});

			sfx('battle');
			// 1. Dua kedipan lembut (di bawah batas aman 3 kedipan per detik)
			await animate(760, (p) => {
				g.clearRect(0, 0, w, h);
				if (req.source) g.drawImage(shot, 0, 0);
				g.globalAlpha = Math.round(Math.abs(Math.sin(p * Math.PI * 2)) * 4) / 4 * 0.7;
				g.fillStyle = p < 0.5 ? INK : '#fffdf4';
				g.fillRect(0, 0, w, h);
				g.globalAlpha = 1;
			});
			// 2. Glitch: baris bergeser, piksel membesar, blok menutup
			let tick = 0;
			await animate(1150, (p) => {
				tick++;
				g.clearRect(0, 0, w, h);
				if (req.source) {
					const m = 1 + Math.floor(p * p * 9);
					tiny.width = Math.max(1, Math.ceil(w / m));
					tiny.height = Math.max(1, Math.ceil(h / m));
					tg.imageSmoothingEnabled = false;
					tg.drawImage(shot, 0, 0, tiny.width, tiny.height);
					const band = 2;
					for (let y = 0; y < h; y += band) {
						const wave = Math.sin(y * 0.16 + tick * 0.4) * p * 26;
						const dx = Math.round(req.style === 'waves' ? wave * (Math.floor(y / band) % 2 ? 1 : -1) : wave);
						for (const wrap of [0, -w, w]) g.drawImage(tiny, 0, y / m, tiny.width, band / m, dx + wrap, y, w, band);
					}
				}
				// serpihan piksel yang bergerak acak
				for (let i = 0; i < 6 + p * 34; i++) {
					const bw = 4 + Math.floor(Math.random() * 40), bh = 2 + Math.floor(Math.random() * 3) * 2;
					g.fillStyle = ['#22b8c2', '#ffd65a', '#fffdf4', INK, '#c8402f'][Math.floor(Math.random() * 5)];
					g.globalAlpha = 0.75;
					g.fillRect(Math.floor((Math.random() * w) / 4) * 4, Math.floor((Math.random() * h) / 4) * 4, bw, bh);
				}
				g.globalAlpha = 1;
				cover(Math.max(0, (p - 0.3) / 0.7) * 1.01);
			});
			g.fillStyle = INK;
			g.fillRect(0, 0, w, h);
			await req.midway();
			await wait(90);
			// 3. Halaman baru terbuka
			await animate(520, (p) => {
				g.clearRect(0, 0, w, h);
				cover(p * 1.01, true);
			});
		})()
			.catch((e) => console.error(e))
			.finally(() => {
				if (battle.request === req) battle.request = null;
				req.resolve();
			});

		return () => (stopped = true);
	}
</script>

{#if battle.request}
	<canvas {@attach play} aria-hidden="true"></canvas>
{/if}

<style>
	canvas { position: fixed; inset: 0 auto auto 0; z-index: 1000; }
</style>
