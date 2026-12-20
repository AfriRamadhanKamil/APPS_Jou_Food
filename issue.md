# Panduan & Tahapan Implementasi Backend API (Node.js) — JouFood

> **Fokus Dokumen:** Dokumen ini **khusus membahas perancangan dan implementasi Backend REST API (Node.js + Express + TypeScript + Prisma + MySQL)** berdasarkan:
> 1. [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (v1.0 Draft · 20 Desember 2026)
> 2. [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (v1.0 Draft · 20 Desember 2026)
> 3. [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md)
>
> Disusun bertahap agar **junior programmer** maupun **model AI yang lebih kecil/murah** dapat membangun layanan backend yang terstruktur, cepat, non-blocking, aman, dan siap produksi.

---

## 0. Konteks, Kondisi Kode Saat Ini, & Penyelarasan Aturan

### 0.1 Audit Kondisi Repositori Saat Ini (Baca Sebelum Mulai)

1. **Komponen yang Sudah Tersedia (Jangan Dibangun Ulang dari Nol):**
   - **Database Schema & Repositories:** `backend/prisma/schema.prisma` (20 tabel JouFood v1.0) serta 7 file repository di `backend/src/repositories/` (`merchantQuery`, `orderCreate`, `orderQuery`, `orderTransition`, `moderation`, `reportQuery`, `schedulerQuery`) sudah ada.
   - **Fondasi Auth & Middleware Dasar:** `backend/src/modules/auth/` (sudah ter-mount di `/api/v1/auth` dalam `backend/src/app.ts`), `backend/src/middlewares/auth.ts` (`authenticate`, `authorizeRoles`, `requireVerifiedAccount`, `requireActiveCustomer`, `requireActiveMerchant`), `validate.ts`, `rateLimiter.ts`, `correlationId.ts`, `errorHandler.ts`, `utils/response.ts`, `utils/errors.ts`, dan `config/` (`db.ts`, `env.ts`, `firebase.ts`, `settings.ts`) sudah tersedia.
2. **Celah Teknis pada Fondasi Saat Ini yang Wajib Diperbaiki di Tahap Awal (`BE-01`–`BE-02`):**
   - `backend/src/app.ts` mengekspos **seluruh** folder `uploads/` lewat `express.static(...)` secara publik, padahal `PRD` §7 & `BR-12.5` mewajibkan **file QRIS toko dan bukti bayar tidak boleh diakses publik**.
   - `backend/src/middlewares/correlationId.ts` belum terhubung ke `pinoHttp({ genReqId })`, dan `errorHandler.ts` belum mencatat detail error internal `500` ke logger dengan `request_id`.
   - File di `backend/src/repositories/` masih melempar `new Error("...")` biasa (yang diubah menjadi `500 Internal Server Error` oleh `errorHandler`) alih-alih `AppError` (`400`/`403`/`409`/`422`), dan query Haversine di `merchantQuery.repository.ts` belum meng-clamp argumen `ACOS(...)` (`LEAST(1.0, GREATEST(-1.0, ...))`).
   - `backend/src/server.ts` belum menjalankan background scheduler (`node-cron`) maupun membersihkannya saat graceful shutdown.
3. **Modul yang Masih Kosong & Menjadi Fokus Utama Roadmap Ini:**
   - `backend/src/modules/uploads/` (upload + kompresi + akses privat QRIS/bukti bayar)
   - `backend/src/modules/devices/` (registrasi FCM token)
   - `backend/src/modules/public/` (katalog menu terdekat, toko, kategori, profil/keluhan/banding pelanggan)
   - `backend/src/modules/merchant/` (profil toko, jam operasional, radius/ongkir, QRIS statis, menu/stok, laporan)
   - `backend/src/modules/orders/` (preview cart, checkout COD/QRIS, tracking, cancel, aksi toko, refund, fraud report)
   - `backend/src/modules/admin/` (statistik dashboard, verifikasi toko, moderasi fraud/banding/keluhan/refund, system settings, audit logs)
   - `backend/src/services/` (`qris.service.ts`, `notification.service.ts`, `realtime.service.ts`, `storage.service.ts`) & `backend/src/jobs/` (cron timer & reset stok).
4. **Batas Scope Dokumen Ini:** Hanya mencakup Backend API, Services, Background Jobs, & API Integration Tests. *Implementasi skema database baru, modul Auth yang sudah selesai, serta UI Flutter/React.js berada di luar scope dokumen ini.*

### 0.2 Penyelarasan Aturan Backend, PRD, & Aturan Bisnis

1. **Strict Layered Architecture & Dependency Injection (`4.Aturan Backend` §1):**
   ```text
   HTTP Request -> [RateLimiter / Auth / Validate Boundary]
     -> Controller  (HANYA baca req, panggil Service, kirim response via sendSuccess)
     -> Service     (Aturan bisnis BR-01..12, kalkulasi, Haversine, QRIS, orkestrasi, async notif)
     -> Repository  (Interaksi Prisma/MySQL, transaksi ACID, query batch anti-N+1)
   ```
   - Gunakan **Factory Function Dependency Injection** (`createXRepository(prisma)`, `createXService(deps)`, `createXController(service)`, `createXRouter(deps)`) agar unit testing dapat menyuntikkan mock dengan mudah.
2. **Standar JSON Envelope & Paginasi (`4.Aturan Backend` §2):**
   - Semua endpoint daftar (`GET /resources`) **wajib** mendukung `page` (default `1`), `limit` (default `10`, **maksimum `100`**), `sort_by`, dan `order` (`asc`/`desc`), serta mengembalikan `meta: { page, limit, total, total_pages }`.
   - Pertahankan format amplop seragam yang sudah dipakai `response.ts` dan `errorHandler.ts`:
     ```json
     {
       "success": true,
       "status": "success",
       "message": "Data berhasil diambil",
       "data": {},
       "meta": { "page": 1, "limit": 10, "total": 100, "total_pages": 10 }
     }
     ```
   - Serialisasi `BigInt` (`id`, kolom Rupiah `BIGINT`) secara eksplisit ke `string` atau `number` pada DTO mapper (jangan kembalikan raw `BigInt` ke `res.json()` agar tidak melempar `TypeError: Do not know how to serialize a BigInt`).
3. **Rekonsiliasi Upload File (`4.Aturan Backend` Tips vs `PRD` §7 & `BR-12.5`):**
   - Batas ukuran upload multipart masuk di `multer`: maksimal `5 MB` (`env.UPLOAD_MAX_SIZE_MB`) + validasi **MIME type asli** menggunakan magic bytes (`file-type`: hanya `image/jpeg`, `image/png`, `image/webp`).
   - Untuk foto menu & bukti bayar, server mengompresi/me-resize via `sharp` di background/async worker pipeline agar hasil tersimpan ringan (`<= 300 KB`, sesuai `PRD` §7 koneksi lemah) dan menghasilkan thumbnail untuk foto menu.
   - **Khusus QRIS statis (`qris_image_url`):** decode QR string dilakukan sebelum/saat kompresi ringan agar QR tetap terbaca tajam, dan file disimpan di folder **privat** (`uploads/private/...`) yang **tidak** boleh diakses tanpa JWT + validasi hak akses!
4. **Rekonsiliasi Response Time & Background Tasks (`4.Aturan Backend` §4 & `PRD` §7):**
   - Target `API p95 < 800 ms`: pengiriman Push Notification FCM dan pencatatan non-kritis harus bersifat **asinkron non-blocking** (dipicu *setelah* transaksi database selesai tanpa membuat HTTP checkout menunggu FCM).

### 0.3 Larangan Keras (Global Guardrails Backend)
* **Dilarang** menulis `prisma.*`, `$queryRaw`, atau logika perhitungan bisnis di dalam file `*.controller.ts` atau `*.routes.ts`.
* **Dilarang** menggunakan `SELECT *` atau membiarkan N+1 query (query DB di dalam loop `for`/`map`).
* **Dilarang** menerima payload dengan field asing (semua skema Zod `body`/`query`/`params` wajib `.strict()`).
* **Dilarang** mempercayai harga menu, harga topping, jarak, ongkir, atau total bayar yang dikirim oleh frontend.
* **Dilarang** membocorkan `stack`, raw SQL error, `passwordHash`, `qrisRawString`, atau nomor WhatsApp pelanggan pada pesanan final (`BR-12.3`) di respons JSON.
* **Dilarang** memblokir event loop dengan operasi file sinkron (`fs.readFileSync`, `fs.writeFileSync`) di dalam request handler.
* **Dilarang** membiarkan `qris_image_url`, `bukti_bayar_url`, atau `refund_proof_url` dapat diakses tanpa autentikasi.

> **Template Prompt untuk AI Model Lebih Murah per Tahap:**
> *"Baca `issue.md` hanya pada bagian `BE-XX` beserta `docs/4.Aturan Backend.md`. Gunakan skema Prisma & repository yang sudah ada di `backend/`. Ikuti arsitektur `Routes/Controller -> Service -> Repository` dengan Dependency Injection, patuhi semua Guardrails, lalu jalankan verifikasi di Acceptance Criteria."*

---

## 1. Peta Endpoint RESTful `/api/v1/*` Target

| Domain / Modul | Prefix / Endpoint Utama | Aktor / Otorisasi |
|---|---|---|
| **System Health** | `GET /api/v1/health` | Publik (Monitoring) |
| **Uploads & Private Files** | `POST /api/v1/uploads`, `GET /api/v1/files/private/:folder/:filename` | Terautentikasi + RBAC kepemilikan |
| **Devices (FCM)** | `POST /api/v1/devices/tokens`, `DELETE /api/v1/devices/tokens` | `CUSTOMER`, `MERCHANT` |
| **Realtime Events** | `GET /api/v1/realtime/events` (SSE / Polling delta) | `CUSTOMER`, `MERCHANT`, `ADMIN` |
| **Public Catalog** | `GET /api/v1/categories`, `GET /api/v1/menus`, `GET /api/v1/menus/:id`, `GET /api/v1/merchants/:id` | Publik / Customer |
| **Customer Profile, Complaints & Appeals** | `GET/PATCH /api/v1/customers/me`, `GET/POST /api/v1/complaints`, `GET/POST /api/v1/appeals` | `CUSTOMER` |
| **Orders (Customer)** | `POST /api/v1/orders/preview`, `GET/POST /api/v1/orders`, `GET /api/v1/orders/:id`, `POST /api/v1/orders/:id/payment-claim`, `POST /api/v1/orders/:id/cancel`, `POST /api/v1/orders/:id/complete`, `POST /api/v1/orders/:id/refund-dispute` | `CUSTOMER` |
| **Merchant Store, Ongkir, QRIS & Reports** | `GET/PATCH /api/v1/merchants/me`, `PATCH /api/v1/merchants/me/availability`, `PUT /api/v1/merchants/me/shipping-rates`, `PUT /api/v1/merchants/me/qris`, `DELETE /api/v1/merchants/me/qris`, `GET /api/v1/merchants/me/reports/sales` | `MERCHANT` |
| **Merchant Menus & Stock** | `GET/POST /api/v1/merchants/me/menus`, `PUT/DELETE /api/v1/merchants/me/menus/:id`, `PATCH /api/v1/merchants/me/menus/:id/stock`, `POST/PUT/DELETE /api/v1/merchants/me/menus/:menuId/toppings/:id` | `MERCHANT` |
| **Merchant Orders & Fraud Reports** | `GET /api/v1/merchants/me/orders`, `GET /api/v1/merchants/me/orders/:id`, `POST .../accept`, `POST .../reject`, `POST .../confirm-qris`, `POST .../dispatch-or-ready`, `POST .../complete`, `POST .../fail-pickup`, `POST .../emergency-cancel`, `GET /api/v1/merchants/me/refunds`, `POST .../refund-confirm`, `POST /api/v1/fraud-reports` | `MERCHANT` |
| **Admin Dashboard & Moderation** | `GET /api/v1/admin/dashboard`, `GET/PATCH /api/v1/admin/merchants`, `GET/PATCH /api/v1/admin/customers`, `GET/PATCH /api/v1/admin/fraud-reports`, `GET/PATCH /api/v1/admin/appeals`, `GET/PATCH /api/v1/admin/complaints`, `GET /api/v1/admin/refunds`, `GET /api/v1/admin/orders`, `GET/PATCH /api/v1/admin/settings`, `GET /api/v1/admin/audit-logs` | `ADMIN`, `SUPER_ADMIN` |

---

## 2. Tahapan Implementasi Backend (15 Issue Terurut)

---

### TAHAP 0: Penguatan Fondasi Server, Helper Bersama, & Perbaikan Repository

#### BE-01: Penguatan `app.ts`, Correlation ID Logging, `BigInt` Serializer, & Health Check
* **Dependensi:** Tidak ada (fondasi server + auth sudah ada)
* **Target File:** `backend/src/app.ts`, `backend/src/middlewares/correlationId.ts`, `backend/src/middlewares/errorHandler.ts`, `backend/src/utils/pagination.ts`, `backend/src/utils/serializer.ts`
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§2, §3, §5)
* **Tujuan:** Menyempurnakan middleware global agar setiap request terlacak via `request_id`, error `500` tercatat di log terstruktur tanpa bocor ke klien, serta serialisasi `BigInt`/paginasi terstandar di seluruh modul.
* **Task Checklist:**
  - [ ] Sambungkan `req.requestId` ke `pinoHttp({ logger, genReqId: (req) => req.requestId })` di `app.ts` agar semua log otomatis memuat `req.id` (`correlation_id`).
  - [ ] Perbarui `errorHandler.ts`: log error tak terduga (`!(err instanceof AppError)`) dengan `req.log.error({ err, request_id: req.requestId })`, dan pastikan `stack` maupun raw Prisma/MySQL error **tidak pernah** dikirim ketika `NODE_ENV === "production"`.
  - [ ] Buat `backend/src/utils/pagination.ts`:
    - `paginationQuerySchema`: Zod object untuk `page` (default `1`, int >= 1), `limit` (default `10`, int `1..100` — **tolak/batasi maks 100**), `sort_by`, `order` (`'asc' | 'desc'`).
    - `buildPaginationMeta(page, limit, total)` mengembalikan `{ page, limit, total, total_pages }`.
  - [ ] Buat `backend/src/utils/serializer.ts`: helper konversi `BigInt` -> `string` (atau `number` aman untuk nominal Rupiah) dan `Prisma.Decimal` -> `number` agar tidak pernah terjadi error serialisasi JSON.
  - [ ] Pastikan `GET /api/v1/health` menggunakan `sendSuccess` dan mengembalikan status `db: "connected"` + `uptime` + `timestamp_utc` (dan status `503` jika koneksi DB gagal).
* **Guardrails:**
  - **Dilarang** mengizinkan `limit > 100` pada endpoint daftar.
  - **Dilarang** menyentuh `uploads/private` dari `express.static`; hanya `uploads/public` (misal foto menu/thumbnail) yang boleh disajikan via static route!
* **Acceptance Criteria:**
  - Response header `X-Request-Id` sama dengan field `req.id` di log JSON Pino.
  - Request ke `GET /api/v1/menus?limit=500` (atau helper paginasi) ditolak `422` atau dibatasi <= 100.
  - Pada `NODE_ENV=production`, error `500` hanya mengembalikan pesan generik tanpa properti `stack`.

---

#### BE-02: Adapter `AppError` pada Repositories, Clamp Haversine, & Helper Operasional Toko
* **Dependensi:** `BE-01`
* **Target File:** `backend/src/repositories/*.ts`, `backend/src/utils/storeSchedule.ts`, `backend/src/config/settings.ts`
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§1, §3, §4), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-01`, `BR-09.1`, `BR-09.3`)
* **Tujuan:** Memastikan seluruh repository yang sudah ada mengembalikan HTTP error yang akurat (`400`/`403`/`409`/`422`, bukan `500`) dan memiliki helper jadwal buka toko WIB yang presisi.
* **Task Checklist:**
  - [ ] Ganti semua `throw new Error(...)` di `merchantQuery.repository.ts`, `orderCreate.repository.ts`, `orderTransition.repository.ts`, dan `moderation.repository.ts` dengan `AppError` (`badRequest`, `forbidden`, `notFound`, `conflict`, atau `validationError`).
  - [ ] Perbaiki rumus Haversine MySQL di `merchantQuery.repository.ts` agar nilai dalam `ACOS(...)` selalu di-clamp menggunakan `LEAST(1.0, GREATEST(-1.0, ...))` (mencegah `NULL`/domain error jika koordinat pelanggan dan toko identik).
  - [ ] Buat `backend/src/utils/storeSchedule.ts`: fungsi `isMerchantOpenNow(merchant, nowUtc)`:
    - Jika `statusToko !== 'AKTIF'` -> `false`.
    - Jika `!autoScheduleEnabled` -> ikuti `isOpenManual` (`BR-09.1`).
    - Jika `autoScheduleEnabled`: konversi `nowUtc` ke jam WIB (`HH:MM`). Dukung jam operasional normal (`08:00`–`21:00`) **dan** jam tutup lewat tengah malam (`18:00`–`02:00`, `BR-09.1`). Pertimbangkan override manual hingga jadwal berikutnya bila dipakai, atau aturan eksplisit sesuai `BR-09.1`.
  - [ ] Perluas `backend/src/config/settings.ts` dengan `getSystemSettings(keys)` untuk membaca seluruh 23 parameter `system_settings` dari DB.
* **Guardrails:**
  - Perubahan `AppError` di repository tidak boleh mematahkan existing test di `backend/src/repositories/__tests__/database.integration.test.ts` (update ekspektasi error jika perlu, tetap jalankan terhadap MySQL nyata).
* **Acceptance Criteria:**
  - `findActiveMerchantsNear` tidak error ketika `lat === merchant.lat && lng === merchant.lng` (`jarak_km = 0`).
  - Unit test `isMerchantOpenNow` lulus untuk skenario lewat tengah malam (`18:00`–`02:00` WIB pada pukul `23:30 WIB`, `01:00 WIB`, dan `03:00 WIB`).
  - `npm test` existing lulus 100%.

---

### TAHAP 1: Layanan Infrastruktur (Upload Privat, QRIS EMVCo, FCM, & Realtime)

#### BE-03: Layanan Upload & Kompresi Gambar (`sharp`) + Akses File Privat (`BR-12.5`)
* **Dependensi:** `BE-01`
* **Target File:** `backend/src/services/storage.service.ts`, `backend/src/middlewares/upload.ts`, `backend/src/modules/uploads/` (`upload.schema.ts`, `upload.controller.ts`, `upload.routes.ts`)
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (Tips Upload File & §3), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-S-07`, §7 Koneksi lemah), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-12.5`)
* **Tujuan:** Menangani unggahan foto menu (publik + thumbnail) serta unggahan QRIS/bukti bayar/bukti refund (privat, wajib terotorisasi) dengan validasi magic bytes dan kompresi `<= 300 KB`.
* **Task Checklist:**
  - [ ] Install `sharp` di `backend/` untuk resize/kompresi asinkron non-blocking.
  - [ ] Buat `upload.middleware.ts` memakai `multer.memoryStorage()` dengan batas `env.UPLOAD_MAX_SIZE_MB` (default `5MB`).
  - [ ] Buat `StorageService`:
    - Validasi **real MIME type** menggunakan `file-type` (`await fileTypeFromBuffer(buffer)`) — hanya izinkan `image/jpeg`, `image/png`, `image/webp`. Tolak file spoofed (misal `.txt`/`.exe` di-rename `.jpg`) dengan `422`.
    - Gunakan pemrosesan async `sharp` untuk mengompresi foto `menu`, `payment_proof`, `refund_proof` ke WebP/JPEG `<= 300 KB` (dan buat versi thumbnail `thumb_*` untuk `menu` agar halaman beranda cepat di 4G).
    - Untuk `folder = 'qris'`: simpan resolusi cukup tinggi namun tetap terkompresi ringan agar kode QR tidak pecah saat di-scan!
    - Pisahkan penyimpanan disk:
      - `uploads/public/menus/...` (disajikan via `/uploads/public/...` di `app.ts`).
      - `uploads/private/{qris|payment_proofs|refund_proofs}/...` (**TIDAK** disajikan via `express.static`).
  - [ ] Buat endpoint:
    - `POST /api/v1/uploads` (`authenticate`, field `folder`: `'menus' | 'qris' | 'payment_proofs' | 'refund_proofs'`): validasi role yang berhak mengunggah per folder (`menus`/`qris`/`refund_proofs` -> `MERCHANT`; `payment_proofs` -> `CUSTOMER`), kembalikan `{ url, thumbnail_url? }`.
    - `GET /api/v1/files/private/:folder/:filename` (`authenticate`): cek kepemilikan file sebelum `res.sendFile(...)` async:
      - `payment_proofs` / `refund_proofs`: hanya boleh diakses oleh `CUSTOMER` pemilik order, `MERCHANT` tujuan order, atau `ADMIN`/`SUPER_ADMIN`.
      - `qris`: hanya boleh diakses oleh `MERCHANT` pemilik atau `ADMIN`/`SUPER_ADMIN` (pelanggan mendapatkan string/render QRIS via endpoint order/bayar, bukan direct URL mentah file statis publik jika tidak berhak, per `BR-12.5`).
* **Guardrails:**
  - **Dilarang** menggunakan operasi file sinkron (`fs.readFileSync`/`writeFileSync`) — wajib `fs/promises`.
  - **Dilarang** mempercayai `req.file.mimetype` atau ekstensi filename tanpa validasi magic bytes `file-type`.
* **Acceptance Criteria:**
  - Mengunggah file teks yang di-rename `.png` ditolak `422`.
  - Mengakses URL `/api/v1/files/private/payment_proofs/...` tanpa token -> `401`; diakses oleh customer lain yang bukan pemilik order -> `403`.
  - Foto menu 2 MB terkompresi menjadi <= ~300 KB beserta thumbnail.

---

#### BE-04: Layanan Validasi QRIS Statis & Konversi QRIS Bernominal EMVCo (`BR-02`)
* **Dependensi:** `BE-01`
* **Target File:** `backend/src/services/qris.service.ts`, `backend/src/services/__tests__/qris.service.test.ts`
* **Referensi Aturan:** [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-S-03`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-02.B`, `BR-02.C`)
* **Tujuan:** Menyediakan modul murni (testable via DI) untuk memvalidasi gambar/string QRIS statis milik toko dan mengonversinya menjadi string QRIS bernominal terkunci sesuai standar EMVCo QRIS.
* **Task Checklist:**
  - [ ] Install library decode QR gambar (misal `jsqr` + `sharp` untuk ekstrak raw RGBA buffer, serta `qrcode` jika ingin helper render SVG/PNG data URI bila diperlukan).
  - [ ] Implementasikan parser/builder TLV (Tag-Length-Value) EMVCo + `computeCrc16Ccitt(payload)` (polinomial `0x1021`, init `0xFFFF`):
    - `decodeQrFromImageBuffer(buffer)`: ekstrak string mentah QR dari gambar QRIS yang diunggah toko.
    - `validateStaticQris(rawString)`:
      1. Cek panjang & format TLV valid serta cocokkan **CRC16 tag 63** (`BR-02.5`).
      2. Cek **tag `00 === "01"`** (Payload Format Indicator).
      3. Cek **tag `01 === "11"`** (Point of Initiation Method = Statis; tolak QR dinamis `12` atau QR rusak dengan pesan `422` yang jelas!).
    - `generateNominalQris(rawStaticString, totalBayar: bigint)`:
      1. Parse TLV root, ubah **tag `01` menjadi `"12"`** (Dinamis).
      2. Set/sisipkan **tag `54`** dengan string integer Rupiah (`totalBayar.toString()`).
      3. Jangan ubah tag merchant (`26`–`45`, `51`, `52`, `53`, `58`, `59`, `60`, dll.).
      4. Urutkan tag root menaik secara leksikografis (`00`..`62`), akhiri dengan `"6304"`, lalu hitung ulang **CRC16-CCITT** (`4` hex uppercase) di tag `63` (`BR-02.6`).
* **Guardrails:**
  - Fungsi `validateStaticQris` dan `generateNominalQris` wajib murni dan deterministik (tidak bergantung DB/jaringan).
* **Acceptance Criteria:**
  - Unit test dengan contoh string QRIS EMVCo valid: `validateStaticQris` menerima tag `01=11` dengan CRC valid dan menolak CRC salah / tag `01=12`.
  - Hasil `generateNominalQris(raw, 25000n)` lolos verifikasi ulang CRC16, memiliki tag `01=12`, tag `54=25000`, dan tidak mengubah tag merchant.

---

#### BE-05: Modul `devices` & Layanan Push Notification FCM Non-Blocking (`BR-11`)
* **Dependensi:** `BE-01`
* **Target File:** `backend/src/modules/devices/` (`device.schema.ts`, `device.repository.ts`, `device.service.ts`, `device.controller.ts`, `device.routes.ts`), `backend/src/services/notification.service.ts`
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§1, §4), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-M-21`, `FR-S-05`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-11`)
* **Tujuan:** Mengelola token FCM perangkat pelanggan/toko serta mengirim push notification asinkron berprioritas tinggi tanpa memblokir HTTP response.
* **Task Checklist:**
  - [ ] Buat modul `devices` (layered + DI) dan mount `/api/v1/devices` di `app.ts`:
    - `POST /api/v1/devices/tokens` (`authenticate`, `authorizeRoles('CUSTOMER', 'MERCHANT')`): upsert `fcm_token` dan `platform` (`ANDROID` | `WEB`) ke tabel `device_tokens`.
    - `DELETE /api/v1/devices/tokens` (`authenticate`): hapus `fcm_token` saat logout agar akun lama tidak menerima notif.
  - [ ] Buat `NotificationService` (`backend/src/services/notification.service.ts`):
    - Jika `!firebaseReady` (dev/test tanpa service account), jalankan mode *dry-run* dengan structured log `logger.info`.
    - Sediakan method spesifik sesuai tabel peristiwa `BR-11`:
      - `notifyMerchantNewOrder(merchantId, orderSummary)` -> `android.priority = 'high'`, `channelId = 'joufood_new_order_alarm'`, `sound = 'order_alarm'`.
      - `notifyMerchantOrderReminder(merchantId, orderSummary)` -> pengingat menit ke-5.
      - `notifyCustomerOrderStatus(userId, orderSummary, eventType)` -> diterima, ditolak, diantar/siap diambil, selesai, dibatalkan.
      - `notifyOrderSystemCancelled(userId, merchantId, orderSummary)` -> batal otomatis oleh sistem.
      - `notifyRefundUpdate(userId, merchantId, orderSummary)` -> menunggu refund / sudah direfund.
      - `notifyCustomerModeration(userId, type, payload)` -> peringatan valid ke-1/ke-2, blacklist, hasil banding.
      - `notifyMerchantVerification(merchantId, status, reason?)` -> disetujui, ditolak, ditangguhkan.
    - Bersihkan otomatis `fcm_token` dari `device_tokens` jika FCM melempar `messaging/registration-token-not-registered`.
* **Guardrails:**
  - Pemanggilan `notificationService.*` dari Service **harus dibungkus fire-and-forget aman** (`void notificationService....catch(err => logger.warn(...))`) **setelah** transaksi database commit sukses, sehingga kegagalan Firebase tidak pernah menggagalkan transaksi atau menahan HTTP response!
* **Acceptance Criteria:**
  - Endpoint `POST/DELETE /api/v1/devices/tokens` tersambung ke `device_tokens` dengan ownership check.
  - Unit test membuktikan error pada mock Firebase `messaging().sendEachForMulticast` tidak melempar unhandled rejection dan tetap membersihkan token invalid.

---

#### BE-06: Layanan Pembaruan Real-time Saat Aplikasi Terbuka (`FR-S-05`)
* **Dependensi:** `BE-01`
* **Target File:** `backend/src/services/realtime.service.ts`, `backend/src/modules/realtime/` (`realtime.controller.ts`, `realtime.routes.ts`)
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§4, §5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-S-05`, `FR-M-21`)
* **Tujuan:** Menyediakan jalur pembaruan status real-time bagi klien yang sedang terbuka (Customer, Merchant, Admin) menggunakan Server-Sent Events (SSE) ringan yang tidak membebani koneksi 4G/server tunggal.
* **Task Checklist:**
  - [ ] Buat `RealtimeService` berbasis `EventEmitter` internal (untuk single-server v1 sesuai `PRD` §7 Skalabilitas) yang memetakan subscriber berdasarkan kunci `USER:{id}`, `MERCHANT:{id}`, dan `ADMIN:all`.
  - [ ] Buat endpoint `GET /api/v1/realtime/events` (`authenticate`):
    - Set header SSE (`Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`), kirim heartbeat `: ping\n\n` setiap 25 detik agar koneksi proxy/mobile tidak putus, dan bersihkan listener saat `req.on('close')`.
    - Hanya kirim event milik `req.auth` (atau event antrean admin jika role `ADMIN`/`SUPER_ADMIN`).
  - [ ] Sediakan fallback efisien `GET /api/v1/realtime/poll?since=<ISO_UTC>` (`authenticate`) yang mengembalikan daftar ID pesanan/notifikasi yang berubah sejak timestamp `since` untuk perangkat dengan sinyal seluler sangat lemah.
