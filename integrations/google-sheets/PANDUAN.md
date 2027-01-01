# Menghubungkan PokéDo ke Google Spreadsheet

Hasil akhirnya dua lembar: **Tugas** (semua to-do beserta status dan progres) dan **Ringkasan** (jumlah per status untuk tiap pengguna). Arahnya satu jalan, dari PokéDo ke spreadsheet. Perubahan yang diketik di lembar Tugas akan tertimpa saat sinkronisasi berikutnya.

1. Buat spreadsheet baru di https://sheets.new
2. Buka **Extensions > Apps Script**. Hapus isi editornya, lalu tempel seluruh isi `Code.gs`.
3. Ganti `GANTI_DENGAN_KATA_RAHASIA_PANJANG` dengan kata rahasia buatan Anda sendiri, minimal 20 huruf acak.
4. Klik **Deploy > New deployment**, pilih jenis **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Setujui izinnya, lalu salin URL yang berakhiran `/exec`.
6. Isi dua variabel ini di file `.env` (komputer) atau di **Settings > Environment Variables** (Vercel):

   ```
   SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/xxxx/exec
   SHEETS_WEBHOOK_SECRET=kata rahasia dari langkah 3
   ```

7. Jalankan ulang `npm run dev`, atau deploy ulang di Vercel. Tekan **Kirim sekarang** di Pengaturan untuk mencoba.

"Anyone" diperlukan supaya server PokéDo bisa mengirim data. Tanpa kata rahasia yang cocok, kiriman ditolak. Spreadsheet-nya sendiri tetap privat.

Setelah mengubah `Code.gs`, pilih **Deploy > Manage deployments > Edit > New version** supaya perubahannya berlaku.

## Pengingat ke HP

Supaya notifikasi muncul tepat waktu walau PokéDo ditutup, Apps Script yang sama dipakai sebagai jam pengingat. Spreadsheet harus sudah tersambung lebih dulu.

1. Buka Apps Script, lalu ganti isinya dengan `Code.gs` terbaru. Isi kembali `SECRET` dengan kata rahasia Anda, dan pastikan `APP_URL` benar.
2. **Deploy > Manage deployments > Edit > Version: New version > Deploy.** URL-nya tidak berubah.
3. Di bilah atas editor, pilih fungsi **pasangPengingat**, tekan **Run**, lalu setujui izinnya. Cukup sekali.
4. Di HP, buka PokéDo > **Pengaturan > Pengingat**, nyalakan **Notifikasi di perangkat ini**, lalu tekan **Kirim percobaan**.

Di iPhone, notifikasi hanya tersedia setelah PokéDo dipasang ke layar utama (iOS 16.4 atau lebih baru).

Untuk berhenti: buka **Triggers** (ikon jam) di Apps Script, lalu hapus `cekPengingat`.
