# PRD JouFood

Versi 1.0 (Draft) · 20 Desember 2026 · Dokumen pendamping: *Aturan Bisnis JouFood*

Tanda **\[USULAN\]** berarti belum dikonfirmasi pemilik produk dan boleh diubah. Hal tanpa tanda sudah disepakati dalam diskusi.

## 1. Ringkasan Produk

**JouFood** adalah platform pemesanan makanan dan minuman lokal tanpa kurir pihak ketiga (*driverless*) untuk UMKM. Studi kasus awal: Kecamatan Sijunjung. Pesanan diantar karyawan toko sendiri (*Store Delivery*) atau diambil pembeli (*Pick-up*).

| Komponen | Teknologi | Pengguna |
| --- | --- | --- |
| JouFood Customer | Flutter (mobile) | Pelanggan |
| JouFood Merchant | Flutter (mobile) | Toko/UMKM |
| JouFood Admin | React.js(website) | Admin platform |
| Backend API | Node.js, REST API | Melayani ketiga klien |
| Database | MySQL | - |

- **Area layanan:** lokal, radius pengantaran 10–15 km sesuai pengaturan masing-masing toko.
- **Pembayaran:** platform tidak memegang uang. Pelanggan membayar langsung ke toko, tunai (COD/bayar di toko) atau QRIS milik toko.
- **Model bisnis v1:** gratis, tanpa komisi dan tanpa biaya layanan.

## 2. Problem Statement

*Masih asumsi. Validasi lewat wawancara 5–10 toko di Sijunjung sebelum dokumen dikunci.*

UMKM kuliner di Sijunjung diasumsikan menerima pesanan secara manual lewat WhatsApp, telepon, atau datang langsung. Akibatnya pesanan mudah terlewat atau salah catat, toko tidak punya rekap penjualan yang rapi, dan pelanggan tidak bisa melihat menu, stok, dan status pesanan dengan jelas. Platform pesan-antar besar bergantung pada kurir pihak ketiga dan komisi, sehingga belum tentu menjangkau atau cocok untuk UMKM kecil di kota kecil. Di sisi lain, pesanan fiktif dan pembeli yang tidak mengambil pesanan merugikan toko, sementara UMKM tidak punya alat untuk menyaringnya.

JouFood menjawab masalah itu dengan aplikasi pesan-antar yang ringan: toko memakai karyawan sendiri, pesanan tercatat otomatis, pembayaran QRIS langsung ke toko, dan ada aturan anti-order fiktif.

## 3. Goals

| Jenis | Tujuan | Metrik | Target \[USULAN\] |
| --- | --- | --- | --- |
| Bisnis | Membuktikan layanan jalan di satu kecamatan | Toko aktif (min. 1 pesanan selesai per minggu) | 10 toko dalam 3 bulan setelah rilis |
| Bisnis | Membangun basis pelanggan awal | Pelanggan terverifikasi OTP | 300 akun dalam 3 bulan |
| Bisnis | Pesanan harian konsisten | Pesanan selesai per hari | 30 per hari pada bulan ke-3 |
| Pengguna (pelanggan) | Memesan dengan cepat | Median waktu dari membuka menu sampai Buat Pesanan | Kurang dari 2 menit |
| Pengguna (toko) | Pesanan tidak terlewat | Median waktu toko merespons pesanan masuk | Kurang dari 3 menit |
| Produk | Pesanan berhasil diselesaikan | Pesanan selesai dibanding pesanan masuk | 85% atau lebih |
| Produk | Menekan pesanan fiktif | Pesanan berstatus gagal ambil/bayar | Kurang dari 5% |
| Produk | Toko bertahan | Toko aktif bulan ke-1 yang masih aktif bulan ke-2 | 70% atau lebih |
| Biaya | Operasional hemat | Biaya per transaksi untuk platform | Rp0 (tanpa payment gateway, peta gratis) |

## 4. Target User

