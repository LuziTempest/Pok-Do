<script lang="ts">
	/**
	 * Desa yang bisa dijelajahi. Ketuk tanah untuk berjalan, ketuk bangunan untuk masuk,
	 * dan ketuk makhluk untuk menyapanya. Bila didiamkan, semuanya berjalan sendiri.
	 */
	import { goto } from '$app/navigation';
	import { BENDA, ORANG, sheetOf, TILE, type Makhluk } from '#lib/makhluk.ts';
	import { sfx } from '#lib/sfx.ts';
	import { useApp } from '#lib/store.svelte.ts';
	import type { ThemeKey } from '#lib/types.ts';

	const app = useApp();
	const W = 1280, H = 132, TS = 32, OY = -24, COLS = W / TS, ROWS = 5, BASE = 86;
	type Thing = keyof typeof BENDA;

	const PLACES: { id: Thing; x: number; label: string; href: string }[] = [
		{ id: 'rumah-merah', x: 34, label: 'Rumah', href: '/tugas' },
		{ id: 'menara-suar', x: 214, label: 'Kalender', href: '/kalender' },
		{ id: 'balai-pemulih', x: 350, label: 'Makhluk', href: '/makhluk' },
		{ id: 'gelanggang', x: 752, label: 'Profil', href: '/profil' },
		{ id: 'toko', x: 1010, label: 'Pengaturan', href: '/pengaturan' }
	];
	const TREES: Record<ThemeKey, Thing[]> = {
		zamrud: ['pohon-rimbun', 'bambu', 'flamboyan', 'beringin'], bara: ['flamboyan', 'beringin'], samudra: ['kelapa', 'pohon-rimbun'],
		senja: ['flamboyan', 'cemara'], malam: ['cemara', 'beringin']
	};
	// x tengah, garis kaki
	const TREE_AT = [[8, 80], [160, 82], [300, 82], [508, 84], [708, 82], [962, 84], [1168, 82], [1262, 86]];
	const FRONT: [Thing, number, number][] = [
		['pagar', 128, 88], ['pagar', 158, 88], ['lampu-taman', 196, 92], ['sumur', 318, 88], ['semak-bunga', 340, 131], ['lampu-taman', 498, 92], ['kristal-liar', 524, 74], ['batu', 672, 78], ['semak', 690, 131],
		['lampu-taman', 736, 92], ['semak-bunga', 60, 131], ['tunggul', 940, 131], ['peti', 986, 90], ['lampu-taman', 1000, 92], ['papan-nama', 1146, 90], ['semak', 1180, 131], ['altar', 1210, 86], ['semak-bunga', 830, 131], ['batu', 470, 131], ['semak', 210, 131]
	];

	interface Actor {
		x: number; y: number; tx: number; ty: number; wait: number; dir: 1 | -1; speed: number; phase: number;
		hit: number; say: string; mon?: Makhluk; rare?: boolean; npc?: string;
	}
	const rnd = (a: number, b: number) => a + Math.random() * (b - a);
	const seed = (a: number, b: number) => ((a * 73856093) ^ (b * 19349663)) >>> 0;

	const friends = $derived(app.team.map((id) => ({ id, rare: app.rare(id) })));

	function run(node: HTMLCanvasElement) {
		const g = node.getContext('2d')!;
		const pics = new Map<string, HTMLImageElement>();
		const pic = (src: string) => {
			let im = pics.get(src);
			if (!im) {
				im = new Image();
				im.src = src;
				pics.set(src, im);
			}
			return im.complete && im.naturalWidth ? im : null;
		};
		let css = 2, k = 2, vw = 400, cam = 0, last = 0, raf = 0, dead = false, seen = true, idle = 0;
		let ground: HTMLCanvasElement[] = [];
		const me: Actor = { x: 150, y: 106, tx: 150, ty: 106, wait: 1, dir: 1, speed: 52, phase: 0, hit: 0, say: '' };
		let go: string | null = null;
		let mark: { x: number; y: number; t: number } | null = null;
		const npcs: Actor[] = [['guntur', 420], ['ratih', 880], ['sekar', 1090]].map(([npc, x]) => ({ ...me, npc: npc as string, x: x as number, tx: x as number, y: 98, ty: 98, speed: 20, wait: rnd(1, 5) }));
		const mons = new Map<string, Actor>();

		function size() {
			const w = node.parentElement!.clientWidth, dpr = devicePixelRatio || 1;
			const want = Math.max(w > 820 ? 2 : 1.5, w / W);
			k = Math.max(1, Math.round(want * dpr));
			css = k / dpr;
			vw = Math.min(W, w / css);
			node.width = Math.round(vw * k);
			node.height = H * k;
			node.style.width = `${node.width / dpr}px`;
			node.style.height = `${node.height / dpr}px`;
			last = 0;
		}

		/** Tanah, jalan, dan danau digambar sekali untuk tiap gerakan air. */
		function paintGround(tiles: HTMLImageElement) {
			const door = new Set(PLACES.map((p) => Math.round((p.x + BENDA[p.id].w / 2) / TS)));
			const soil = (c: number, r: number) => r === 4 || (r === 3 && door.has(c));
			const lake = (c: number, r: number) => (r === 1 && c >= 17 && c <= 20) || (r === 2 && c >= 18 && c <= 20) || (r === 0 && c >= 18 && c <= 21);
			ground = [0, 1, 2, 3].map((f) => {
				const c = document.createElement('canvas');
				c.width = W;
				c.height = H;
				const q = c.getContext('2d')!;
				const put = (name: string, x: number, y: number) => {
					const i = TILE[name];
					if (i !== undefined) q.drawImage(tiles, (i % 16) * TS, Math.floor(i / 16) * TS, TS, TS, x * TS, y * TS + OY, TS, TS);
				};
				for (let y = 0; y < ROWS; y++)
					for (let x = 0; x < COLS; x++) {
						const h = seed(x + 3, y + 7) % 23;
						put(`rumput-${1 + (h % 4)}`, x, y);
						const bits = (at: (c: number, r: number) => boolean) => (at(x, y) ? 0 : 1) | (at(x + 1, y) ? 0 : 2) | (at(x + 1, y + 1) ? 0 : 4) | (at(x, y + 1) ? 0 : 8);
						const a = bits(soil), b = bits(lake);
						if (b < 15) put(`tepi-air-${f}-${b}`, x, y);
						else if (a < 15) put(`tepi-tanah-${a}`, x, y);
						else if (h === 5) put(`bunga-merah-${f % 2}`, x, y);
						else if (h === 11) put(`bunga-ungu-${f % 2}`, x, y);
						else if (h === 17) put(`rumput-tinggi-${f % 2}`, x, y);
					}
				return c;
			});
		}

		function walk(a: Actor, dt: number, wander: () => void) {
			a.phase += dt;
			a.hit = Math.max(0, a.hit - dt);
			if (a.wait > 0) {
				a.wait -= dt;
				if (a.wait <= 0) wander();
				return false;
			}
			const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
			if (d < 1.5) {
				a.wait = rnd(1.5, 6);
				return false;
			}
			const s = Math.min(d, a.speed * dt) / d;
			a.x += dx * s;
			a.y += dy * s;
			if (Math.abs(dx) > 1) a.dir = dx > 0 ? 1 : -1;
			return true;
		}

		function shadow(x: number, y: number, w: number) {
			g.fillStyle = 'rgb(20 30 40 / 0.22)';
			g.beginPath();
			g.ellipse(x, y, w, w * 0.32, 0, 0, 7);
			g.fill();
		}
		function thing(id: Thing, cx: number, foot: number, t: number, still: boolean) {
			const im = pic(`/nm/benda/${id}.webp`), b = BENDA[id];
			if (!im) return;
			const f = b.n > 1 && !still ? Math.floor(t / 320 + cx) % b.n : 0;
			g.drawImage(im, f * b.w, 0, b.w, b.h, Math.round(cx - b.w / 2), Math.round(foot - b.h), b.w, b.h);
		}
		function person(a: Actor, id: string, moving: boolean) {
			const im = pic(`/nm/jalan/${id}.webp`);
			if (!im) return;
			const up = moving && Math.abs(a.ty - a.y) > Math.abs(a.tx - a.x);
			const row = !moving ? 0 : up ? (a.ty < a.y ? 3 : 0) : a.dir > 0 ? 2 : 1;
			shadow(a.x, a.y - 1, 9);
			g.drawImage(im, (moving ? Math.floor(a.phase / 0.13) % 4 : 0) * 32, row * 48, 32, 48, Math.round(a.x - 16), Math.round(a.y - 46), 32, 48);
		}
		function bubble(text: string, x: number, y: number) {
			g.font = '10px Jersey, sans-serif';
			g.textBaseline = 'middle';
			g.textAlign = 'center';
			const w = Math.ceil(g.measureText(text).width) + 8;
			x = Math.max(cam + w / 2 + 2, Math.min(cam + vw - w / 2 - 2, x));
			y = Math.max(9, y);
			g.fillStyle = '#2b2d42';
			g.fillRect(x - w / 2 - 1, y - 7, w + 2, 14);
			g.fillRect(x - w / 2, y - 8, w, 16);
			g.fillStyle = '#fffdf4';
			g.fillRect(x - w / 2, y - 7, w, 14);
			g.fillStyle = '#2b2d42';
			g.fillText(text, x, y);
		}

		function draw(t: number) {
			if (dead) return;
			raf = requestAnimationFrame(draw);
			if (!seen || (last && t - last < 40)) return;
			const still = !app.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
			const dt = !last ? 0 : Math.min(0.15, (t - last) / 1000);
			last = t;
			if (!ground.length) {
				const tiles = pic('/nm/tile.webp');
				if (!tiles) return;
				paintGround(tiles);
			}

			// karakter pemain
			idle += dt;
			const moving = walk(me, still && !go && idle > 1 ? 0 : dt, () => {
				if (idle < 7 || still) return void (me.wait = 1);
				me.tx = Math.max(30, Math.min(W - 30, me.x + rnd(-170, 170)));
				me.ty = rnd(96, 118);
			});
			if (go && Math.hypot(me.tx - me.x, me.ty - me.y) < 2) {
				const href = go;
				go = null;
				sfx('open');
				if (href === '/tugas') me.say = 'Tidak ada tempat seperti rumah.';
				else void goto(href);
			}
			const want = Math.max(0, Math.min(W - vw, me.x - vw / 2));
			cam += (want - cam) * (last && dt ? Math.min(1, dt * 4) : 1);
			if (still) cam = want;

			g.setTransform(k, 0, 0, k, -Math.round(cam * k), 0);
			g.imageSmoothingEnabled = false;
			const beat = still ? 0 : Math.floor(t / 260) % 4;
			g.drawImage(ground[beat], 0, 0);

			const theme = TREES[app.settings.theme];
			TREE_AT.forEach(([x, y], i) => thing(theme[i % theme.length], x, y, t, still));
			for (const p of PLACES) thing(p.id, p.x + BENDA[p.id].w / 2, BASE, t, still);

			// makhluk pilihan
			for (const id of mons.keys()) if (!friends.some((f) => f.id === id)) mons.delete(id);
			friends.forEach((f, i) => {
				if (mons.has(f.id)) return;
				const m = app.monById(f.id);
				const x = me.x + rnd(-150, 150);
				if (m) mons.set(f.id, { ...me, mon: m, rare: f.rare, x: Math.max(30, Math.min(W - 30, x)), y: rnd(96, 128), tx: x, ty: 110, wait: rnd(0, 2), phase: i * 0.37, speed: rnd(14, 26), hit: 0, say: '' });
			});
			const list: { y: number; paint: () => void }[] = FRONT.map(([id, x, y]) => ({ y, paint: () => thing(id, x, y, t, still) }));
			for (const a of mons.values()) {
				a.rare = app.rare(a.mon!.id);
				walk(a, still ? 0 : dt, () => {
					// Lebih sering mendekat ke karaktermu supaya selalu terlihat.
					const near = Math.random() < 0.7 ? me.x : a.x;
					a.tx = Math.max(26, Math.min(W - 26, near + rnd(-150, 150)));
					a.ty = rnd(92, 129);
					if (Math.random() < 0.22) a.hit = 0.6;
				});
				list.push({
					y: a.y,
					paint: () => {
						const im = pic(sheetOf(a.mon!.id, a.rare));
						if (!im) return;
						const s = 0.625, f = a.hit > 0 ? 4 + (Math.floor((0.6 - a.hit) / 0.2) % 3) : still ? 0 : Math.floor(a.phase / 0.2) % 4;
						shadow(a.x, a.y - 1, 14);
						g.save();
						g.translate(Math.round(a.x), Math.round(a.y));
						if (a.dir > 0) g.scale(-1, 1); // aslinya menghadap ke kiri
						g.drawImage(im, f * 96, 0, 96, 96, -48 * s, -a.mon!.foot * s, 96 * s, 96 * s);
						g.restore();
						if (a.hit > 0) {
							const fx = pic(`/nm/efek/${a.mon!.elemen.toLowerCase()}.webp`);
							if (fx) g.drawImage(fx, Math.min(7, Math.floor((0.6 - a.hit) / 0.075)) * 64, 0, 64, 64, a.x + a.dir * 26 - 20, a.y - 42, 40, 40);
						}
					}
				});
			}
			for (const n of npcs) {
				const m = walk(n, still ? 0 : dt, () => {
					n.tx = Math.max(30, Math.min(W - 30, n.x + rnd(-90, 90)));
					n.ty = rnd(94, 116);
				});
				list.push({ y: n.y, paint: () => person(n, n.npc!, m) });
			}
			list.push({ y: me.y + 0.1, paint: () => person(me, ORANG[app.user.avatar]?.id ?? 'bima', moving) });
			for (const o of list.sort((a, b) => a.y - b.y)) o.paint();

			if (mark) {
				mark.t -= dt;
				g.strokeStyle = `rgb(255 253 244 / ${Math.max(0, mark.t * 1.6)})`;
				g.lineWidth = 1.5;
				g.beginPath();
				g.ellipse(mark.x, mark.y, 5 + (0.6 - mark.t) * 10, 2 + (0.6 - mark.t) * 4, 0, 0, 7);
				g.stroke();
				if (mark.t <= 0) mark = null;
			}

			// suasana sesuai jam
			const h = +app.now.time.slice(0, 2);
			const night = h >= 18 || h < 5;
			if (night) {
				g.fillStyle = 'rgb(18 22 84 / 0.42)';
				g.fillRect(cam, 0, vw + 1, H);
				g.globalCompositeOperation = 'lighter';
				const glow = (x: number, y: number, r: number) => { for (const s of [1, 0.66, 0.36]) { g.fillStyle = 'rgb(255 190 90 / 0.11)'; g.beginPath(); g.arc(x, y, r * s, 0, 7); g.fill(); } };
				for (const [id, x, y] of FRONT) if (id === 'lampu-taman') glow(x, y - 32, 30 + (still ? 0 : Math.sin(t / 300 + x)));
				for (const p of PLACES) glow(p.x + BENDA[p.id].w / 2, BASE - 16, 34);
				if (!still) for (let i = 0; i < 16; i++) { g.fillStyle = `rgb(220 255 140 / ${0.45 + 0.45 * Math.sin(t / 380 + i * 2)})`; g.fillRect(((i * 97 + t / 90) % W), 34 + ((i * 41) % 90) + Math.sin(t / 700 + i) * 5, 1.5, 1.5); }
				g.globalCompositeOperation = 'source-over';
			} else {
				if (h >= 16) { g.fillStyle = 'rgb(255 130 50 / 0.15)'; g.fillRect(cam, 0, vw + 1, H); }
				// bayangan awan lewat pelan
				if (!still) for (let i = 0; i < 4; i++) { g.fillStyle = 'rgb(20 40 60 / 0.09)'; g.beginPath(); g.ellipse(((t / 70 + i * 390) % (W + 260)) - 130, 40 + ((i * 47) % 70), 78, 20, 0, 0, 7); g.fill(); }
			}

			// papan nama hanya untuk bangunan yang sedang terlihat
			for (const p of PLACES) if (p.x + BENDA[p.id].w * 0.75 > cam && p.x + BENDA[p.id].w * 0.25 < cam + vw) bubble(p.label, p.x + BENDA[p.id].w / 2, Math.max(10, BASE - BENDA[p.id].h - 2));
			for (const a of [...mons.values(), me]) if (a.say) bubble(a.say, a.x, a.y - 58);
		}

		function tap(e: PointerEvent) {
			const r = node.getBoundingClientRect();
			const x = (e.clientX - r.left) / css + cam, y = (e.clientY - r.top) / css;
			idle = 0;
			go = null;
			const hit = [...mons.values()].sort((a, b) => b.y - a.y).find((a) => Math.abs(a.x - x) < 20 && y < a.y + 4 && y > a.y - 50);
			if (hit) {
				sfx('shake');
				hit.hit = 0.6;
				hit.wait = 1.6;
				hit.say = hit.mon!.nama;
				setTimeout(() => (hit.say = ''), 1900);
				return;
			}
			const place = PLACES.find((p) => x > p.x - 3 && x < p.x + BENDA[p.id].w + 3 && y < BASE + 3);
			sfx('tap');
			me.wait = 0;
			me.say = '';
			me.tx = place ? place.x + BENDA[place.id].w / 2 : Math.max(12, Math.min(W - 12, x));
			me.ty = place ? BASE + 4 : Math.max(92, Math.min(129, y + 4));
			mark = { x: me.tx, y: me.ty, t: 0.6 };
			if (place) go = place.href;
			if (place?.href === '/tugas') setTimeout(() => (me.say = ''), 5000);
		}

		const watch = new ResizeObserver(size);
		watch.observe(node.parentElement!);
		const eye = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
		eye.observe(node);
		node.addEventListener('pointerup', tap);
		size();
		raf = requestAnimationFrame(draw);
		return () => {
			dead = true;
			cancelAnimationFrame(raf);
			watch.disconnect();
			eye.disconnect();
		};
	}
</script>

<div class="village"><canvas {@attach run} aria-hidden="true"></canvas></div>

<style>
	.village { overflow: hidden; min-height: 198px; background: #72bd5f; }
	canvas { display: block; cursor: pointer; touch-action: manipulation; }
</style>