* **Guardrails:**
  - Wajib lepas listener SSE di `req.on("close")` dan saat graceful shutdown agar tidak terjadi memory leak!
  - Jangan kirim payload data sensitif (seperti `no_wa` penuh atau `qris_raw_string`) via stream SSE — cukup kirim `{ event, order_id, status, updated_at }`.
* **Acceptance Criteria:**
  - Koneksi SSE menerima event `ORDER_UPDATED` secara real-time saat `realtimeService.emitToMerchant(...)` dipanggil, dan listener berkurang kembali ke `0` saat klien memutus koneksi.

---

### TAHAP 2: API Customer (Katalog, Profil/Keluhan/Banding, Checkout, & Order)

#### BE-07: Modul `public` & `customers` — Katalog Terdekat, Pencarian, Profil, Keluhan, & Banding
* **Dependensi:** `BE-02`, `BE-03`
* **Target File:** `backend/src/modules/public/` (`catalog.schema.ts`, `catalog.repository.ts`, `catalog.service.ts`, `catalog.controller.ts`, `public.routes.ts`), `backend/src/modules/customers/`
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§1, §2, §4), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-C-10`–`12`, `FR-C-40`, `FR-C-43`, `FR-C-23`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-01`, `BR-04.2`, `BR-05.11`, `BR-07.3`, `BR-08.E`, `BR-12`)
* **Tujuan:** Menyediakan API pembacaan etalase menu terdekat (paginasi & anti-N+1) serta pengelolaan profil, pengajuan keluhan 7 hari, dan banding pelanggan.
* **Task Checklist:**
  - [ ] **Katalog Publik (`public.routes.ts`):**
    - `GET /api/v1/categories`: daftar kategori aktif terurut `urutan` (`is_active = true, deleted_at IS NULL`).
    - `GET /api/v1/menus`: wajib query `lat`, `lng`, dukung `search`, `category_id`, `page`, `limit` (`<= 100`), `sort_by` (`distance` | `price`), `order`.
      - Hanya tampilkan toko dengan `status_toko = 'AKTIF'` dan menu `is_active = true, deleted_at IS NULL`.
      - Hitung jarak Haversine + `is_toko_buka` (`isMerchantOpenNow`), tandai `is_habis` (`!is_stok_unlimited && stok_harian === 0` per `BR-04.2`), dan flag `is_in_delivery_radius` (`jarak_km <= max_radius_km` per `BR-07.3`).
      - Gunakan query batch/join (anti N+1!) untuk menyertakan `category` dan `thumbnail_url`.
    - `GET /api/v1/menus/:id`: detail menu + daftar `menu_toppings` aktif + info ringkas toko (jarak, `is_toko_buka`, `ongkir_mode`, `qris_is_valid`).
    - `GET /api/v1/merchants/:id`: profil publik toko + katalog menu (hanya jika `status_toko === 'AKTIF'`; **jangan** kirim `passwordHash`, `qrisRawString`, atau `qrisImageUrl`!).
  - [ ] **Pelanggan (`customers.routes.ts`, `authenticate` + `authorizeRoles('CUSTOMER')`):**
    - `GET /api/v1/customers/me` & `PATCH /api/v1/customers/me`: lihat status akun (`status_akun`, `cooldown_until`, `jumlah_order_selesai`, `jumlah_laporan_valid`) dan ubah `nama` / `email` (`FR-C-40`).
    - `POST /api/v1/complaints` & `GET /api/v1/complaints`: buat keluhan pesanan (`order_complaints`) **hanya untuk pesanan milik sendiri dengan usia <= 7 hari (`BR-08.E`)**; dukung paginasi di `GET`.
    - `POST /api/v1/appeals` & `GET /api/v1/appeals`: ajukan banding (`appeals`) bila akun `DIBLOKIR` (`BR-05.11`, catat `due_at = UTC_NOW + 3 hari kerja`).
