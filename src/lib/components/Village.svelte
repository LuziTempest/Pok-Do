<script lang="ts">
	/** Desa kecil di halaman utama: karaktermu berjalan bersama makhluk yang sudah tertangkap. */
	import { useApp } from '#lib/store.svelte.ts';
	const app = useApp();
	const H = 62;
	const SHEETS = ['house', 'pond', 'fence', 'plants', 'tree', 'walkers', 'creatures', 'dodo'] as const;
	const friends = $derived(app.dex.filter((d) => d.count > 0).map((d) => ({ row: d.creature.row, grown: d.grown })));

	interface Actor { x: number; y: number; to: number; wait: number; dir: 1 | -1; speed: number }

	function run(node: HTMLCanvasElement) {
		const g = node.getContext('2d')!;
		const img = {} as Record<(typeof SHEETS)[number], HTMLImageElement>;
		const actors = new Map<string, Actor>();
		let W = 0, raf = 0, last = 0, dead = false;

		const size = () => {
			const box = node.parentElement!.clientWidth;
			const s = box > 820 ? 3 : 2;
			W = node.width = Math.ceil(box / s);
			node.height = H;
			node.style.height = `${H * s}px`;
			node.style.width = `${W * s}px`;
			g.imageSmoothingEnabled = false;
			last = 0;
		};
		const watch = new ResizeObserver(size);

		const actor = (key: string, y: number, speed: number) => {
			let a = actors.get(key);
			if (!a) {
				const x = 90 + Math.random() * Math.max(20, W - 130);
				actors.set(key, (a = { x, y, to: x, wait: Math.random() * 2, dir: Math.random() > 0.5 ? 1 : -1, speed }));
			}
			return a;
		};
		const step = (a: Actor, dt: number) => {
			if (a.wait > 0) {
				a.wait -= dt;
				if (a.wait <= 0) a.to = 14 + Math.random() * (W - 28);
				return false;
			}
			const d = a.to - a.x;
			if (Math.abs(d) < 1) {
				a.wait = 1 + Math.random() * 4;
				return false;
			}
			a.dir = d > 0 ? 1 : -1;
			a.x += a.dir * Math.min(Math.abs(d), a.speed * dt);
			return true;
		};
		const flip = (im: HTMLImageElement, sx: number, sy: number, w: number, h: number, x: number, y: number, dir: number) => {
			g.save();
			g.translate(Math.round(x), Math.round(y));
			if (dir < 0) g.scale(-1, 1);
			g.drawImage(im, sx, sy, w, h, -w / 2, -h, w, h);
			g.restore();
		};

		const draw = (t: number) => {
			if (dead) return;
			raf = requestAnimationFrame(draw);
			if (last && t - last < 60) return;
			const still = !app.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
			const dt = still || !last ? 0 : Math.min(0.2, (t - last) / 1000);
			last = t;
			const css = getComputedStyle(document.documentElement);
			const beat = still ? 0 : Math.floor(t / 420) % 2;

			g.fillStyle = css.getPropertyValue('--bg-2');
			g.fillRect(0, 0, W, H);
			g.fillStyle = 'rgb(255 255 255 / 0.13)';
			for (let y = 5, r = 0; y < H; y += 8, r++) for (let x = (r % 2) * 11; x < W; x += 22) { g.fillRect(x, y, 1, 2); g.fillRect(x + 2, y - 1, 1, 3); }
			// jalan setapak
			g.fillStyle = '#c9a866'; g.fillRect(0, 43, W, 13);
			g.fillStyle = '#ecd59a'; g.fillRect(0, 44, W, 11);
			g.fillStyle = '#dcc182'; for (let x = 3; x < W; x += 13) { g.fillRect(x, 47 + ((x * 7) % 5), 3, 1); g.fillRect(x + 6, 52, 2, 1); }
			g.fillStyle = '#ecd59a'; g.fillRect(41, 38, 12, 8);

			for (let x = 88, i = 0; x < W - 10; x += 27, i++) if (x < W - 118 || x > W - 40) g.drawImage(img.tree, x, -12 - ((i * 5) % 6));
			g.drawImage(img.house, 8, -17);
			g.drawImage(img.pond, W - 104, 14);
			for (let x = 92; x < W - 120; x += 16) g.drawImage(img.fence, x, 28);
			for (let i = 0; i < 7; i++) { const k = i % 3; g.drawImage(img.plants, k * 16, 0, 16, 14, 88 + ((i * 83) % Math.max(1, W - 100)), i % 2 ? 48 : 31, 16, 14); }

			const list: { y: number; paint: () => void }[] = [];
			friends.slice(0, W > 300 ? 8 : 4).forEach((f, i) => {
				const a = actor(`c${f.row}`, 44 + ((i * 5) % 17), 9 + (f.row % 4) * 3);
				const walking = step(a, dt);
				list.push({ y: a.y, paint: () => flip(img.creatures, ((f.grown ? 2 : 0) + beat) * 40, f.row * 40, 40, 40, a.x, a.y + 2 - (walking && beat ? 1 : 0), a.dir) });
			});
			const bird = actor('dodo', 58, 12);
			step(bird, dt);
			list.push({ y: bird.y, paint: () => flip(img.dodo, beat * 32, 0, 32, 32, bird.x, bird.y + 1, bird.dir) });
			const me = actor('me', 53, 22);
			const walking = step(me, dt);
			const phase = walking ? [1, 0, 2, 0][Math.floor(t / 130) % 4] : 0;
			list.push({ y: me.y, paint: () => flip(img.walkers, ((walking ? 6 : 0) + phase) * 18, app.user.avatar * 26, 18, 26, me.x, me.y, walking ? me.dir : 1) });
			for (const o of list.sort((a, b) => a.y - b.y)) o.paint();

			const h = +app.now.time.slice(0, 2);
			if (h >= 18 || h < 5) { g.fillStyle = 'rgb(24 28 90 / 0.28)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgb(255 214 110 / 0.75)'; g.fillRect(25, 24, 7, 8); g.fillRect(60, 24, 7, 8); }
			else if (h >= 16) { g.fillStyle = 'rgb(255 140 60 / 0.16)'; g.fillRect(0, 0, W, H); }
		};

		Promise.all(SHEETS.map((n) => new Promise<void>((ok, no) => { const im = new Image(); im.onload = () => ok(); im.onerror = no; im.src = `/sprites/${n}.png`; img[n] = im; })))
			.then(() => { if (!dead) { watch.observe(node.parentElement!); size(); raf = requestAnimationFrame(draw); } })
			.catch(() => {});
		return () => { dead = true; cancelAnimationFrame(raf); watch.disconnect(); };
	}
</script>

<div class="village"><canvas {@attach run} aria-hidden="true"></canvas></div>

<style>
	.village { overflow: hidden; min-height: 124px; background: var(--bg-2); }
	canvas { display: block; }
</style>
