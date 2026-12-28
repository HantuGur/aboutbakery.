# AboutBakery

**AboutBakery membantu pemilik toko roti memutuskan produk mana yang perlu dipromosikan sebelum toko tutup.** Aplikasi ini menghubungkan stok, kasir, dan laporan penjualan dengan Rona AI. Pemilik bisa melihat data yang diperiksa Rona, menilai usulannya, lalu memantau hasilnya di kasir.

Contohnya, hujan deras membuat pembeli berkurang saat rak masih penuh. Pemilik menetapkan batas diskon 15%. Rona memeriksa produk yang berisiko tersisa, mengusulkan promo, lalu meminta persetujuan. Jika penjualan tetap sepi, Rona mengevaluasi promo tersebut dan dapat mengusulkan strategi lain.

> Jalankan perintah npm dari direktori utama repositori yang berisi `package.json`.

## Akses dan kredensial demo

Gunakan **Rona Bakery · Toko demo** untuk mencoba data sintetis. Dalam pengembangan lokal, gunakan tombol **Masuk** jika diminta. Mode pengembangan menyediakan identitas uji tanpa kata sandi. Kunci RelayRouter disiapkan oleh pengelola server untuk fitur AI. Pengunjung tidak perlu memasukkan kunci ke antarmuka aplikasi.

Di versi daring, mode tamu bersifat sementara. Akses fitur model memerlukan sesi terautentikasi yang diizinkan server. Repositori ini tidak memuat akun bersama, kata sandi, atau kunci penyedia.

## Mulai di Windows

Siapkan **Node.js 24** dengan npm. Untuk menjalankan Rona, siapkan koneksi internet dan API key RelayRouter yang memiliki akses ke model yang digunakan aplikasi.

1. Klon repositori atau ekstrak ZIP, lalu buka PowerShell di folder yang berisi `package.json`.
2. Masuk ke folder aplikasi dan pasang dependensi.

   ```powershell
   npm ci
   ```

3. Setelah instalasi berhasil, buat file konfigurasi jika belum ada.

   ```powershell
   if (-not (Test-Path .dev.vars)) {
       Copy-Item .dev.vars.example .dev.vars
   }
   notepad .dev.vars
   ```

4. Ganti teks contoh setelah tanda `=` dengan API key milikmu, lalu simpan.

   ```dotenv
   RELAYROUTER_API_KEY=isi_key_di_sini
   ```

5. Jalankan aplikasi.

   ```powershell
   npm run dev
   ```

