# Aturan Bisnis JouFood

Versi 1.0 (Draft) · 20 Desember 2026 · Dokumen pendamping: *PRD JouFood*

Dokumen ini adalah acuan aturan yang diterapkan backend (Node.js + MySQL) dan ditampilkan di klien (Flutter dan Admin Web). Tanda **\[USULAN\]** berarti belum dikonfirmasi pemilik produk. Semua angka ambang disimpan di tabel `system_settings` agar bisa diubah admin tanpa mengubah kode. Waktu ditampilkan dalam WIB dan disimpan dalam UTC. Semua nominal berupa bilangan bulat Rupiah.

## Parameter Awal

| Parameter | Nilai awal |
| --- | --- |
| Batas COD | Total di bawah Rp100.000 |
| Radius maksimal antar | 10–15 km (pilihan toko) |
| Timer pembatalan COD/Pick-up | 30 detik |
| Batas bayar QRIS | 15 menit |
| Batas respons toko | 10 menit, pengingat di menit ke-5 **\[USULAN\]** |
| Pesanan aktif maksimal | Akun baru 2, akun lain 5 **\[USULAN\]** |
| Akun baru | Kurang dari 3 pesanan selesai **\[USULAN\]** |
| Cooldown | 24 jam setelah 3 pembatalan dalam 1 hari |
| Blacklist global | 3 laporan valid dari minimal 2 toko berbeda **\[USULAN\]** |
| Batas lapor | 24 jam setelah pesanan berstatus final **\[USULAN\]** |
| Auto-selesai | 3 jam setelah Diantar/Siap Diambil **\[USULAN\]** |
| Batas refund | 24 jam setelah pesanan ditolak/dibatalkan **\[USULAN\]** |
| OTP | 6 digit, berlaku 5 menit, maksimal 3 kali salah, kirim ulang jeda 60 detik maksimal 3 per jam **\[USULAN\]** |
| Kunci login | 15 menit setelah 5 kali gagal **\[USULAN\]** |
| Keputusan banding | Maksimal 3 hari kerja **\[USULAN\]** |

## BR-01 Jarak, Ongkir & Tipe Layanan

1. Pelanggan memilih **Delivery** atau **Pick-up** saat checkout.
2. Jarak Delivery dihitung garis lurus (rumus Haversine) dari pin pelanggan ke koordinat toko, dibulatkan ke atas 1 desimal. Perhitungan rute jalan di luar v1 **\[USULAN\]**.
3. Jika jarak melebihi radius maksimal toko, tombol pesan terkunci dengan keterangan “Di luar jangkauan pengantaran toko”.
4. Toko memilih satu skema ongkir: (a) Gratis Ongkir, (b) tarif per rentang jarak (mis. 1–2 km, 2–5 km), atau (c) kelipatan per 5 km. Rentang berlaku untuk jarak lebih dari batas bawah sampai dengan batas atas, tidak boleh tumpang tindih, dan harus menutup sampai radius maksimal. Sistem menolak penyimpanan bila ada celah.
5. Pick-up: ongkir Rp0 dan tanpa batas radius.
6. Lokasi antar diambil dari GPS saat checkout, boleh digeser dan diberi catatan patokan. Ongkir dihitung dari pin final. Setelah pesanan dibuat, alamat dan ongkir tidak bisa diubah.
7. **Total bayar = subtotal (menu + topping) + ongkir**, ditambah selisih unik QRIS bila berlaku (BR-02). Tidak ada biaya layanan platform di v1.

## BR-02 Pembayaran & QRIS

**A. Metode**

1. Metode: `COD / Bayar di Toko` dan `QRIS`. Pada Pick-up, COD berarti bayar tunai saat ambil.
2. COD hanya untuk total di bawah Rp100.000. Total Rp100.000 atau lebih otomatis QRIS. Batas dinilai pada total bayar.
3. Toko tanpa QRIS valid hanya melayani pesanan di bawah Rp100.000. Pelanggan melihat keterangan “Toko ini belum menerima QRIS”.