| Peran | Profil (asumsi) | Kebutuhan utama |
| --- | --- | --- |
| **Toko (pengguna utama)** | Pemilik atau karyawan UMKM kuliner: warung makan, kedai minuman, penjual camilan. Terbiasa WhatsApp, memakai Android kelas menengah ke bawah, sinyal kadang lemah. | Aplikasi sederhana saat sibuk, notifikasi pesanan jelas dan bersuara, rekap penjualan otomatis, perlindungan dari order fiktif. |
| **Pelanggan** | Warga Sijunjung usia sekitar 17–45 tahun (pelajar, pekerja, ibu rumah tangga), pengguna Android dan WhatsApp aktif. | Menemukan menu toko terdekat, memesan cepat, tahu total biaya dan status pesanan, membayar dengan mudah. |
| **Admin platform** | Tim JouFood, 1–3 orang. | Memverifikasi toko, memoderasi laporan, menangani keluhan, memantau statistik. |

## 5. User Stories

Format: *Sebagai \[peran\], saya ingin \[aksi\], agar \[manfaat\].*

### 5.1 Pelanggan

- **US-C-01** Sebagai pelanggan, saya ingin mendaftar dengan verifikasi OTP WhatsApp, agar akun saya aman dan toko percaya pesanan saya nyata.
- **US-C-02** Sebagai pelanggan, saya ingin melihat menu dari toko terdekat dengan lokasi saya, agar pesanan cepat sampai dan ongkirnya murah.
- **US-C-03** Sebagai pelanggan, saya ingin mencari dan memfilter menu per kategori, agar cepat menemukan yang saya mau.
- **US-C-04** Sebagai pelanggan, saya ingin memilih topping dan jumlah, agar pesanan sesuai selera.
- **US-C-05** Sebagai pelanggan, saya ingin memilih diantar atau ambil di toko, agar bisa menyesuaikan dengan kondisi saya.
- **US-C-06** Sebagai pelanggan, saya ingin melihat total (subtotal + ongkir) sebelum memesan, agar tahu biaya pasti.
- **US-C-07** Sebagai pelanggan, saya ingin membayar QRIS dengan nominal yang sudah terisi otomatis, agar tidak salah ketik.
- **US-C-08** Sebagai pelanggan, saya ingin membatalkan pesanan COD dalam 30 detik, agar bisa memperbaiki salah pesan.
- **US-C-09** Sebagai pelanggan, saya ingin memantau status dan estimasi waktu pesanan, agar tahu kapan makanan tiba.
- **US-C-10** Sebagai pelanggan, saya ingin melihat riwayat pesanan dengan yang terbaru di atas, agar mudah memesan ulang atau mengecek faktur.
- **US-C-11** Sebagai pelanggan, saya ingin menggeser pin lokasi dan memberi catatan patokan, agar pengantar menemukan rumah saya.
- **US-C-12** Sebagai pelanggan, saya ingin melaporkan masalah pesanan, agar ada pihak yang membantu bila uang belum kembali atau pesanan tidak datang.

### 5.2 Toko

- **US-M-01** Sebagai toko, saya ingin mendaftar dengan lokasi GPS dan verifikasi OTP, agar toko saya terdaftar resmi.
- **US-M-02** Sebagai toko, saya ingin mengelola menu (foto, harga, kategori, topping), agar etalase selalu terbaru.
- **US-M-03** Sebagai toko, saya ingin mengatur stok harian atau selalu tersedia, agar pelanggan tidak memesan menu yang habis.
- **US-M-04** Sebagai toko, saya ingin notifikasi bersuara untuk pesanan masuk, agar tidak ada pesanan terlewat.
- **US-M-05** Sebagai toko, saya ingin melihat badge reputasi pelanggan, agar waspada pada pesanan mencurigakan.
- **US-M-06** Sebagai toko, saya ingin menghubungi pelanggan lewat WhatsApp dari detail pesanan, agar bisa konfirmasi cepat.
- **US-M-07** Sebagai toko, saya ingin mengunggah QRIS sekali saja, agar pelanggan membayar langsung ke rekening saya.
- **US-M-08** Sebagai toko, saya ingin diingatkan mengecek mutasi sebelum konfirmasi lunas, agar tidak tertipu bukti bayar palsu.
- **US-M-09** Sebagai toko, saya ingin menerima atau menolak pesanan dengan alasan, agar pelanggan paham kondisinya.
- **US-M-10** Sebagai toko, saya ingin mengatur radius, tarif ongkir, atau gratis ongkir, agar sesuai kemampuan toko.
- **US-M-11** Sebagai toko, saya ingin mengatur jam buka otomatis dan tutup manual, agar tidak menerima pesanan saat tidak siap.
- **US-M-12** Sebagai toko, saya ingin melaporkan pelanggan iseng, agar kerugian saya tidak terulang di toko lain.
- **US-M-13** Sebagai toko, saya ingin melihat laporan penjualan harian, mingguan, dan bulanan (tunai vs QRIS), agar tahu omzet tanpa mencatat manual.

