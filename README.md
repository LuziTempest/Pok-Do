# PokéDo

To-do list bergaya game pixel art 2D. Dibuat dengan SvelteKit 3, Svelte 5, dan Postgres.

## Menjalankan di komputer

Butuh Node.js 22.17 atau lebih baru.

```
npm install
npm run dev
```

`npm install` bisa menampilkan 1 peringatan keamanan pada paket `tar`. Paket itu hanya dipakai alat build Vercel, tidak ikut berjalan di aplikasi.

Buka http://localhost:5173. Tidak perlu memasang database: data disimpan di folder `.data`.

## Deploy ke Vercel

1. Unggah folder ini ke repositori GitHub, lalu impor di https://vercel.com/new
2. Di proyek Vercel, buka **Storage > Create Database > Neon** dan hubungkan. `DATABASE_URL` terisi otomatis.
3. Tekan **Redeploy**. Tabel dibuat sendiri saat pertama kali dibuka.

Data di komputer dan di Vercel terpisah.

## Memasang di HP

Buka alamat Vercel di HP. Android (Chrome): menu titik tiga > Tambahkan ke layar utama > Instal. iPhone (Safari): Bagikan > Tambahkan ke Layar Utama.

Tanpa internet, to-do tetap bisa dibuka dan dicentang. Centangan dikirim saat online lagi. Mode offline hanya aktif di versi yang sudah di-deploy, bukan di `npm run dev`.

## Google Spreadsheet

Ikuti `integrations/google-sheets/PANDUAN.md`.

## Cara status dihitung

| Keadaan | Status |
| --- | --- |
| Belum ada yang dicentang | Belum Mulai |
| Sebagian dicentang, misalnya 1/3 | On Progress |
| Semua dicentang, 3/3 | Done |
| Deadline lewat dan belum selesai | Terlewat |
| Dipilih manual | Batal, atau status lain |

- To-do tanpa deadline tetap di Hari Ini sampai selesai.
- Tugas berulang tanpa deadline menjadi Terlewat setelah harinya lewat.
- Yang selesai hari ini tetap tampil di Hari Ini, lalu pindah ke Sebelumnya besok.
- Mengubah tugas berulang berlaku mulai hari ini. Riwayatnya tidak ikut berubah.

## Makhluk

Ikon kategori menentukan makhluk yang muncul saat to-do dibuat. Makhluk tertangkap saat tugasnya selesai, dan tumbuh besar setelah 10 tugas. Daftarnya ada di `src/lib/creatures.ts`, dan koleksinya tampil di Profil serta berjalan di desa.

## Mengganti gambar

Semua gambar ada di `static/sprites`. Ganti dengan PNG bernama dan berukuran sama:

| File | Isi | Ukuran |
| --- | --- | --- |
| `logo.png` | Logo di header dan tab | 32x32 |
| `icon-192.png`, `icon-512.png` | Ikon aplikasi, latar transparan | 192x192, 512x512 |
| `maskable-192.png`, `maskable-512.png` | Ikon Android, latar penuh | 192x192, 512x512 |
| `apple-touch-icon.png` | Ikon iPhone | 180x180 |
| `orb.png` | Bola berputar, 8 kotak | 256x32 |
| `orb-crack.png` | Bola retak, 3 kotak | 96x32 |
| `thrower.png` | Pelempar, 6 gerakan untuk 6 karakter | 432x432 |
| `walkers.png` | Karakter berjalan: depan, belakang, samping, untuk 6 karakter | 162x156 |
| `creatures.png` | 8 makhluk: kecil dan besar, masing-masing 2 kotak | 160x320 |
| `house.png`, `pond.png`, `fence.png`, `plants.png` | Desa: rumah, kolam, pagar, semak dan bunga | 76x60, 62x22, 16x14, 48x14 |
| `dodo.png` | Maskot: 2 diam, senang, sedih | 128x32 |
| `avatars.png` | 6 karakter profil | 192x32 |
| `tree.png`, `cloud.png`, `tile.png` | Pohon, awan, ubin rumput | 32x44, 48x18, 32x32 |

`npm run sprites` membuat ulang semuanya dari `scripts/generate-sprites.py` dan menimpa gambar pengganti.

## Struktur

- `src/lib/engine.ts`: aturan status, pengelompokan, pengulangan, dan urutan
- `src/lib/store.svelte.ts`: data di sisi browser dan pengingat
- `src/lib/server`: database, login, validasi, dan spreadsheet
- `src/lib/components`: adegan pembuka, transisi, kartu, form, dan jam
- `src/routes`: halaman dan API

`npm test` menjalankan uji aturan, `npm run check` memeriksa tipe.

## Lisensi aset

Sprite dibuat khusus untuk proyek ini. Font Press Start 2P dan Jersey 10 berlisensi OFL. Ikon dari pixelarticons berlisensi MIT.