**B. QRIS statis milik toko**

4. Toko mengunggah foto QRIS statis miliknya sekali (boleh ganti atau hapus). QRIS harus berasal dari PJP berizin.
5. Validasi saat unggah: QR terbaca, CRC16 valid, tag 00 = `01`, tag 01 = `11` (statis). QR dinamis atau rusak ditolak dengan pesan jelas. Sistem menyimpan gambar asli dan string QR mentah.

**C. Nominal terkunci**

6. Saat checkout QRIS, backend membuat QRIS bernominal dari string toko: tag 01 menjadi `12`, tag 54 diisi total bayar, urutan tag tetap menaik, dan CRC16-CCITT di tag 63 dihitung ulang. Data merchant lain tidak diubah. Hasilnya dirender menjadi gambar QR di aplikasi pelanggan.
7. Mode per toko `qris_mode`: `DINAMIS_KONVERSI` (default) atau `STATIS_MANUAL` (cadangan). Admin mengalihkan toko ke `STATIS_MANUAL` jika QR hasil konversi terbukti ditolak. Pada mode ini aplikasi menampilkan QRIS asli, nominal besar yang harus diketik, tombol Salin nominal, dan **bukti bayar wajib** sebelum Saya Sudah Bayar aktif.
8. Bila dua pesanan QRIS aktif di toko yang sama punya total sama, pesanan kedua ditambah selisih unik 1–99 rupiah, ditampilkan jelas di rincian dan disimpan di kolom terpisah **\[USULAN\]**.
9. **Uji pilot sebelum rilis:** kombinasi aplikasi pembayar × PJP penerbit QRIS. Hasilnya menentukan mode awal tiap toko.

**D. Layar pembayaran pelanggan**

10. Menampilkan QR, total, hitung mundur 15 menit, tombol Simpan QRIS ke galeri (pelanggan memakai satu HP sehingga tidak bisa scan layar sendiri), Salin nominal, unggah bukti bayar (opsional pada `DINAMIS_KONVERSI`), dan Saya Sudah Bayar.

**E. Konfirmasi pembayaran**

11. Tanpa webhook, sistem **tidak pernah** mengubah status ke `DIPROSES` secara otomatis. Toko memeriksa mutasi di aplikasi PJP/bank miliknya, memastikan nominal sama persis, lalu menekan Konfirmasi Lunas & Terima.
12. Peringatan merah wajib tampil setiap kali sebelum tombol aktif: *“Jangan tekan ‘Konfirmasi Lunas & Terima’ sebelum dana benar-benar masuk di aplikasi GoPay Merchant / mutasi rekening Anda.”* Screenshot bukan bukti lunas. Tidak ada opsi “jangan tampilkan lagi”.
13. Bila dana tidak masuk atau nominal tidak sesuai, toko menolak dengan alasan “Dana belum masuk / nominal tidak sesuai”, dan boleh menghubungi pelanggan lewat WhatsApp.

**F. Biaya**

14. JouFood tidak memungut biaya apa pun. Biaya MDR QRIS (bila ada) mengikuti kebijakan Bank Indonesia dan PJP toko, ditanggung toko, dan tidak boleh dibebankan ke pelanggan.

## BR-03 Alur Checkout & Timer