### 5.3 Admin

- **US-A-01** Sebagai admin, saya ingin memverifikasi toko baru sebelum tampil, agar pelanggan terlindungi dari toko palsu.
- **US-A-02** Sebagai admin, saya ingin meninjau laporan pelanggan iseng dan memutuskan valid atau tidak, agar blacklist adil.
- **US-A-03** Sebagai admin, saya ingin memproses banding dan membuka blokir, agar pelanggan yang salah tandai punya jalan keluar.
- **US-A-04** Sebagai admin, saya ingin menangani keluhan pesanan dan refund yang tertunda, agar pelanggan terlindungi walau tanpa payment gateway.
- **US-A-05** Sebagai admin, saya ingin menangguhkan toko bermasalah, agar kualitas layanan terjaga.
- **US-A-06** Sebagai admin, saya ingin melihat statistik platform, agar bisa mengukur pencapaian Goals.
- **US-A-07** Sebagai admin, saya ingin mengubah parameter aturan (batas COD, timer) tanpa mengubah kode **\[USULAN\]**, agar penyesuaian cepat.

## 6. Functional Requirements

Aturan rinci (angka, kondisi, alur status) ada di dokumen *Aturan Bisnis JouFood* dan dirujuk dengan kode BR.

### 6.1 JouFood Customer

**Autentikasi & Onboarding**

- **FR-C-01** Registrasi: nama lengkap, email, nomor HP/WhatsApp, password, dan persetujuan Syarat & Ketentuan serta Kebijakan Privasi (BR-06, BR-12).
- **FR-C-02** Verifikasi OTP WhatsApp, 1 nomor = 1 akun. Akun belum terverifikasi tidak bisa checkout.
- **FR-C-03** Login email dan password. Lupa password lewat OTP WhatsApp **\[USULAN\]**.

**Navbar (kiri ke kanan): Beranda · Pesanan · Riwayat · Pengaturan**

*Beranda*

- **FR-C-10** Kolom pencarian dan filter kategori menu.
- **FR-C-11** Daftar menu otomatis diurutkan berdasarkan toko terdekat (GPS perangkat). Kartu menu: foto, nama, kategori, harga, jarak toko, label Habis atau Toko Tutup.
- **FR-C-12** Detail menu: deskripsi, pilihan topping, jumlah, catatan.
- **FR-C-13** Keranjang hanya berisi menu dari 1 toko. Memilih toko lain memunculkan dialog konfirmasi ganti keranjang (BR-07).
- **FR-C-14** Checkout: pilih Delivery atau Pick-up, lokasi antar (GPS, geser pin, catatan patokan), rincian subtotal, ongkir, dan total, serta metode bayar sesuai aturan. Tombol terkunci bila di luar jangkauan atau toko tutup (BR-01).
- **FR-C-15** Bayar COD/di toko: timer pembatalan 30 detik (BR-03).
- **FR-C-16** Bayar QRIS: QRIS bernominal, hitung mundur 15 menit, tombol Simpan QRIS ke galeri, Salin nominal, unggah bukti bayar, dan Saya Sudah Bayar (BR-02).

*Pesanan (Aktif)*

- **FR-C-20** Rincian pesanan berjalan: menu dan topping, jumlah, total, lokasi antar, metode bayar, tipe layanan, status, dan estimasi waktu.
- **FR-C-21** Batalkan pesanan sesuai aturan (BR-08).
- **FR-C-22** Tombol Pesanan Diterima untuk menyelesaikan pesanan.
- **FR-C-23** Laporkan Masalah Pesanan (BR-08).

*Riwayat*