* **Guardrails:**
  - Toko berstatus `MENUNGGU_VERIFIKASI`, `DITOLAK`, atau `DITANGGUHKAN` **dilarang keras** tampil di `/api/v1/menus` maupun `/api/v1/merchants/:id` (`404`).
  - Tidak ada query database di dalam `for`/`map`.
* **Acceptance Criteria:**
  - `GET /api/v1/menus?lat=-0.69&lng=100.95&limit=10&page=1` mengembalikan data berpaginasi lengkap dengan `meta`, `jarak_km`, `is_habis`, dan `is_toko_buka` dalam <= 3 query SQL total.
  - Keluhan atas pesanan yang sudah > 7 hari ditolak `422`.

---

#### BE-08: Modul `orders` (Customer Part 1) — Preview Keranjang, Checkout `Idempotency-Key`, & Klaim Bayar QRIS
* **Dependensi:** `BE-02`, `BE-03`, `BE-04`, `BE-05`, `BE-06`
* **Target File:** `backend/src/modules/orders/` (`order.schema.ts`, `order.service.ts`, `order.controller.ts`, `order.routes.ts`)
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§1, §3, §5 Idempotency), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-C-13`–`16`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-01`, `BR-02`, `BR-03`, `BR-07`)
* **Tujuan:** Memvalidasi keranjang dan memproses checkout (`COD`/`QRIS`, `DELIVERY`/`PICKUP`) secara aman di server, anti-duplikasi, dan non-blocking.
* **Task Checklist:**
  - [ ] `POST /api/v1/orders/preview` (`authenticate`, `authorizeRoles('CUSTOMER')`, `requireVerifiedAccount`, `requireActiveCustomer`):
    - Terima `merchant_id`, `tipe_layanan`, `lat_kirim?`, `lng_kirim?`, `items[]` (`menu_id`, `qty`, `topping_ids[]`).
    - Kembalikan kalkulasi server: `subtotal`, `jarak_km`, `ongkir`, `total_sebelum_kode_unik`, `is_cod_allowed` (`< cod_max_total`), `qris_available`, `qris_mode`, serta daftar peringatan perubahan harga/stok jika ada (`BR-07.2`).
  - [ ] `POST /api/v1/orders` (`authenticate`, `authorizeRoles('CUSTOMER')`, `requireVerifiedAccount`, `requireActiveCustomer`):
    - Baca header wajib **`Idempotency-Key`** (`400` jika kosong/tidak valid) -> delegasikan ke `createOrderTransaction` (`orderCreate.repository.ts`).
    - Pastikan `orderCreate.repository.ts` juga memvalidasi **`isMerchantOpenNow(merchant)` (`BR-03.3`, `BR-09.2`)**, panjang `catatan <= 200` (`BR-07.4`), serta membaca `cod_cancel_timer_seconds` / `qris_payment_expiry_minutes` dari `system_settings`!
    - Jika `metode_bayar === 'QRIS'` dan `merchant.qrisMode === 'DINAMIS_KONVERSI'`, panggil `qrisService.generateNominalQris(merchant.qrisRawString, totalBayar)` dan simpan ke `orders.qrisDynamicString`!
    - *Catatan:* Untuk `COD` (`DRAFT_TIMER_30S`), jangan kirim notifikasi ke toko dulu — notifikasi ke toko dikirim setelah 30 detik berlalu oleh cron job saat status berpindah ke `MENUNGGU_KONFIRMASI`!
  - [ ] `POST /api/v1/orders/:id/payment-claim` (`authenticate`, `authorizeRoles('CUSTOMER')`):
    - Validasi `status === 'MENUNGGU_BAYAR_QRIS'` dan `expiresAt > UTC_NOW`.
    - Jika `merchant.qrisMode === 'STATIS_MANUAL'`, **wajib** menyertakan `bukti_bayar_url` (`BR-02.7`, `422` jika kosong).
    - Dalam transaksi: update `status = 'MENUNGGU_KONFIRMASI'`, `paidClaimedAt = UTC_NOW`, `buktiBayarUrl`, `expiresAt = UTC_NOW + merchant_response_timeout_minutes` (10 menit), catat `order_status_logs`.
    - **Setelah commit:** picu `notificationService.notifyMerchantNewOrder(...)` + `realtimeService.emitToMerchant(...)` secara non-blocking!