1. **COD/Pick-up tunai:** setelah Buat Pesanan, status `DRAFT_TIMER_30S`. Pelanggan boleh membatalkan dalam 30 detik. Bila tidak, pesanan otomatis masuk ke toko (`MENUNGGU_KONFIRMASI`). Timer berjalan di server, jadi tetap jalan walau aplikasi ditutup.
2. **QRIS:** setelah Buat Pesanan, status `MENUNGGU_BAYAR_QRIS` selama 15 menit. Tombol Saya Sudah Bayar memindahkan pesanan ke `MENUNGGU_KONFIRMASI` dan mencatat `paid_claimed_at`. Lewat 15 menit tanpa klik: `DIBATALKAN` oleh sistem (alasan kedaluwarsa). Bila pelanggan terlanjur bayar setelah kedaluwarsa, ia mengajukan Laporkan Masalah Pesanan (BR-08).
3. Pesanan hanya bisa dibuat bila: akun terverifikasi OTP dan tidak ditangguhkan atau cooldown, toko Aktif dan sedang buka, semua menu aktif dan stok cukup, lokasi dalam radius (Delivery), dan batas pesanan aktif belum terlampaui. Semua dicek ulang di server saat Buat Pesanan.
4. Nama dan harga menu disimpan sebagai snapshot di item pesanan, sehingga perubahan menu tidak memengaruhi pesanan yang sudah dibuat.
5. Kode faktur unik berformat `JF-YYMMDD-NNNN` **\[USULAN\]**.
6. Saat menerima pesanan, toko memilih estimasi waktu (mis. 15/30/45/60 menit). Pelanggan melihat hitung mundurnya **\[USULAN\]**.

## BR-04 Manajemen Stok

1. Menu memakai stok harian (angka) atau selalu tersedia (tanpa batas), plus toggle aktif/nonaktif.
2. Stok `0` otomatis menjadi **Habis**: abu-abu dan tidak bisa diklik di aplikasi pelanggan.
3. Stok berkurang saat pesanan `DIPROSES`. Toko tidak bisa menerima pesanan bila stok kurang dari jumlah dipesan, lalu harus menolak (alasan menu habis) atau menambah stok.
4. Karena stok baru berkurang saat diproses, beberapa pelanggan bisa memesan stok terakhir bersamaan. Yang tidak terpenuhi ditolak toko (BR-08).
5. Stok harian kembali ke angka awal tiap pukul 00:00 WIB dan bisa diubah toko kapan saja **\[USULAN\]**. Stok dikembalikan bila pesanan `DIPROSES` dibatalkan toko.

## BR-05 Anti-Order Fiktif, Reputasi & Blacklist

1. **Bayar di depan:** order Rp100.000 atau lebih wajib QRIS.
2. **Verifikasi WhatsApp:** 1 nomor = 1 akun.
3. **Batas pesanan aktif:** akun baru maksimal 2, akun lain maksimal 5 **\[USULAN\]**. Pesanan aktif adalah status `DRAFT_TIMER_30S` sampai `DIANTAR`/`SIAP_DIAMBIL`.
4. **Cooldown 24 jam** bila pelanggan membatalkan 3 kali dalam 1 hari (00:00–23:59 WIB). Dihitung hanya pembatalan oleh pelanggan pada status `DRAFT_TIMER_30S`, `MENUNGGU_BAYAR_QRIS` (belum klaim bayar), dan `MENUNGGU_KONFIRMASI` (COD/Pick-up). Kedaluwarsa dan penolakan toko tidak dihitung. Selama cooldown pelanggan tidak bisa memesan dan melihat waktu berakhirnya.
5. **Peringatan mutasi:** lihat BR-02 poin 12.
6. **Badge reputasi anonim** di detail pesanan toko: `[Pengguna Baru]` (0 selesai dan 0 laporan valid), `[N Order Selesai]`, `⚠️ [N Gagal Ambil/Bayar]` (N = laporan valid). Dihitung global lintas toko. Nama dan nomor pelanggan bermasalah **tidak** disebarkan ke toko lain.
7. **Laporan oleh toko:** tombol Laporkan Pelanggan Iseng pada pesanan milik toko itu sendiri, maksimal 1 laporan per pesanan, dalam 24 jam setelah status final. Alasan: Gagal Ambil, Tidak Ada di Lokasi, Klaim Bayar Palsu (QRIS “sudah bayar” tetapi dana tidak masuk), atau Order Fiktif, ditambah catatan wajib.
8. **Validasi admin:** laporan berstatus Menunggu, lalu admin memutuskan Valid atau Ditolak. Hanya laporan Valid yang dihitung di badge dan blacklist.
9. **Blacklist global:** 3 laporan Valid dari minimal 2 toko berbeda memicu suspend akun dan nomor WhatsApp **\[USULAN\]**. Pelanggan tidak bisa memesan di toko mana pun dan nomornya tidak bisa dipakai mendaftar ulang. Aplikasi menampilkan alasan dan jalur banding.
10. **Peringatan dini:** pelanggan diberi tahu saat laporan Valid ke-1 dan ke-2 **\[USULAN\]**.
11. **Banding:** pelanggan mengajukan lewat aplikasi. Admin memutuskan maksimal 3 hari kerja **\[USULAN\]**. Bila diterima, laporan terkait dibatalkan dan akun dibuka. Semua keputusan tercatat.
12. **Penyalahgunaan oleh toko:** toko dengan 3 laporan atau lebih yang ditolak admin ditinjau dan dapat ditangguhkan **\[USULAN\]**.