- **FR-C-30** Faktur pesanan selesai, dibatalkan, ditolak, atau gagal diambil, urut dari terbaru ke terlama, dengan detail faktur.

*Pengaturan*

- **FR-C-40** Edit profil: nama, email, password. Ganti nomor WhatsApp wajib OTP ulang.
- **FR-C-41** Alamat pengiriman otomatis dari GPS perangkat, dengan opsi geser pin dan catatan patokan.
- **FR-C-42** Notifikasi push status pesanan (BR-11).
- **FR-C-43** Ajukan banding bila akun diblokir. Tombol Keluar (Logout).

### 6.2 JouFood Merchant

**Autentikasi & Onboarding**

- **FR-M-01** Registrasi: nama toko, alamat beserta titik koordinat GPS (pin peta), email, nomor HP/WhatsApp, password, dan persetujuan S&K.
- **FR-M-02** Verifikasi OTP WhatsApp ke nomor toko sebelum akun dapat dipakai.
- **FR-M-03** Status toko: Menunggu Verifikasi, Aktif, Ditolak, Ditangguhkan. Toko hanya tampil ke pelanggan dan menerima pesanan setelah Aktif **\[USULAN\]** (BR-06, BR-10).
- **FR-M-04** Login email dan password. Lupa password lewat OTP **\[USULAN\]**.

**Navbar (kiri ke kanan): Beranda · Pesanan · Kelola Menu · Pengaturan**

*Beranda*

- **FR-M-10** Ringkasan penjualan harian, mingguan, bulanan, grafik tren, dan pemisahan pemasukan Tunai vs QRIS (BR-09).

*Pesanan*

- **FR-M-20** Daftar pesanan dengan filter status: Perlu Konfirmasi, Diproses, Diantar/Siap Ambil, Selesai, Ditolak/Batal.
- **FR-M-21** Notifikasi real-time bersuara untuk pesanan masuk, tetap berbunyi saat aplikasi di latar belakang atau tertutup (push, **\[USULAN\]** FCM). Volume mengikuti pengaturan perangkat.
- **FR-M-22** Detail pesanan: menu dan topping, catatan, tipe layanan, alamat dan pin pelanggan, metode bayar, total, dan badge reputasi pelanggan (`[Pengguna Baru]`, `[N Order Selesai]`, `⚠️ [N Gagal Ambil/Bayar]`).
- **FR-M-23** Tombol pintas Chat WhatsApp pelanggan, hanya untuk pesanan yang sedang berjalan.
- **FR-M-24** Aksi pesanan: Terima (dengan estimasi waktu), Tolak (alasan wajib), Konfirmasi Lunas & Terima (QRIS), Tandai Diantar/Siap Diambil, Tandai Selesai, Tandai Gagal Diambil.
- **FR-M-25** Peringatan merah wajib khusus QRIS sebelum tombol konfirmasi: *“Jangan tekan ‘Konfirmasi Lunas & Terima’ sebelum dana benar-benar masuk di aplikasi GoPay Merchant / mutasi rekening Anda.”*
- **FR-M-26** Tombol Laporkan Pelanggan Iseng pada pesanan yang memenuhi syarat (BR-05).
- **FR-M-27** Daftar refund yang harus diselesaikan dan tombol Dana Sudah Dikembalikan (BR-08).

*Kelola Menu*

- **FR-M-30** CRUD menu: foto, nama, kategori (Makanan, Minuman, Camilan, dll.), harga, deskripsi (opsional), topping tambahan beserta harga (opsional).
- **FR-M-31** Manajemen stok: stok harian (angka) atau selalu tersedia, plus toggle aktif/nonaktif (BR-04).

*Pengaturan*

- **FR-M-40** Status toko: toggle manual Buka/Tutup. Bila tutup, pelanggan tidak bisa checkout.
- **FR-M-41** Jam operasional otomatis (jam buka dan tutup) dengan toggle On/Off.
- **FR-M-42** Radius maksimal antar 10–15 km dan skema ongkir: rentang jarak, kelipatan per 5 km, atau Gratis Ongkir (BR-01).
- **FR-M-43** QRIS: unggah foto QRIS statis (sekali), ganti, atau hapus. Sistem memvalidasi otomatis (BR-02).
- **FR-M-44** Profil toko: nama, alamat/pin peta, nomor HP (wajib OTP ulang bila diganti), password. Tombol Keluar (Logout).

