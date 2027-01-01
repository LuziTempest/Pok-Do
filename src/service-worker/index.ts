/**
 * Membuat PokéDo bisa dibuka tanpa internet dan menampilkan notifikasi pengingat.
 * Data to-do tidak disimpan di sini, melainkan di #lib/offline.ts.
 */
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { self } from '$app/service-worker';

const FILES = `pokedo-files-${version}`;
/** Halaman terakhir; ikut dihapus saat keluar akun (lihat #lib/offline.ts) */
const PAGES = 'pokedo-pages';
/** Gambar makhluk disimpan saat pertama kali tampil, supaya pemasangan tetap ringan. */
const ART = 'pokedo-gambar-1';
const SHELL = '/tugas';
const APP = ['/tugas', '/kalender', '/makhluk', '/profil', '/pengaturan'];
const lazy = (path: string) => path.includes('/nm/makhluk/') || path.includes('/nm/langka/');
/** Daftar dan gambar ikon selalu diambil dari server, supaya pemasangan memakai ikon terbaru. */
const fresh = (path: string) => path.endsWith('.webmanifest') || /\/(icon-|badge|maskable-|apple-touch-icon)/.test(path);
const files = [...immutable, ...assets].map((f) => new URL(f.path, self.location.origin + '/').pathname).filter((p) => !lazy(p) && !fresh(p));

self.addEventListener('install', (e) => {
	// Versi baru langsung dipakai, tidak menunggu semua jendela PokéDo ditutup.
	e.waitUntil(caches.open(FILES).then((c) => c.addAll(files)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
	e.waitUntil(
		(async () => {
			for (const key of await caches.keys()) if (key !== FILES && key !== PAGES && key !== ART) await caches.delete(key);
			await self.clients.claim();
		})()
	);
});

async function openPage(request: Request, path: string) {
	try {
		// Sinyal lemah: setelah 6 detik pakai halaman yang tersimpan.
		return await Promise.race([fetch(request), new Promise<never>((_, no) => setTimeout(() => no(new Error('lambat')), 6000))]);
	} catch {
		const shell = await caches.match(SHELL, { ignoreVary: true });
		if (shell && APP.includes(path)) return shell;
		if (shell && path === '/') return Response.redirect(SHELL);
		// Belum ada yang tersimpan, jadi tunggu jaringan sampai selesai.
		return fetch(request).catch(
			() =>
				new Response('<!doctype html><html lang="id"><meta name="viewport" content="width=device-width"><title>PokéDo</title><body style="font:18px sans-serif;padding:32px;text-align:center"><h1>Kamu sedang offline</h1><p>Sambungkan internet, lalu buka PokéDo lagi.</p>', {
					status: 503,
					headers: { 'content-type': 'text/html; charset=utf-8' }
				})
		);
	}
}

self.addEventListener('fetch', (e) => {
	if (e.request.method !== 'GET') return;
	const url = new URL(e.request.url);
	if (url.origin !== self.location.origin) return;
	if (e.request.mode === 'navigate') return e.respondWith(openPage(e.request, url.pathname));
	if (lazy(url.pathname)) {
		return e.respondWith(
			caches.open(ART).then(async (cache) => {
				const hit = await cache.match(url.pathname, { ignoreVary: true });
				if (hit) return hit;
				const res = await fetch(e.request);
				if (res.ok) await cache.put(url.pathname, res.clone());
				return res;
			})
		);
	}
	// ignoreVary: permintaan modul membawa header Origin, sedangkan salinan di cache tidak.
	if (files.includes(url.pathname) || url.pathname.includes('/immutable/')) {
		e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit ?? fetch(e.request)));
	}
});

interface Message {
	title: string;
	body: string;
	tag: string;
	url: string;
	todo?: { id: string; occ: string; ids: string[] };
}

self.addEventListener('push', (e) => {
	let m: Message = { title: 'PokéDo', body: 'Ada pengingat untukmu.', tag: 'pokedo', url: '/tugas' };
	try {
		m = { ...m, ...e.data?.json() };
	} catch {
		/* pakai pesan umum */
	}
	const options: NotificationOptions & { renotify?: boolean; vibrate?: number[]; actions?: { action: string; title: string }[] } = {
		body: m.body, tag: m.tag, renotify: true, icon: '/nm/icon-192.png', badge: '/nm/badge.png', vibrate: [180, 90, 180], lang: 'id', data: m,
		requireInteraction: Boolean(m.todo), actions: m.todo ? [{ action: 'selesai', title: 'Selesai' }, { action: 'buka', title: 'Buka' }] : []
	};
	e.waitUntil(self.registration.showNotification(m.title, options));
});

const two = (n: number) => String(n).padStart(2, '0');
async function finish(t: NonNullable<Message['todo']>) {
	const d = new Date();
	const send = (path: string, method: string, data: unknown) => fetch(path, { method, headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(data) });
	const res = await send(`/api/todos/${t.id}/state`, 'PUT', { occ: t.occ, done: t.ids, status: null, completedAt: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}` });
	if (!res.ok) throw new Error('gagal');
	for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage('muat-ulang');
	await send('/api/sync', 'POST', {}).catch(() => {});
}
async function open(url: string) {
	const [w] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
	await (w ? w.focus() : self.clients.openWindow(url));
}

self.addEventListener('notificationclick', (e) => {
	e.notification.close();
	const m = (e.notification.data ?? {}) as Partial<Message>;
	// Bila gagal menandai selesai (misalnya offline), buka aplikasinya.
	e.waitUntil(e.action === 'selesai' && m.todo ? finish(m.todo).catch(() => open('/tugas')) : open(m.url ?? '/tugas'));
});