## BR-06 Akun, OTP & Keamanan

1. Registrasi pelanggan: nama lengkap, email, nomor HP/WhatsApp, password. Registrasi toko: nama toko, alamat dan GPS, email, nomor WhatsApp, password. Email dan nomor unik. Nomor dinormalisasi ke format +62.
2. Password minimal 8 karakter dan disimpan sebagai hash (bcrypt atau argon2).
3. OTP WhatsApp: 6 digit, berlaku 5 menit, maksimal 3 kali salah, kirim ulang dengan jeda 60 detik dan maksimal 3 kali per jam. OTP lama gugur saat OTP baru terbit **\[USULAN\]**.
4. Akun atau toko yang belum terverifikasi OTP tidak bisa checkout atau menerima pesanan.
5. Ganti nomor (toko dan pelanggan) wajib OTP ulang ke nomor baru. Nomor lama berlaku sampai verifikasi berhasil.
6. Lupa password lewat OTP WhatsApp. Setelah password diganti, semua sesi lama dicabut **\[USULAN\]**.
7. Login gagal 5 kali mengunci akun 15 menit **\[USULAN\]**.
8. Toko baru berstatus `MENUNGGU_VERIFIKASI`: boleh melengkapi menu, tetapi belum tampil ke pelanggan dan belum bisa menerima pesanan sampai admin menyetujui (`AKTIF`).
9. Akun yang ditangguhkan tidak bisa membuat atau menerima pesanan baru. Pesanan yang sudah berjalan tetap dituntaskan **\[USULAN\]**.

## BR-07 Keranjang & Ketersediaan Menu

1. Satu keranjang hanya berisi menu dari 1 toko. Memilih menu toko lain memunculkan dialog konfirmasi: kosongkan keranjang dan ganti, atau batal.
2. Isi keranjang divalidasi ulang saat checkout (harga terbaru, stok, status aktif). Perubahan ditampilkan sebelum pelanggan melanjutkan.
3. Beranda hanya menampilkan toko `AKTIF`. Toko di luar radius tetap tampil untuk Pick-up, dengan Delivery terkunci. Toko tutup tampil dengan label Toko Tutup dan checkout terkunci.
4. Catatan pesanan maksimal 200 karakter.

## BR-08 Penerimaan, Penolakan, Pembatalan & Refund

**A. Batas respons toko**

1. Pesanan `MENUNGGU_KONFIRMASI` harus direspons toko dalam 10 menit, dengan pengingat di menit ke-5 **\[USULAN\]**. Lewat batas: `DIBATALKAN` oleh sistem (alasan toko tidak merespons) dan tercatat di profil toko.

**B. Penolakan**