* **Guardrails:**
  - Request `POST /api/v1/orders` tanpa header `Idempotency-Key` atau dengan payload harga buatan klien harus ditolak (`400`/`422`).
  - Saat `payment-claim` sudah lewat `15 menit`, tolak dan arahkan pelanggan memakai fitur keluhan pesanan (`BR-03.2`).
* **Acceptance Criteria:**
  - Checkout `QRIS` pada toko `DINAMIS_KONVERSI` menghasilkan `qris_dynamic_string` dengan nominal `total_bayar` (termasuk `kode_unik` jika bentrok nominal).
  - Mengirim 2x `POST /api/v1/orders` dengan `Idempotency-Key` yang sama mengembalikan order yang sama tanpa duplikasi.
  - Response time endpoint checkout tidak tertahan oleh pemanggilan FCM.

---

#### BE-09: Modul `orders` (Customer Part 2) — Daftar/Riwayat, Detail, Batal, Selesai, & Sengketa Refund
* **Dependensi:** `BE-08`
* **Target File:** `backend/src/modules/orders/order.schema.ts`, `order.service.ts`, `order.controller.ts`, `order.routes.ts`
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§2, §4), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-C-20`–`23`, `FR-C-30`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-03`, `BR-05.4`, `BR-08.C`, `BR-08.D`, `BR-08.F`)
* **Tujuan:** Melengkapi seluruh endpoint operasional pesanan untuk Pelanggan dengan paginasi rapi dan penegakan aturan status.
* **Task Checklist:**
  - [ ] `GET /api/v1/orders` (`CUSTOMER`): filter `bucket` (`active` | `history`), `status`, paginasi (`page`, `limit <= 100`), urut `created_at DESC` (`US-C-10`). Eager load `merchant` (nama, alamat, `no_wa` toko hanya jika aktif) dan ringkasan `items` tanpa N+1.
  - [ ] `GET /api/v1/orders/:id` (`CUSTOMER`): cek ownership `order.userId === req.auth.id` (`403` jika bukan milik sendiri), kembalikan detail item + toppings, timeline `order_status_logs`, estimasi waktu (`processedAt + estimasiMenit`), `qris_dynamic_string` (atau akses QRIS toko bila `STATIS_MANUAL`), dan `refund_status`.
  - [ ] `POST /api/v1/orders/:id/cancel` (`CUSTOMER`): delegasikan ke `customerCancelOrderTransaction` (hanya `DRAFT_TIMER_30S`, `MENUNGGU_BAYAR_QRIS` belum klaim bayar, atau `MENUNGGU_KONFIRMASI` `COD`); kirim notifikasi ke toko jika sebelumnya sudah masuk `MENUNGGU_KONFIRMASI`.
  - [ ] `POST /api/v1/orders/:id/complete` (`CUSTOMER`): tombol *Pesanan Diterima* — validasi status `DIANTAR` atau `SIAP_DIAMBIL`, panggil `completeOrFailOrderTransaction(id, 'SELESAI')`, picu `realtimeService` & `notificationService` ke toko.
  - [ ] `POST /api/v1/orders/:id/refund-dispute` (`CUSTOMER`): jika `refundStatus === 'SUDAH_DIREFUND'` dan pelanggan belum menerima dana (`BR-08.D.6`), catat `refundDisputedAt = UTC_NOW` agar muncul di antrean Admin.
