# Pemeriksaan Rona AI untuk tugas terjadwal

Gunakan akses pemilik pada proyek Sites yang ditautkan. Tujuan rutinnya hanya memicu satu pemeriksaan untuk promo yang sudah mendapat izin. Server memilih akun yang jatuh tempo sendiri. Jangan membaca tabel toko, mengirim pesan, mengubah jadwal atau menerbitkan ulang situs.

1. Ambil URL publik yang aktif dari get_site. Gunakan hanya origin HTTPS resmi proyek tersebut, dengan path /api/rona-clock. Pastikan GET berhasil. Hasilnya hanya waktu pemeriksaan terakhir dalam milidetik.
2. Lewat Sites read_database_overview pastikan binding DB dan tabel rona_clock tersedia. Dengan read_database_table_rows baca hanya baris pertama tabel tersebut, limit 1 offset 0. Gunakan structuredContent.rows[0].ticket di memori sebagai tiket sekali pakai. Jangan mencetak baris, menampilkan tiket, menyimpannya di file, atau memasukkannya ke perintah shell.
3. Dalam panggilan alat yang sama, teruskan tiket secara privat lewat stdin ke klien HTTP, misalnya skrip scripts/rona-pulse.mjs dari revisi ini yang dimulai dengan URL origin sebagai satu-satunya argumen dan tty tersembunyi. Alternatif tanpa checkout adalah POST kosong ke URL pada langkah 1 dengan header x-rona-ticket berisi nilai tiket dari memori. Jangan ikuti redirect. Tidak ada parameter, data toko, cookie atau identitas pengunjung yang dikirim.
4. Pastikan completed pada balasan POST cocok dengan GET baru dan failures bernilai nol. Jika respons terputus dan waktu GET sudah maju, jangan ulangi. Jika akses ditolak, jangan mencoba kredensial lain. Laporkan gangguan tanpa rahasia bila pemeriksaan gagal. Bila sukses, tidak perlu mengirim notifikasi. Eksekusi berikutnya memeriksa kembali pekerjaan yang masih jatuh tempo.

Setiap POST yang diterima mengganti tiket. Pemeriksaan ganda tidak menerapkan promo dua kali. Akses tabel ini terbatas pada pemilik proyek yang berwenang. Tugas tidak memerlukan kredensial Gemini.
