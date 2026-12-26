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