2. Alasan wajib dipilih: menu/bahan habis, toko tutup, di luar jangkauan, dana belum masuk/nominal tidak sesuai, atau lainnya (teks). Alasan tampil ke pelanggan.

**C. Pembatalan**

3. Pelanggan boleh membatalkan pada `DRAFT_TIMER_30S`, `MENUNGGU_BAYAR_QRIS`, dan `MENUNGGU_KONFIRMASI` (COD/Pick-up). Setelah klaim bayar QRIS dan setelah `DIPROSES`, pelanggan tidak bisa membatalkan sendiri dan menghubungi toko lewat WhatsApp atau Laporkan Masalah Pesanan.
4. Toko boleh membatalkan pesanan `DIPROSES` hanya dalam keadaan darurat dengan alasan wajib. Stok dikembalikan dan kejadian dicatat.

**D. Refund (manual, karena tanpa payment gateway)**

5. Bila pesanan QRIS yang sudah klaim bayar berakhir `DITOLAK` atau `DIBATALKAN`, toko menyatakan dana sempat masuk atau tidak. Jika masuk: `refund_status = MENUNGGU_REFUND`. Jika tidak: `TIDAK_ADA_DANA`. Pembatalan sistem karena toko tidak merespons otomatis `MENUNGGU_REFUND` sampai toko menyatakan lain.
6. Toko wajib mengembalikan dana penuh (total bayar) lewat transfer atau e-wallet di luar aplikasi dalam 24 jam **\[USULAN\]**, lalu menekan Dana Sudah Dikembalikan (bukti opsional). Pelanggan diberi tahu dan bisa menyatakan belum menerima.
7. Refund yang lewat 24 jam muncul di antrean admin. Admin menghubungi toko dan dapat menangguhkannya.

**E. Keluhan pesanan**

8. Pelanggan dapat menekan Laporkan Masalah Pesanan pada pesanan 7 hari terakhir. Kategori: refund belum diterima, sudah bayar tetapi tidak diakui, pesanan tidak sesuai atau tidak datang, lainnya. Admin menangani lewat WhatsApp/telepon dengan status Baru, Diproses, Selesai **\[USULAN\]**.

**F. Penyelesaian**

9. `SELESAI` terjadi saat pelanggan menekan Pesanan Diterima atau toko menekan Selesai, atau otomatis 3 jam setelah `DIANTAR`/`SIAP_DIAMBIL` tanpa aksi **\[USULAN\]**. COD dianggap lunas saat `SELESAI`.
10. Toko menandai `GAGAL_DIAMBIL` bila pelanggan tidak ada, tidak mengambil, atau menolak membayar. Status ini final, stok tidak kembali, dan membuka hak lapor (BR-05).

## BR-09 Operasional Toko

1. Jadwal otomatis ON: status buka/tutup mengikuti jam harian, dan toggle manual menimpa hingga jadwal berikutnya. Jadwal OFF: hanya toggle manual yang berlaku **\[USULAN\]**. Jam tutup lewat tengah malam didukung (mis. 18:00–02:00).
2. Toko tutup: pelanggan tidak bisa checkout. Pesanan yang sudah masuk tetap diproses, atau ditolak dengan alasan toko tutup.
3. Radius maksimal dipilih toko dalam rentang 10–15 km. Perubahan radius, tarif, dan menu tidak memengaruhi pesanan yang sudah dibuat.
4. Laporan penjualan hanya menghitung pesanan `SELESAI`, dipisah Tunai vs QRIS, periode harian, mingguan, dan bulanan (WIB). Ongkir ditampilkan terpisah dari penjualan menu **\[USULAN\]**.

## BR-10 Admin Platform & Moderasi

