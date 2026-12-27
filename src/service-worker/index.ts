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
const fresh = (path: string) => path.endsWith('.webmanifest') || /\/(icon-|maskable-|apple-touch-icon)/.test(path);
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

self.addEventListener('notificationclick', (e) => {
	e.notification.close();
	e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => void (await (list[0] ? list[0].focus() : self.clients.openWindow('/tugas')))));
});