* **Guardrails:**
  - **Dilarang** mengizinkan customer meng-cancel order berstatus `DIPROSES` atau QRIS yang sudah `paidClaimedAt != null` (`BR-08.C.3` -> kembalikan `422` instruksikan hubungi toko/lapor keluhan).
* **Acceptance Criteria:**
  - Customer A mengakses `GET /api/v1/orders/:id` milik Customer B mengembalikan `403`.
  - Pembatalan ke-3 di hari WIB yang sama langsung mengubah `status_akun` ke `COOLDOWN`.

---

### TAHAP 3: API Merchant (Pengaturan Toko, Menu/Stok, Pesanan Toko, Laporan, & Fraud)

#### BE-10: Modul `merchant` — Profil Toko, Jam Otomatis, Ongkir, QRIS, & Laporan Penjualan
* **Dependensi:** `BE-02`, `BE-03`, `BE-04`
* **Target File:** `backend/src/modules/merchant/` (`merchant.schema.ts`, `merchant.repository.ts`, `merchant.service.ts`, `merchant.controller.ts`, `merchant.routes.ts`)
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§1, §2, §3), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-M-10`, `FR-M-40`–`44`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-01.4`, `BR-02.B`, `BR-09`, `BR-12.5`)
* **Tujuan:** Memungkinkan Toko mengatur jam operasional, radius 10–15 km, skema ongkir tanpa celah, QRIS statis tervalidasi, serta melihat laporan omzet Tunai vs QRIS.
* **Task Checklist:**
  - [ ] Semua route `/api/v1/merchants/me*` menggunakan `authenticate`, `authorizeRoles('MERCHANT')`, `requireVerifiedAccount`.
  - [ ] `GET /api/v1/merchants/me` & `PATCH /api/v1/merchants/me`: lihat/update profil toko (`nama_toko`, `alamat`, `lat`, `lng`), tanpa `passwordHash`/`qrisRawString` mentah.
  - [ ] `PATCH /api/v1/merchants/me/availability`: atur `is_open_manual`, `auto_schedule_enabled`, `jam_buka` (`HH:MM`), `jam_tutup` (`HH:MM`) — validasi format waktu ketat (`FR-M-40`, `FR-M-41`).
  - [ ] `PUT /api/v1/merchants/me/shipping-rates` (`requireActiveMerchant` atau boleh saat onboarding): atur `max_radius_km` (`10..15`), `ongkir_mode` (`GRATIS_ONGKIR` | `RENTANG_JARAK` | `KELIPATAN_5KM`), `tarif_kelipatan`, dan `ranges[]`. Untuk `RENTANG_JARAK`, delegasikan ke `replaceShippingRanges` agar menolak celah atau overlap (`BR-01.4`).
  - [ ] `PUT /api/v1/merchants/me/qris` & `DELETE /api/v1/merchants/me/qris`:
    - Saat `PUT`: terima file gambar QRIS (`multer` memoryStorage) atau path privat, jalankan `qrisService.decodeQrFromImageBuffer` + `qrisService.validateStaticQris` (wajib tag `00=01`, `01=11`, CRC16 valid), simpan file ke `uploads/private/qris/`, simpan `qrisImageUrl`, `qrisRawString`, dan set `qrisIsValid = true`.
    - Saat `DELETE`: kosongkan `qrisImageUrl`, `qrisRawString`, `qrisIsValid = false`.
  - [ ] `GET /api/v1/merchants/me/reports/sales`: query `period` (`daily` | `weekly` | `monthly`), `start_date` & `end_date` (`YYYY-MM-DD` WIB). Konversi batas tanggal WIB ke rentang UTC di Service lalu panggil `reportQuery.repository.ts` -> kembalikan omzet menu terpisah dari ongkir, breakdown `COD` vs `QRIS`, dan data grafik tren (`FR-M-10`, `BR-09.4`).