1. Peran: **Super Admin** (kelola admin dan parameter) dan **Admin** (verifikasi, moderasi, keluhan) **\[USULAN\]**.
2. Verifikasi toko memeriksa kelengkapan data, kewajaran lokasi, QRIS valid, dan nomor WhatsApp aktif. Keputusan setuju atau tolak (alasan wajib).
3. Setiap aksi admin (verifikasi, suspend, validasi laporan, banding, ubah parameter, ganti `qris_mode`) masuk audit log: siapa, kapan, apa, sebelum dan sesudah.
4. Admin tidak memegang dana, tidak mengubah isi pesanan, dan tidak melihat password.
5. Toko dapat ditangguhkan karena refund tertunda berulang, laporan palsu, penolakan berlebihan, atau dugaan kecurangan. Toko diberi tahu alasannya.

## BR-11 Notifikasi

| Peristiwa | Penerima | Kanal |
| --- | --- | --- |
| Pesanan masuk (`MENUNGGU_KONFIRMASI`) | Toko | Push bersuara dan di dalam aplikasi |
| Pengingat belum direspons (menit ke-5) | Toko | Push |
| Pesanan diterima, ditolak, diantar/siap diambil, selesai, dibatalkan | Pelanggan | Push |
| Pesanan dibatalkan sistem karena tidak direspons | Toko dan pelanggan | Push |
| Refund menunggu dan sudah dikembalikan | Toko dan pelanggan | Push |
| Laporan valid ke-1/ke-2, blacklist, hasil banding | Pelanggan | Push dan di dalam aplikasi |
| Toko disetujui, ditolak, ditangguhkan | Toko | Push |
| Pendaftar toko baru, keluhan, refund tertunda, laporan menunggu | Admin | Panel Admin Web |

OTP hanya dikirim lewat WhatsApp. Suara notifikasi toko mengikuti volume perangkat dan memakai kanal Android berprioritas tinggi.

## BR-12 Privasi & Data (UU PDP)

1. Pengguna menyetujui Syarat & Ketentuan dan Kebijakan Privasi saat registrasi, termasuk pemrosesan reputasi dan blacklist global.
2. Data dibatasi seperlunya: tidak menyimpan KTP. Lokasi pelanggan hanya diambil saat checkout dan disimpan pada pesanan.
3. Toko hanya melihat nama, nomor WhatsApp, dan alamat pelanggan untuk pesanan miliknya. Chat WhatsApp hanya untuk pesanan berjalan. Setelah status final, nomor disamarkan (mis. 0812\*\*\*\*789) di riwayat toko.
4. Badge reputasi hanya berupa angka ringkas tanpa identitas.
5. QRIS toko, bukti bayar, dan foto tidak dapat diakses publik.
6. Pelanggan dapat meminta koreksi data lewat admin. Data transaksi dan blacklist boleh disimpan untuk pencegahan penipuan sesuai Kebijakan Privasi. Syarat & Ketentuan dan Kebijakan Privasi sebaiknya ditinjau ahli hukum sebelum rilis.

## Matriks Status Pesanan

| Status | Arti | Pemicu | Status berikutnya |
| --- | --- | --- | --- |
| `DRAFT_TIMER_30S` | Jeda 30 detik COD/Pick-up | Pelanggan | `MENUNGGU_KONFIRMASI` (otomatis), `DIBATALKAN` (pelanggan) |
| `MENUNGGU_BAYAR_QRIS` | Menunggu bayar, maksimal 15 menit | Pelanggan | `MENUNGGU_KONFIRMASI` (Saya Sudah Bayar), `DIBATALKAN` (pelanggan/kedaluwarsa) |
| `MENUNGGU_KONFIRMASI` | Masuk HP toko, QRIS menunggu cek mutasi, maksimal 10 menit | Sistem/Pelanggan | `DIPROSES`, `DITOLAK`, `DIBATALKAN` (pelanggan COD/Pick-up atau sistem) |
| `DIPROSES` | Diterima dan dimasak, QRIS terkonfirmasi lunas, stok berkurang | Toko | `DIANTAR`, `SIAP_DIAMBIL`, `DIBATALKAN` (toko, darurat) |
| `DIANTAR` | Sedang diantar karyawan toko | Toko | `SELESAI`, `GAGAL_DIAMBIL` |
| `SIAP_DIAMBIL` | Siap diambil pembeli | Toko | `SELESAI`, `GAGAL_DIAMBIL` |
| `SELESAI` | Final, masuk laporan penjualan dan riwayat | Pelanggan/Toko/Sistem | - |
| `DITOLAK` | Final, alasan wajib | Toko | - |
| `DIBATALKAN` | Final, `dibatalkan_oleh` = pelanggan/toko/sistem plus alasan | Pelanggan/Toko/Sistem | - |
| `GAGAL_DIAMBIL` | Final, pelanggan tidak ada atau tidak mengambil | Toko | - |