### 6.3 JouFood Admin (Website)

- **FR-A-01** Login admin dengan email dan password. Peran Super Admin dan Admin **\[USULAN\]**.
- **FR-A-02** Dashboard: jumlah toko aktif, pelanggan, pesanan per hari/minggu/bulan, persentase pesanan selesai, antrean yang perlu ditangani.
- **FR-A-03** Verifikasi toko: lihat data dan QRIS pendaftar, setujui, tolak (alasan wajib), tangguhkan, atau aktifkan kembali. Ubah `qris_mode` per toko.
- **FR-A-04** Daftar pelanggan: cari, lihat status dan riwayat pelanggaran, suspend atau buka blokir.
- **FR-A-05** Moderasi laporan pelanggan iseng: lihat detail pesanan dan alasan, putuskan Valid atau Ditolak. Ambang blacklist dihitung otomatis.
- **FR-A-06** Banding: terima, putuskan, dan buka blokir.
- **FR-A-07** Keluhan pesanan dan refund tertunda: daftar, catatan penanganan, ubah status, dan tangguhkan toko bila perlu.
- **FR-A-08** Pantau pesanan (hanya baca) dan cari berdasarkan kode faktur.
- **FR-A-09** Pengaturan parameter aturan di `system_settings` **\[USULAN\]**.
- **FR-A-10** Audit log seluruh aksi admin.

### 6.4 Backend & Sistem

- **FR-S-01** REST API Node.js dengan autentikasi JWT dan otorisasi per peran (pelanggan, toko, admin).
- **FR-S-02** Integrasi layanan OTP WhatsApp (penyedia belum ditentukan).
- **FR-S-03** Validasi QRIS statis dan pembuatan QRIS bernominal (BR-02).
- **FR-S-04** Penjadwal di sisi server untuk semua timer: 30 detik, kedaluwarsa QRIS 15 menit, batas respons toko, auto-selesai, cooldown. Timer tidak bergantung pada HP pengguna.
- **FR-S-05** Push notification (**\[USULAN\]** FCM) dan pembaruan real-time saat aplikasi terbuka (WebSocket atau polling).
- **FR-S-06** Perhitungan jarak (garis lurus) dan ongkir.
- **FR-S-07** Penyimpanan gambar (foto menu, QRIS, bukti bayar) dengan kompresi dan batas ukuran.
- **FR-S-08** Pencatatan riwayat status pesanan dan audit aksi admin.

## 7. Non-Functional Requirements

| Kategori | Kebutuhan | Target \[USULAN\] |
| --- | --- | --- |
| Performa | Halaman utama aplikasi tampil cepat, daftar menu dipaginasi | Kurang dari 3 detik di 4G. API p95 kurang dari 800 ms |
| Koneksi lemah | Foto dikompres dan memakai thumbnail, ada cache menu, retry otomatis, pesan error jelas | Unggahan maks ±300 KB |
| Keandalan | Server stabil, proses Node.js dijaga (PM2/Docker), backup MySQL berkala | Uptime 99% per bulan. Backup harian, simpan 7 hari |
| Keamanan | HTTPS, password di-hash (bcrypt/argon2), JWT dengan refresh, rate limit login dan OTP, validasi input di server, akses data per peran, file QRIS dan bukti bayar tidak publik | Wajib sebelum rilis |
| Privasi | Sesuai UU PDP: persetujuan eksplisit, data minimal, nomor pelanggan disamarkan setelah pesanan selesai (BR-12) | Wajib sebelum rilis |
| Kompatibilitas | Android 8.0 (API 26) ke atas. iOS belum jadi target rilis v1. Admin web di Chrome, Edge, Firefox terbaru | - |
| Kegunaan | Bahasa Indonesia, teks dan tombol jelas, aksi terima pesanan maksimal 2 ketukan dari notifikasi | - |
| Skalabilitas | Satu server cukup untuk v1, indeks database pada status, merchant\_id, created\_at | 50 toko, 1.000 pesanan per hari |
| Biaya | Tanpa payment gateway, peta gratis (**OpenStreetMap**), biaya OTP ditekan | Rp0 per transaksi |
| Observabilitas | Log terstruktur, pelacakan error, riwayat status pesanan, audit log, migrasi database terversi | - |