* **Guardrails:**
  - Perubahan radius, ongkir, atau penghapusan QRIS **tidak boleh** mengubah data pesanan yang sudah terbuat (`BR-09.3`).
* **Acceptance Criteria:**
  - Upload QRIS dinamis (`tag 01=12`) atau gambar non-QR ditolak `422` dengan pesan jelas.
  - Simpan `RENTANG_JARAK` dengan celah jarak ditolak `422`.
  - Laporan penjualan harian WIB hanya menjumlahkan pesanan `SELESAI` dan memisahkan `total_menu` vs `total_ongkir`.

---

#### BE-11: Modul `menus` — CRUD Menu, Topping, & Manajemen Stok Harian
* **Dependensi:** `BE-10`
* **Target File:** `backend/src/modules/merchant/` atau `backend/src/modules/menus/` (`menu.schema.ts`, `menu.repository.ts`, `menu.service.ts`, `menu.controller.ts`, `menu.routes.ts`)
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§1, §2, §4), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-M-30`, `FR-M-31`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-04`)
* **Tujuan:** Menyediakan CRUD etalase menu, topping tambahan, dan pengelolaan stok harian/unlimited bagi toko.
* **Task Checklist:**
  - [ ] `GET /api/v1/merchants/me/menus`: daftar menu milik toko sendiri (paginasi `limit <= 100`, filter `category_id`, `is_active`, `search`, eager load `category` & `toppings`).
  - [ ] `POST /api/v1/merchants/me/menus` & `PUT /api/v1/merchants/me/menus/:id`: buat/ubah menu (`nama`, `category_id`, `harga` integer >= 0, `deskripsi?`, `foto_url?`, `is_stok_unlimited`, `stok_awal`, `stok_harian`, `is_active`, beserta `toppings[]`) dalam transaksi ACID.
  - [ ] `PATCH /api/v1/merchants/me/menus/:id/stock`: endpoint cepat ubah `stok_harian`, `stok_awal`, `is_stok_unlimited`, dan toggle `is_active` (`BR-04.1`).
  - [ ] `DELETE /api/v1/merchants/me/menus/:id`: **Soft Delete** (`deletedAt = UTC_NOW`), pastikan `menu.merchantId === req.auth.id` (`403` jika bukan milik toko sendiri).
  - [ ] Endpoint topping terpisah bila dibutuhkan (`POST/PATCH/DELETE /api/v1/merchants/me/menus/:menuId/toppings/:id`, soft delete).
* **Guardrails:**
  - Boleh melengkapi menu meski toko masih `MENUNGGU_VERIFIKASI` (`BR-06.8`), namun tetap wajib cek `menu.merchantId === req.auth.id` di setiap aksi.
* **Acceptance Criteria:**
  - Merchant A tidak bisa mengubah/menghapus menu milik Merchant B (`403`/`404`).
  - Delete menu tidak menghapus baris secara fisik (`deleted_at` terisi) sehingga snapshot order lama tetap aman.

---