`refund_status` dicatat terpisah: `TIDAK_PERLU`, `MENUNGGU_REFUND`, `SUDAH_DIREFUND`, `TIDAK_ADA_DANA`.

## Lampiran: Entitas Database (MySQL, tingkat tinggi)

InnoDB, `utf8mb4`, waktu UTC, uang dalam integer Rupiah.

- `users`: id, nama, email, no\_wa, password\_hash, is\_verified, status\_akun, jumlah\_order\_selesai, jumlah\_laporan\_valid, cooldown\_until
- `merchants`: id, nama\_toko, alamat, lat, lng, no\_wa, email, password\_hash, is\_verified, status\_toko, is\_open\_manual, auto\_schedule\_enabled, jam\_buka, jam\_tutup, max\_radius\_km, ongkir\_mode, tarif\_kelipatan, qris\_image\_url, qris\_raw\_string, qris\_mode
- `merchant_shipping_rates`: id, merchant\_id, min\_km, max\_km, tarif\_ongkir
- `admins`: id, nama, email, password\_hash, role, is\_active
- `menus`: id, merchant\_id, nama, kategori, harga, deskripsi, foto\_url, stok\_harian, stok\_awal, is\_stok\_unlimited, is\_active
- `menu_toppings`: id, menu\_id, nama\_topping, harga\_tambahan
- `orders`: id, faktur\_code, user\_id, merchant\_id, tipe\_layanan, metode\_bayar, subtotal, ongkir, kode\_unik, total\_bayar, alamat\_kirim, lat\_kirim, lng\_kirim, catatan, status, dibatalkan\_oleh, alasan\_status, qris\_dynamic\_string, bukti\_bayar\_url, paid\_claimed\_at, expires\_at, estimasi\_menit, refund\_status, refunded\_at, created\_at
- `order_items`: id, order\_id, menu\_id, nama\_menu\_snapshot, harga\_snapshot, qty, catatan\_topping, subtotal\_item
- `order_status_logs`: id, order\_id, status\_lama, status\_baru, aktor\_tipe, aktor\_id, catatan, created\_at
- `fraud_reports`: id, order\_id, merchant\_id, user\_id, alasan, catatan, status\_validasi, validated\_by, validated\_at, created\_at
- `appeals`: id, user\_id, pesan, status, decided\_by, decided\_at
- `order_complaints`: id, order\_id, user\_id, kategori, pesan, status, handled\_by, catatan\_admin, created\_at
- `otp_codes`: id, no\_wa, tujuan, kode\_hash, expires\_at, attempts, used\_at
- `device_tokens`: id, owner\_tipe, owner\_id, fcm\_token, platform, updated\_at
- `blacklist_numbers`: no\_wa, alasan, created\_at
- `system_settings`: kunci, nilai, updated\_by, updated\_at
- `audit_logs`: id, admin\_id, aksi, target\_tipe, target\_id, data\_sebelum, data\_sesudah, created\_at

Indeks penting: `orders(status, merchant_id, created_at)`, `orders(user_id, created_at)`, `menus(merchant_id)`, `merchants(lat, lng)`.
