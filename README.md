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

- To-do tanpa deadline menjadi Terlewat saat hari berganti. Kalau deadline-nya di hari lain, ia menunggu sampai deadline itu.
- To-do terlewat bisa dipindahkan ke hari ini lewat tombol di kartunya.
- Notifikasi pengingat ke HP: lihat bagian akhir `integrations/google-sheets/PANDUAN.md`.
- Yang selesai hari ini tetap tampil di Hari Ini, lalu pindah ke Sebelumnya besok.
- Mengubah tugas berulang berlaku mulai hari ini. Riwayatnya tidak ikut berubah.

## Makhluk

Semua gambar berasal dari paket **Nusamakhluk** (46 makhluk, 8 karakter, kristal, item, bangunan, alam, dan efek).

- Tiap to-do memunculkan satu makhluk. Elemennya mengikuti ikon kategori, atau pilih sendiri di form.
- Makhluk tertangkap saat to-do selesai. Tangkap makhluk yang sama 5 kali untuk membuka warna langka.
- Tiap tanggal di kalender dijaga makhluk yang berbeda dalam satu bulan.
- Halaman Makhluk mengatur siapa yang tampil di desa, maksimal 8.
- Di desa, ketuk tanah untuk berjalan, bangunan untuk masuk, dan makhluk untuk menyapa.

## Mengganti gambar

Gambar siap pakai ada di `static/nm`. Untuk membuat ulang dari paket aslinya:

```
pip install pillow
python scripts/build-assets.py path/ke/nusamakhluk
```

Aturan elemen, kristal, dan latar ada di `src/lib/makhluk.ts`.

## Struktur

- `src/lib/engine.ts`: aturan status, pengelompokan, pengulangan, dan urutan
- `src/lib/store.svelte.ts`: data di sisi browser dan pengingat
- `src/lib/server`: database, login, validasi, dan spreadsheet
- `src/lib/components`: adegan pembuka, transisi, kartu, form, dan jam
- `src/routes`: halaman dan API

`npm test` menjalankan uji aturan, `npm run check` memeriksa tipe.

## Lisensi aset

Gambar berasal dari paket Nusamakhluk yang disediakan pemilik proyek. Font Press Start 2P dan Jersey 10 berlisensi OFL. Ikon dari pixelarticons berlisensi MIT.