6. Buka alamat yang muncul di terminal, biasanya [http://127.0.0.1:5173](http://127.0.0.1:5173). Biarkan terminal terbuka. Tekan **Ctrl+C** untuk menghentikan server.

**Sudah punya proyek sebelumnya?** Hentikan server dan cadangkan folder proyek. Gabungkan isi folder utama repositori yang baru ke folder lama. Pertahankan `.dev.vars` dan `.wrangler` agar pengaturan dan data lokal tetap tersedia. Jika dependensi tidak berubah, cukup jalankan `npm run dev` lagi.

## Demo Rona AI

Untuk melihat satu keputusan dari awal sampai akhir, buka **Demo** dan pilih salah satu dari 11 kasus bakery. Untuk memperlihatkan cara Rona menyesuaikan keputusan berdasarkan hasil penjualan, pilih **Demo Shift Sore**.

### Skenario video · Hujan menjelang tutup

| Langkah | Yang dilakukan pemilik | Yang perlu disorot di layar |
| --- | --- | --- |
| 1. Tunjukkan masalah | Pilih cuaca hujan, tambah stok Cinnamon Roll, lalu tetapkan batas diskon 15%. | Perubahan perkiraan jumlah produk yang berisiko tersisa. |
| 2. Beri tugas | Tekan **Mulai pemantauan**. | Fungsi yang dipilih Rona, data yang diperiksa, dan alasan usulannya. |
| 3. Tinjau keputusan | Bandingkan harga awal dengan harga usulan. Setujui lewat pop-up jika sesuai. | Harga di kasir simulasi berubah setelah persetujuan. |
| 4. Uji respons Rona | Tekan **+30 menit** sebelum menyimulasikan pembelian. | Rona mengevaluasi hasil penjualan. Ia bisa mempertahankan promo, mengubah diskon, atau mengusulkan paket. |
| 5. Periksa hasil | Tinjau usulan baru jika muncul, lalu tekan **Simulasikan pembelian**. | Bandingkan stok, omzet, dan laba kotor sebelum dan sesudah transaksi. |
| 6. Simpan bukti | Tekan **Akhiri simulasi** lalu **Unduh ringkasan CSV** sebelum keluar. | Tunjukkan keputusan yang diambil dan hasil penjualan selama shift. |

Gunakan **Jeda** saat menjelaskan. Selama pemantauan aktif, setiap 25 detik memajukan waktu simulasi 30 menit. Satu shift mengizinkan maksimal tiga tugas API berbayar, termasuk percobaan ulang. Respons model bisa berbeda pada setiap demo.

**Data simulasi terpisah dari toko.** Lab Bakery menggunakan data sintetis. Transaksi di dalam shift tidak masuk ke laporan toko dan tidak ada pesan yang dikirim ke pelanggan. Hasil simulasi tidak membuktikan penghematan pada toko nyata.

## Cara kerja Rona

Rona menggunakan *function calling*. Model memilih fungsi yang tersedia untuk tugas tersebut. Aplikasi menjalankan fungsi, mengembalikan hasilnya ke model, lalu memvalidasi usulan sebelum perubahan diterapkan.

| Peran | Tanggung jawab |
| --- | --- |
| Rona AI | Memahami perintah, memilih pemeriksaan, menafsirkan hasil, dan mengusulkan tindakan. |
| Aplikasi | Membaca data, menghitung prediksi, memeriksa batas harga, mencatat persetujuan, dan memperbarui kasir. |
| Pemilik | Menentukan batas diskon, menyetujui atau menolak perubahan harga, dan menghentikan promo. |

Contoh fungsi yang tersedia meliputi `lookup_site` untuk mencari informasi aplikasi, `plan_production` untuk merencanakan produksi, dan `evaluate_offer` untuk mengevaluasi promo. Saat layanan model gagal, alur AI berhenti dan menampilkan kendala. Perhitungan kasir dan laporan tetap ditangani aplikasi.

### Pastikan model benar-benar merespons

1. Buka **Rona AI → Memori & API** dan aktifkan **Izinkan Rona untuk sesi ini**.
2. Catat jumlah respons dan token. Di **Beri Rona tugas**, ketik *Cari semua roti yang stoknya di bawah 15*.
3. Buka **Stok barang** dari jawaban Rona. Produk dengan tepat 15 unit harus dikecualikan. Pilih **Tampilkan semua** untuk menghapus filter.
4. Perbarui status di **Memori & API**. Cocokkan waktu permintaan dan pemakaian token dengan **Request logs** di RelayRouter. Sembunyikan kunci dan informasi akun saat merekam.

## Operasional toko

- **Beranda** menampilkan prioritas dan risiko stok menjelang tutup. Analisis otomatis dapat diaktifkan melalui **Memori & API** dan memakai kuota model.
- **Stok barang** menampilkan jumlah, kategori, harga, serta tanggal kedaluwarsa produk.
- **Kasir dan Transaksi** mencatat pembayaran tunai atau simulasi QRIS. Setelah transaksi dikonfirmasi, stok berkurang dan penjualan tercatat.
- **Laporan** merangkum omzet, laba kotor, dan laba bersih per periode. Gunakan **Catat biaya** untuk memasukkan sewa, gaji, dan pengeluaran lain di luar modal produk.

> **QRIS hanya untuk simulasi.** Kode QR berisi teks dan tidak memindahkan uang. Berbeda dengan Demo Shift Sore, konfirmasi QRIS di menu Kasir tetap mencatat transaksi dan mengubah stok toko aktif. Gunakan toko demo saat merekam.

Laba bersih dihitung dari laba kotor dikurangi biaya usaha yang tercatat. Jika biaya belum lengkap, angka laba bersih masih sementara. Jangan masukkan lagi modal produk yang sudah diperhitungkan dalam laba kotor.

## Konfigurasi dan biaya

| Variabel server | Penggunaan |
| --- | --- |
| `RELAYROUTER_API_KEY` | Kunci untuk menjalankan fitur model melalui RelayRouter. |
| `RONA_OPERATOR_ID` | Membatasi pengguna yang boleh memakai kuota model. Atur sebelum memberikan akses publik. |
| `RONA_UNLIMITED` | Opsional. Nilai `1` menonaktifkan batas harian aplikasi di localhost. Biaya penyedia dan batas tiga tugas per shift tetap berlaku. |

Secara default, aplikasi membatasi penggunaan hingga 10 tugas per akun dan 30 tugas per situs per hari WIB. Satu tugas dapat menghasilkan beberapa panggilan model. Periksa tagihan aktual di RelayRouter.

- Simpan kunci lokal hanya di `.dev.vars`. Mulai ulang server setelah mengubah konfigurasi. Jangan unggah file ini ke Git atau menyertakannya dalam ZIP. Ganti kunci yang pernah terlihat dalam tangkapan layar.
- Pertanyaan dan ringkasan data yang relevan dapat dikirim ke RelayRouter. Hindari memasukkan data pribadi pelanggan.
- Untuk penerapan daring, siapkan Worker, autentikasi, Cloudflare D1, migrasi database, dan rahasia server. Menjalankan server lokal saja tidak mengaktifkan pemeriksaan terjadwal. Lihat [SCHEDULER.md](./SCHEDULER.md) untuk pemicu resmi promo yang telah diizinkan.

## Kendala umum

| Pesan atau gejala | Cara mengatasi |
| --- | --- |
| `Missing script: "dev"` | Pastikan terminal berada di folder utama repositori. Jalankan `npm run` dan cek apakah `dev` tercantum. |
| `EBUSY` atau `ERR_MODULE_NOT_FOUND` | Hentikan server proyek, tutup proses yang mengunci folder, lalu ulangi `npm ci`. Tunggu sampai berhasil sebelum menjalankan server. |
| `Another vinext dev server is already running` | Buka alamat yang ditampilkan jika direktori proyek sesuai. Untuk memuat konfigurasi baru, hentikan server lama dengan **Ctrl+C** di terminal asal. |
| Koneksi penyimpanan gagal | Buka URL dari terminal, periksa log server, dan pastikan instalasi selesai. Hindari membuka aplikasi lewat Live Server atau file HTML langsung. |
| Rona belum merespons | Periksa izin sesi, konfigurasi kunci, akses model, sisa kuota aplikasi, dan saldo penyedia. |

## Pengembangan dan pengujian

Antarmuka dibangun dengan React 19.2.6, TypeScript 5.9.3, dan Vinext 1.0.0-beta.5. Backend menggunakan Cloudflare Workers, D1, dan Drizzle. Konfigurasi model berada di `app/api/rona/brain.ts`, sedangkan koneksi RelayRouter berada di `app/api/rona/transport.ts`.

Jalankan dari folder utama repositori dengan Node.js 24.

```powershell
node verify.mjs
node verify-questions.mjs
node verify-retail.mjs
node verify-shift.mjs
node verify-openai.mjs
npx tsc --noEmit
npm run build
```

Pengujian otomatis menggunakan respons tiruan untuk menguji integrasi tanpa biaya API. Koneksi penyedia perlu diverifikasi secara terpisah dengan kunci aktif.

## Lisensi dan atribusi

Repositori ini belum menetapkan lisensi penggunaan ulang untuk kode aplikasi. Komponen pihak ketiga mengikuti lisensinya masing-masing. Lihat [daftar lisensi](licenses/) serta pemberitahuan lisensi di `vendor/` dan `scripts/vite/`.

Proyek mengadaptasi templat Vinext untuk kebutuhan toko roti. Penyesuaian mencakup antarmuka kasir, simulasi stok, integrasi Rona, dan persetujuan pemilik. Penggunaan AI mencakup bantuan pembuatan kode, desain, ilustrasi, pengujian, dan dokumentasi.

Proyek juga menggunakan Recharts, Lucide, Papa Parse, fflate, Inter, Fraunces, dan Plus Jakarta Sans. Pertahankan berkas lisensi dependensi saat mendistribusikan proyek.