#### BE-12: Modul `orders` (Merchant) — Antrean Pesanan, State Machine Toko, Refund, & Fraud Report
* **Dependensi:** `BE-08`, `BE-10`
* **Target File:** `backend/src/modules/merchant/merchantOrders.*.ts`, `backend/src/modules/fraud/` (atau di `orders/`)
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§1–§4), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-M-20`–`27`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-02.E`, `BR-04.3`, `BR-05.6`–`7`, `BR-08`, `BR-12.3`)
* **Tujuan:** Menyediakan seluruh aksi pengelolaan pesanan dari sisi Toko secara aman dari race condition stok dan patuh pada privasi UU PDP.
* **Task Checklist:**
  - [ ] `GET /api/v1/merchants/me/orders` (`MERCHANT`, `requireActiveMerchant`): filter tab (`MENUNGGU_KONFIRMASI`, `DIPROSES`, `DIANTAR_SIAP_DIAMBIL`, `SELESAI`, `DITOLAK_BATAL`), paginasi `limit <= 100`, eager load `items` + `toppings` + proyeksi reputasi `user` (anti N+1!).
  - [ ] `GET /api/v1/merchants/me/orders/:id`:
    - Panggil `getOrderCustomerProjection` (`BR-12.3` UU PDP): samarkan `no_wa` jika status sudah final (`SELESAI`/`DITOLAK`/`DIBATALKAN`/`GAGAL_DIAMBIL`); tampilkan utuh hanya saat berjalan.
    - Kembalikan badge reputasi terkomputasi (`NEW_USER` jika 0 selesai & 0 laporan valid; atau `jumlah_order_selesai` + `jumlah_laporan_valid` tanpa identitas laporan lain per `BR-05.6`).
  - [ ] Endpoint transisi status Toko (semua pakai `requireActiveMerchant` + validasi kepemilikan `merchantId === req.auth.id` + picu `notificationService` & `realtimeService` **pasca commit**):
    - `POST /api/v1/merchants/me/orders/:id/accept` (khusus `COD`): input `{ estimasi_menit }`, panggil `acceptOrderTransaction` (locking stok `FOR UPDATE`).
    - `POST /api/v1/merchants/me/orders/:id/confirm-qris` (khusus `QRIS` yang `paidClaimedAt != null`): input `{ estimasi_menit, confirmed_mutation: true }`, panggil `acceptOrderTransaction` (`BR-02.E.11`–`12`).
    - `POST /api/v1/merchants/me/orders/:id/reject`: input `{ alasan, dana_qris_masuk?: boolean }` (alasan wajib sesuai `BR-08.B`!). Update ke `DITOLAK`, set `finalizedAt`, dan jika `QRIS` sudah klaim bayar, set `refundStatus` (`MENUNGGU_REFUND` + `refundDeadlineAt = +24h` atau `TIDAK_ADA_DANA` per `BR-08.D.5`).
    - `POST /api/v1/merchants/me/orders/:id/dispatch-or-ready`: `DIPROSES` -> `DIANTAR` (jika `DELIVERY`) atau `SIAP_DIAMBIL` (jika `PICKUP`), set `dispatchedOrReadyAt = UTC_NOW`, `expiresAt = UTC_NOW + auto_complete_hours` (`3 jam`).
    - `POST /api/v1/merchants/me/orders/:id/complete`: `DIANTAR`/`SIAP_DIAMBIL` -> `SELESAI` via `completeOrFailOrderTransaction`.
    - `POST /api/v1/merchants/me/orders/:id/fail-pickup`: `DIANTAR`/`SIAP_DIAMBIL` -> `GAGAL_DIAMBIL` via `completeOrFailOrderTransaction` (stok tidak kembali, membuka hak lapor `BR-08.F.10`).
    - `POST /api/v1/merchants/me/orders/:id/emergency-cancel`: `DIPROSES` -> `DIBATALKAN` (alasan wajib) via `emergencyCancelProcessingOrderTransaction` (kembalikan stok + set refund jika QRIS).
  - [ ] Endpoint Refund Toko (`FR-M-27`):
    - `GET /api/v1/merchants/me/refunds`: daftar pesanan berstatus `MENUNGGU_REFUND` / `SUDAH_DIREFUND` (berpaginasi).
    - `POST /api/v1/merchants/me/orders/:id/refund-confirm`: input `{ refund_proof_url? }`, panggil `confirmRefundTransaction` + kirim notif ke pelanggan (`BR-08.D.6`).
  - [ ] Endpoint Lapor Pelanggan Iseng (`FR-M-26`, `BR-05.7`):
    - `POST /api/v1/fraud-reports` (`MERCHANT`): input `{ order_id, alasan, catatan }`, panggil `createFraudReportTransaction` (maks 1 per order, dalam 24 jam pasca `finalizedAt`).
* **Guardrails:**
  - Toko `MENUNGGU_VERIFIKASI` atau `DITANGGUHKAN` **tidak boleh** memproses/menerima pesanan (`requireActiveMerchant`).
  - Endpoint `confirm-qris` wajib menolak pesanan `COD` atau pesanan `QRIS` yang belum `paidClaimedAt != null`.
* **Acceptance Criteria:**
  - Jika stok menu tinggal 1 lalu 2 toko/request mencoba menerima 2 order berbeda bersamaan, hanya 1 yang `DIPROSES`; yang kedua mendapat error `422`/`409` stok tidak cukup.
  - Pada order `SELESAI`, `GET /api/v1/merchants/me/orders/:id` menyamarkan `no_wa` pelanggan (`0812****789`).

---

### TAHAP 4: API Admin Platform, Scheduler Cron, & Verifikasi Akhir

#### BE-13: Modul `admin` — Verifikasi Toko, Moderasi, Refund, Settings, & Audit Log
* **Dependensi:** `BE-09`, `BE-10`, `BE-12`
* **Target File:** `backend/src/modules/admin/` (`admin.schema.ts`, `admin.repository.ts`, `admin.service.ts`, `admin.controller.ts`, `admin.routes.ts`)
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§1–§4), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-A-01`–`10`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-05.8`–`12`, `BR-08.D.7`, `BR-10`)
* **Tujuan:** Menyediakan API dashboard dan moderasi Admin lengkap dengan pencatatan `audit_logs` di setiap perubahan status/parameter.
* **Task Checklist:**
  - [ ] Pasang `authenticate` dan `authorizeRoles('ADMIN', 'SUPER_ADMIN')` di seluruh router `/api/v1/admin/*`.
  - [ ] `GET /api/v1/admin/dashboard`: statistik agregasi SQL (`toko_aktif`, `toko_menunggu_verifikasi`, `pelanggan_terverifikasi`, `pesanan_hari_ini/minggu/bulan`, `persentase_selesai`, serta counter antrean: `fraud_menunggu`, `banding_menunggu`, `keluhan_baru`, `refund_terlambat_24h`).
  - [ ] **Manajemen Toko (`FR-A-03`):**
    - `GET /api/v1/admin/merchants` (paginasi, filter `status_toko`, `qris_mode`, `search`, sertakan hitungan `fraud_reports` yang ditolak admin untuk deteksi `BR-05.12`: toko dengan >= 3 laporan ditolak!).
    - `GET /api/v1/admin/merchants/:id` (detail toko, jadwal, ongkir, status QRIS + URL akses file QRIS privat).
    - `PATCH /api/v1/admin/merchants/:id/status`: ubah `status_toko` (`AKTIF` | `DITOLAK` | `DITANGGUHKAN`, alasan wajib jika tolak/tangguhkan), atau ubah `qris_mode` (`DINAMIS_KONVERSI` | `STATIS_MANUAL`). Wajib lewat transaksi + `audit_logs` + kirim notif FCM ke toko (`BR-11`).
  - [ ] **Manajemen Pelanggan (`FR-A-04`):**
    - `GET /api/v1/admin/customers` (paginasi, cari nama/email/no_wa, filter `status_akun`).
    - `PATCH /api/v1/admin/customers/:id/status`: suspend/unblock manual + revoke refresh tokens jika suspend + `audit_logs`.
  - [ ] **Moderasi Fraud & Banding (`FR-A-05`, `FR-A-06`):**
    - `GET /api/v1/admin/fraud-reports` (paginasi, filter `status_validasi`).
    - `PATCH /api/v1/admin/fraud-reports/:id`: putuskan `VALID` / `DITOLAK` via `validateFraudReportTransaction` (otomatis memicu blacklist jika >= 3 valid dari >= 2 toko + notif peringatan ke-1/ke-2/blacklist ke pelanggan per `BR-05.10` & `BR-11`).
    - `GET /api/v1/admin/appeals` & `PATCH /api/v1/admin/appeals/:id`: putuskan `DITERIMA` / `DITOLAK` via `decideAppealTransaction` + notif hasil banding ke pelanggan.
  - [ ] **Keluhan, Refund Tertunda, & Monitoring Order (`FR-A-07`, `FR-A-08`):**
    - `GET /api/v1/admin/refunds`: antrean pesanan `MENUNGGU_REFUND` lewat 24 jam (`refundDeadlineAt <= UTC_NOW`) & yang `refundDisputedAt != null`.
    - `GET /api/v1/admin/complaints` & `PATCH /api/v1/admin/complaints/:id` (`BARU` -> `DIPROSES` -> `SELESAI`, `catatan_admin`) + `audit_logs`.
    - `GET /api/v1/admin/orders` & `GET /api/v1/admin/orders/:id`: read-only monitoring + cari berdasarkan `faktur_code`.
  - [ ] **Pengaturan Sistem & Audit Logs (`FR-A-09`, `FR-A-10`, `BR-10.1`):**
    - `GET /api/v1/admin/settings` (`ADMIN`, `SUPER_ADMIN`).
    - `PATCH /api/v1/admin/settings` (**khusus `authorizeRoles('SUPER_ADMIN')`**!): ubah nilai parameter `system_settings` dengan validasi tipe (`INTEGER`/`BOOLEAN`/`STRING`) + tulis `audit_logs`.
    - `GET /api/v1/admin/audit-logs`: daftar log admin berpaginasi (filter `admin_id`, `target_tipe`, rentang tanggal).