## 8. Scope

### In-Scope (Versi 1.0)

- Dua aplikasi Flutter (Customer, Merchant), Admin Web, Backend Node.js, dan database MySQL.
- Registrasi, OTP WhatsApp, login, dan lupa password.
- Katalog menu, pencarian, keranjang satu toko, checkout Delivery dan Pick-up.
- Ongkir per jarak, radius 10–15 km, dan gratis ongkir.
- Pembayaran COD dan QRIS (QRIS statis milik toko, nominal dikunci sistem, mode cadangan statis manual).
- Manajemen pesanan end-to-end dengan timer, estimasi waktu, dan refund manual yang tercatat.
- Stok, jam operasional, dan laporan penjualan toko.
- Anti-order fiktif: batas pesanan aktif, cooldown, badge reputasi, laporan, blacklist global, banding.
- Push notification, verifikasi toko, moderasi, dan penanganan keluhan lewat Admin Web.

### Out-of-Scope (Ditunda)

- Payment gateway, API PJP, dan verifikasi pembayaran otomatis (webhook).
- Refund otomatis.
- Kurir pihak ketiga dan pelacakan GPS driver secara live.
- Rating dan ulasan.
- Promo, voucher, dan poin loyalitas.
- Chat dalam aplikasi (hanya pintasan WhatsApp).
- Metode bayar selain COD dan QRIS.
- Multi-kota atau pengaturan wilayah, dan multi-bahasa.
- Versi web untuk pelanggan atau toko, serta rilis iOS **\[USULAN\]**.
- Pre-order atau pesanan terjadwal, integrasi POS, dan faktur pajak.

### Asumsi & Ketergantungan

- Toko memiliki QRIS statis dari PJP berizin, HP Android, dan koneksi internet.
- Pelanggan mengaktifkan GPS dan memiliki WhatsApp aktif.
- Penyedia OTP WhatsApp tersedia dengan biaya terjangkau.

## 9. Risiko & Keputusan Terbuka

### Risiko Utama

| Risiko | Mitigasi |
| --- | --- |
| QRIS bernominal hasil konversi ditolak aplikasi pembayar atau dinilai abu-abu secara regulasi | Uji pilot lintas aplikasi dan PJP, mode cadangan `qris_mode`, tanyakan ke PJP toko |
| Pembayaran tidak otomatis, toko salah konfirmasi | Peringatan merah wajib, toko cek mutasi, bukti bayar |
| Dana menggantung saat toko menolak atau tidak merespons | Batas respons toko, refund wajib tercatat, keluhan ke admin |
| Notifikasi suara tidak bunyi saat aplikasi tertutup | Push prioritas tinggi, panduan pengaturan baterai di perangkat |
| Penyalahgunaan laporan atau blacklist | Validasi admin, ambang minimal 2 toko berbeda, jalur banding |
| Adopsi awal rendah | Pilot 10 toko dengan pendampingan onboarding |

### Keputusan Terbuka

| No | Keputusan | Usulan | Status |
| --- | --- | --- | --- |
| 1 | Penyedia OTP WhatsApp dan anggaran | Pilih penyedia terjangkau, cadangan SMS/email | Terbuka |
| 2 | Peta dan GPS | OpenStreetMap (gratis) | Terbuka |
| 3 | Hosting dan anggaran bulanan | VPS tunggal dengan Docker/PM2 | Terbuka |
| 4 | Framework Admin Web | Ditentukan sesuai kemampuan tim | Terbuka |
| 5 | Rilis iOS | Tidak di v1 | Terbuka |
| 6 | Batas respons toko | 10 menit | Menunggu konfirmasi |
| 7 | Timeline dan jumlah tim | Belum ada data | Terbuka |
| 8 | Wawancara 5–10 toko untuk validasi masalah | Dilakukan sebelum desain final | Terbuka |
| 9 | Hasil uji pilot QRIS (aplikasi × PJP) | Tabel hasil uji | Menunggu uji |