* **Guardrails:**
  - Setiap aksi mutasi Admin (`PATCH`/`POST`/`DELETE`) **wajib** menuliskan 1 baris di `audit_logs` dalam transaksi yang sama (`BR-10.3`).
  - Admin **tidak boleh** mengubah isi item/harga pesanan maupun melihat `passwordHash` (`BR-10.4`).
* **Acceptance Criteria:**
  - `ADMIN` biasa ditolak `403` saat mengakses `PATCH /api/v1/admin/settings`; `SUPER_ADMIN` berhasil dan tercatat di `audit_logs`.
  - Memvalidasi 3 laporan valid dari 2 toko berbeda otomatis memblokir pelanggan, mengisi `blacklist_numbers`, dan menulis `audit_logs`.

---

#### BE-14: Background Cron Jobs (`node-cron`) & Graceful Shutdown di `server.ts`
* **Dependensi:** `BE-05`, `BE-06`, `BE-08`, `BE-12`
* **Target File:** `backend/src/jobs/orderTimers.job.ts`, `backend/src/jobs/dailyMaintenance.job.ts`, `backend/src/jobs/index.ts`, `backend/src/server.ts`
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§4, §5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-S-04`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-03`, `BR-04.5`, `BR-08.A`, `BR-08.F`)
* **Tujuan:** Menjalankan seluruh timer pesanan dan reset stok di sisi server secara berkala, aman dari tumpang tindih eksekusi, dan berhenti bersih saat server dimatikan.
* **Task Checklist:**
  - [ ] Buat `orderTimers.job.ts` memakai `schedulerQuery.repository.ts`:
    - **Job Cepat (setiap `5 detik` / `10 detik`):** panggil `processCodTimers` untuk mempromosikan `DRAFT_TIMER_30S` -> `MENUNGGU_KONFIRMASI`. Kembalikan daftar pesanan yang baru dipromosikan agar job memicu `notificationService.notifyMerchantNewOrder` + `realtimeService.emitToMerchant`!
    - **Job Menitan (setiap `1 menit`):** jalankan berurutan:
      1. `expireQrisTimers` (15 menit habis -> `DIBATALKAN` + notif pelanggan).
      2. `sendMerchantReminders` (menit ke-5 belum direspons -> notif pengingat toko).
      3. `expireMerchantResponses` (menit ke-10 lewat -> `DIBATALKAN`, set `MENUNGGU_REFUND` jika QRIS sudah klaim bayar, + notif toko & pelanggan).
      4. `autoCompleteOrders` (3 jam setelah `DIANTAR`/`SIAP_DIAMBIL` -> `SELESAI` + notif).
      5. `cleanupCooldowns` (pulihkan user `COOLDOWN` yang `cooldownUntil <= NOW()`).
  - [ ] Buat `dailyMaintenance.job.ts` (`00:00 WIB` = `0 17 * * *` dengan `timezone: "UTC"` atau `0 0 * * *` dengan `timezone: "Asia/Jakarta"`): jalankan `resetDailyStock()`.
  - [ ] Pasang mutex flag `isRunning` di setiap cron job agar tidak terjadi eksekusi paralel menumpuk bila satu siklus lambat.
  - [ ] Daftarkan `startBackgroundJobs()` di `backend/src/server.ts` (hanya jika `env.NODE_ENV !== 'test'`) dan panggil `stopBackgroundJobs()` di fungsi `shutdown(signal)` sebelum `prisma.$disconnect()`.
* **Guardrails:**
  - Pastikan notifikasi dikirim **hanya** untuk row yang benar-benar ter-update (`count === 1`) agar tidak pernah mengirim notifikasi ganda!
* **Acceptance Criteria:**
  - Saat server menerima `SIGINT`/`SIGTERM`, seluruh `ScheduledTask` cron dihentikan terlebih dahulu sebelum HTTP server dan Prisma disconnect.
  - Simulasi timer `30s` memindahkan order ke `MENUNGGU_KONFIRMASI` dan memicu event ke `NotificationService` + `RealtimeService`.

---

#### BE-15: Automated Backend API Integration Tests (`Supertest` + `Vitest`) & Audit Produksi
* **Dependensi:** `BE-01` s/d `BE-14`
* **Target File:** `backend/src/modules/__tests__/api.e2e.test.ts` (serta unit test service per modul)
* **Referensi Aturan:** [docs/4.Aturan Backend.md](./docs/4.Aturan%20Backend.md) (§1–§5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) & [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md)
* **Tujuan:** Memverifikasi seluruh alur API end-to-end dan memastikan tidak ada satu pun pelanggaran dari `4.Aturan Backend.md`.
* **Task Checklist:**
  - [ ] Tulis automated E2E API test via `supertest(app)` terhadap MySQL test database:
    1. **Boundary & Error Audit:** Unknown fields ditolak `422`, pagination `limit=200` dibatasi/ditolak, header `X-Request-Id` selalu ada, error `500` tidak membocorkan stack trace di `NODE_ENV=production`.
    2. **Upload & Private File RBAC (`BR-12.5`):** Upload menu sukses + terkompresi; file teks palsu `.jpg` ditolak `422`; file bukti bayar/QRIS di `/api/v1/files/private/...` ditolak untuk publik (`401`) dan user lain (`403`).
    3. **Alur E2E COD (< Rp100rb):** Katalog `GET /api/v1/menus` (tanpa toko `MENUNGGU_VERIFIKASI`) -> Preview -> `POST /api/v1/orders` dengan `Idempotency-Key` -> duplikat key tidak gandakan order -> timer `30s` -> toko accept -> dispatch -> customer complete -> laporan penjualan toko bertambah & `no_wa` pelanggan disamarkan di riwayat toko!
    4. **Alur E2E QRIS & Refund:** Upload & validasi QRIS statis toko -> order >= Rp100rb memblokir COD & menghasilkan `qris_dynamic_string` + `kode_unik` -> klaim bayar -> toko reject/batal darurat -> `MENUNGGU_REFUND` -> toko konfirmasi refund -> terlihat di monitoring Admin.
    5. **Alur E2E Moderasi Anti-Order Fiktif:** Toko lapor `fraud-reports` -> Admin validasi 3 laporan dari 2 toko -> user terblokir & masuk `blacklist_numbers` -> user ajukan `appeals` -> `SUPER_ADMIN` terima banding & update `system_settings` -> seluruh aksi tercatat di `audit_logs`.
  - [ ] Jalankan audit kode statis: pastikan tidak ada query Prisma di dalam `*.controller.ts`, tidak ada `SELECT *`, dan `npm run build` + `npm test` lulus 100%.
* **Guardrails:**
  - **Dilarang** menonaktifkan auth, RBAC, atau boundary validation di test agar skenario lolos.
* **Acceptance Criteria:**
  - `npm run build` (`tsc`) lulus dengan 0 error.
  - `npm test` di `backend/` lulus 100% seluruh suite (Auth, Database Repositories, QRIS Service, dan API E2E).

---

## 3. Ringkasan Checklist Penyelesaian (Definition of Done Backend)

- [ ] Seluruh modul (`uploads`, `devices`, `realtime`, `public`, `customers`, `orders`, `merchant`, `menus`, `admin`, `jobs`) memisahkan `Routes/Controller -> Service -> Repository` memakai Dependency Injection.
- [ ] Seluruh rute berada di `/api/v1/*` dengan plural nouns, HTTP method tepat, pagination (`limit <= 100`), validasi boundary Zod `.strict()`, dan amplop JSON seragam.
- [ ] Tidak ada N+1 query, tidak ada `SELECT *`, operasi I/O/FCM bersifat async non-blocking, dan `POST /api/v1/orders` mendukung `Idempotency-Key`.
- [ ] Upload file memvalidasi magic bytes asli, mengompresi foto <= ~300 KB, dan mengunci file QRIS/bukti bayar dari akses publik (`BR-12.5`).
- [ ] Background cron jobs (`30s`, `15m`, `5m`, `10m`, `3h`, `00:00 WIB`) berjalan aman dan mendukung graceful shutdown di `server.ts`.
- [ ] `npm run build` dan seluruh test suite backend lulus 100%.
