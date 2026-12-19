# Implementation Roadmap & Issues — JouFood (MVP)

> Dokumen ini memecah blueprint [PRD_JouFood.md](./PRD_JouFood.md) menjadi tahapan implementasi (*issues*) yang terurut, spesifik, dan siap dikerjakan satu per satu oleh **junior programmer** maupun **model AI yang lebih kecil/murah** tanpa menebak-nebak arsitektur.

---

## 0. Dokumen Acuan Wajib & Keputusan Arsitektur

Sebelum mengerjakan **satu issue pun**, developer atau AI wajib mematuhi 5 dokumen sumber di repositori ini:

| Dokumen Sumber | Cakupan Aturan |
|---|---|
| [PRD_JouFood.md](./PRD_JouFood.md) | Fitur MVP, User Stories (`US-*`), Functional Requirements (`FR-*`), Non-Functional (`NFR`), Scope, & Business Rules (`BR-01` s/d `BR-17`) |
| [2.Aturan Pembuatan dan Pengelolaan DataBase.md](./2.Aturan%20Pembuatan%20dan%20Pengelolaan%20DataBase.md) | Desain skema MySQL, normalisasi 3NF, naming convention, tipe data presisi, indexing, migrasi, seeder, & transaksi ACID |
| [3.Aturan Endpoint Autentikasi.md](./3.Aturan%20Endpoint%20Autentikasi.md) | Endpoint `/api/v1/auth/*`, hashing Bcrypt/Argon2, dual JWT, rotasi token, rate limiter, RBAC, & `auth_logs` |
| [4.Aturan Backend.md](./4.Aturan%20Backend.md) | Layered architecture Node.js, DI, RESTful `/api/v1/*`, paginasi, validasi boundary, anti N+1, error handler, upload file, & idempotency |
| [5.Aturan Frontend.md](./5.Aturan%20Frontend.md) | Modular Flutter widgets, pemisahan UI vs Controller/Provider, Design Tokens, 4 UI States wajib, Dio interceptor, & A11y |

### 0.1 Tech Stack Terkunci (Jangan Mengubah di Tengah Jalan)

* **Backend:** Node.js (LTS 20+) + TypeScript + Express + **Prisma ORM** (driver `mysql2`) + `zod` (validasi ketat) + `bcrypt` (cost >= 12) + `jsonwebtoken` + `helmet` + `cors` + `express-rate-limit` + `pino` + `multer` + `file-type` + `node-cron` + `firebase-admin` (FCM).
* **Database:** **MySQL 8.0** (Engine `InnoDB`, Charset `utf8mb4_unicode_ci`).
* **Frontend (Semua Client):** **Flutter (Dart Null-Safety)** dalam arsitektur monorepo:
  * `apps/customer_app` — Flutter Mobile (Android/iOS) untuk Pelanggan.
  * `apps/merchant_app` — Flutter Mobile (Android/iOS) untuk Mitra UMKM.
  * `apps/admin_web` — Flutter Web untuk Web Admin Dashboard.
  * `packages/joufood_core` — Package Dart bersama (Design Tokens, Dio API Client, Models, Validators, & Atomic Widgets).
  * State Management: **`provider`** (`ChangeNotifier` — sederhana, eksplisit, tanpa code-generation rumit), Routing: **`go_router`**, HTTP: **`dio`**, Storage Token Mobile: **`flutter_secure_storage`**.

### 0.2 Klarifikasi & Rekonsiliasi Aturan (Penting Agar Tidak Terjadi Konflik)

1. **Keseragaman Format JSON Response Envelope (Rekonsiliasi Aturan #3 & #4):**
   Seluruh endpoint (termasuk `/api/v1/auth/*`) **wajib** memakai satu format JSON yang seragam agar parser `Dio` di Flutter tidak bercabang:
   ```json
   {
     "success": true,
     "status": "success",
     "message": "Penjelasan singkat untuk pengguna/developer",
     "data": {},
     "meta": { "page": 1, "limit": 10, "total": 100, "total_pages": 10 }
   }
   ```
   *Untuk error validasi (`422`), sertakan field opsional `"errors": [{ "field": "...", "message": "..." }]`, dan `meta` hanya disertakan pada endpoint daftar berpaginasi.*
2. **Penyimpanan Token Mobile vs Web (Aturan #3):**
   Gunakan header `X-Client-Type: mobile` atau `X-Client-Type: web` (default `mobile`):
   * **`mobile` (`customer_app`, `merchant_app`):** `/auth/login` dan `/auth/refresh` mengembalikan `access_token` dan `refresh_token` di body JSON untuk disimpan di `flutter_secure_storage` (dilarang `SharedPreferences`).
   * **`web` (`admin_web`):** `/auth/login` dan `/auth/refresh` menyimpan `refresh_token` ke cookie `HttpOnly; Secure; SameSite=Strict` (`path=/api/v1/auth`) dan hanya mengembalikan `access_token` di body JSON (disimpan di memori aplikasi, bukan `localStorage`).
3. **Penyederhanaan Praktis MVP (Sesuai PRD):**
   * **Login (`FR-C01`):** MVP menggunakan **Email atau Nomor HP + Password**. Struktur tabel/service tetap disiapkan bersih jika OTP WhatsApp/Email diaktifkan di fase lanjutan.
   * **Chat Resto (`FR-C05`, `BR-17`):** MVP menggunakan redirect **WhatsApp Deep Link** (`https://wa.me/628xxxx?text=...`) dengan pesan otomatis berisi kode pesanan, sehingga tidak perlu membangun server WebSocket chat.

### 0.3 Struktur Direktori Monorepo

```text
APPS_Jou_Food/
├── PRD_JouFood.md
├── issue.md
├── .env.example
├── .gitignore
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── uploads/                    # Penyimpanan lokal dev (di-ignore git)
│   └── src/
│       ├── app.ts                  # Setup Express, Helmet, CORS, Routes, Error Handler
│       ├── server.ts               # Bootstrap HTTP server + graceful shutdown + cron
│       ├── config/                 # Env loader (Zod), DB client, Logger, FCM init
│       ├── middlewares/            # auth, rbac, validate, rateLimiter, correlationId, upload, errorHandler
│       ├── jobs/                   # node-cron: autoCancelOrders, autoCloseSchedule, resetRejectCount
│       ├── utils/                  # response, jwt, password, pickupCode, errors, sanitizer
│       └── modules/
│           ├── auth/               # routes, controller, service, repository, schema
│           ├── districts/
│           ├── categories/
│           ├── banners/
│           ├── stores/
│           ├── menus/
│           ├── orders/
│           ├── reviews/
│           ├── complaints/
│           ├── reports/
│           └── devices/
├── packages/
│   └── joufood_core/               # Shared Dart package
│       └── lib/
│           ├── config/             # AppColors, AppSpacing, AppTypography, AppTheme
│           ├── network/            # DioClient, AuthInterceptor, ApiResponse, ApiException
│           ├── storage/            # TokenStorage interface (Mobile vs Web)
│           ├── models/             # User, District, Store, Menu, Order, Review, dll.
│           ├── utils/              # Validators, CurrencyFormatter, Debouncer
│           └── widgets/            # AppButton, AppTextField, StateView (4 UI states), ConfirmDialog
└── apps/
    ├── customer_app/               # Flutter Mobile Customer
    ├── merchant_app/               # Flutter Mobile Merchant
    └── admin_web/                  # Flutter Web Admin Dashboard
```

### 0.4 Panduan Kerja untuk Junior Programmer & Model AI Lebih Murah

1. **Kerjakan berurutan** dari `ISSUE-01` ke `ISSUE-31` (atau pastikan seluruh *Dependencies* pada issue sudah selesai).
2. **Jangan kerjakan lintas scope:** Fokus hanya pada file & fitur di issue yang sedang aktif.
3. **Aturan Anti-Halusinasi & Larangan Keras (Global Guardrails):**
   * **Database:** Dilarang menggunakan `FLOAT`/`DOUBLE` untuk uang (wajib `DECIMAL(15, 2)`). Dilarang `SELECT *`. Dilarang Hard Delete data master/transaksi (wajib `deleted_at`). Dilarang mengubah struktur tabel tanpa file migrasi.
   * **Backend:** Dilarang menulis query DB atau logika bisnis di dalam `Controller`. Dilarang menerima field asing di request body (wajib strict schema). Dilarang mengembalikan `password_hash` atau `refresh_token` di respons user. Dilarang query DB di dalam perulangan `for`/`map` (anti N+1).
   * **Frontend:** Dilarang menaruh kode warna hex (`Color(0xFF...)`) atau angka spacing sembarangan di dalam Widget (wajib Design Tokens). Dilarang memakai `dynamic` untuk model/state. Setiap screen pengambil data wajib memiliki 4 state: *Loading, Empty, Error (+Retry), Success*.
   * **Out-of-Scope (JANGAN DIBUAT):** Pelacakan GPS driver, fitur dine-in/split bill, loyalty point, integrasi payment gateway (Midtrans/Xendit), biaya komisi/langganan.

> **Contoh Prompt untuk AI Model Lebih Murah per Issue:**
> *"Baca `issue.md` bagian `ISSUE-XX` beserta aturan terkait di `2/3/4/5.Aturan *.md`. Implementasikan HANYA scope pada `ISSUE-XX` dengan mematuhi seluruh Guardrails. Setelah selesai, jalankan perintah verifikasi dan laporkan hasil Acceptance Criteria satu per satu."*

---

## 1. Peta Fase & Matriks Keterlacakan PRD

| Fase | Fokus Utama | Daftar Issue | Cakupan PRD (`FR` / `BR` / `NFR`) |
|---|---|---|---|
| **Fase 0** | Setup Repo & Skeleton Backend | `ISSUE-01` – `ISSUE-02` | Fondasi NFR Backend & Layered Architecture |
| **Fase 1** | Desain Skema MySQL, Migrasi & Seeder | `ISSUE-03` – `ISSUE-04` | NFR Scalability (Multi-kecamatan), Database Rules |
| **Fase 2** | Autentikasi, RBAC, & Keamanan | `ISSUE-05` – `ISSUE-06` | `FR-C01`, `FR-S04`, NFR Security |
| **Fase 3** | API Master Data, Toko, Menu & Upload | `ISSUE-07` – `ISSUE-10` | `FR-C02`, `FR-C03`, `FR-M01`, `FR-M05`, `FR-M06`, `BR-07`, `BR-08`, `BR-14`, `BR-15` |
| **Fase 4** | API Order State Machine, Laporan & Admin | `ISSUE-11` – `ISSUE-14` | `FR-C04`–`C07`, `FR-M02`, `FR-M04`, `FR-M07`, `FR-A01`–`A03`, `FR-S02`, `FR-S03`, `BR-01`–`16` |
| **Fase 5** | Push Notification (FCM) & Cron Jobs | `ISSUE-15` – `ISSUE-16` | `FR-M03`, `FR-S01`, `FR-S03`, `FR-S04`, `BR-03`, `BR-13`, NFR Reliability |
| **Fase 6** | Flutter Shared Core (`joufood_core`) | `ISSUE-17` – `ISSUE-18` | Frontend Rules (Design Tokens, 4 UI States, Dio, Secure Storage) |
| **Fase 7** | Aplikasi Mobile Customer (Flutter) | `ISSUE-19` – `ISSUE-23` | `FR-C01`–`C07`, `US-C1`–`C6`, `BR-01`, `BR-04`, `BR-05`, `BR-08`, `BR-10`, `BR-16`, `BR-17` |
| **Fase 8** | Aplikasi Mobile Merchant (Flutter) | `ISSUE-24` – `ISSUE-27` | `FR-M01`–`M07`, `US-M1`–`M5`, `BR-02`, `BR-05`–`08`, `BR-13`–`15` |
| **Fase 9** | Web Admin (Flutter Web) & QA Akhir | `ISSUE-28` – `ISSUE-31` | `FR-A01`–`A03`, `US-A1`–`A4`, Verifikasi E2E MVP |

---

## 2. Desain Database MySQL (Schema-First Reference)

> **Catatan Aturan Database #1:** Seluruh implementasi ORM/migrasi wajib mengikuti 17 tabel di bawah ini. Tidak diperbolehkan mengubah tipe data finansial dari `DECIMAL(15, 2)` atau menghilangkan `created_at`, `updated_at`, maupun `deleted_at`.

### 2.1 Ringkasan Relasi (ERD Teks)

```text
districts (1) ──< (N) users
districts (1) ──< (N) stores
districts (1) ──< (N) banners

users (1) ──< (N) refresh_tokens
users (1) ──< (N) user_devices
users (1) ──< (N) auth_logs
users (1) ──< (N) stores              [owner_user_id]
users (1) ──< (N) orders              [customer_id]
users (1) ──< (N) reviews             [customer_id]
users (1) ──< (N) complaints          [reporter_user_id / resolved_by_admin_id]

stores (1) ──< (N) store_schedules
stores (1) ──< (N) store_delivery_zones
stores (1) ──< (N) menus
stores (1) ──< (N) orders
stores (1) ──< (N) reviews
stores (1) ──< (N) banners            [target_store_id]

categories (1) ──< (N) menus
menus (1) ──< (N) menu_variants
menus (1) ──< (N) order_items

orders (1) ──< (N) order_items
orders (1) ──< (N) order_status_logs
orders (1) ──── (0..1) reviews        [UNIQUE order_id]
orders (1) ──< (N) complaints
```

### 2.2 Spesifikasi Tabel MySQL

1. **`districts`** (Skalabilitas multi-kecamatan, NFR Scalability)
   - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
   - `province_name` `VARCHAR(80) NOT NULL`
   - `regency_name` `VARCHAR(80) NOT NULL`
   - `district_name` `VARCHAR(80) NOT NULL`
   - `is_active` `BOOLEAN NOT NULL DEFAULT TRUE`
   - `created_at`, `updated_at` `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`, `deleted_at` `TIMESTAMP NULL`
   - Index: `idx_districts_active (is_active, deleted_at)`

2. **`users`**
   - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
   - `district_id` `BIGINT UNSIGNED NULL` FK -> `districts(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
   - `full_name` `VARCHAR(100) NOT NULL`
   - `email` `VARCHAR(120) NULL UNIQUE`
   - `phone` `VARCHAR(20) NULL UNIQUE`
   - `password_hash` `VARCHAR(255) NOT NULL`
   - `role` `ENUM('customer', 'merchant', 'admin') NOT NULL DEFAULT 'customer'`
   - `is_active` `BOOLEAN NOT NULL DEFAULT TRUE`
   - `created_at`, `updated_at`, `deleted_at`
   - Index: `idx_users_district_id (district_id)`, `idx_users_role_active (role, is_active)`

3. **`refresh_tokens`** (Dual-token rotation & revocation)
   - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
   - `user_id` `BIGINT UNSIGNED NOT NULL` FK -> `users(id)` `ON DELETE CASCADE ON UPDATE CASCADE`
   - `token_hash` `VARCHAR(255) NOT NULL UNIQUE`
   - `client_type` `ENUM('mobile', 'web') NOT NULL DEFAULT 'mobile'`
   - `user_agent` `VARCHAR(255) NULL`
   - `expires_at` `DATETIME NOT NULL`
   - `revoked_at` `DATETIME NULL`
   - `created_at`, `updated_at`
   - Index: `idx_refresh_tokens_user_id (user_id)`, `idx_refresh_tokens_expires (expires_at)`

4. **`user_devices`** (Multi-device FCM push notification)
   - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
   - `user_id` `BIGINT UNSIGNED NOT NULL` FK -> `users(id)` `ON DELETE CASCADE ON UPDATE CASCADE`
   - `fcm_token` `VARCHAR(255) NOT NULL UNIQUE`
   - `platform` `ENUM('android', 'ios', 'web') NOT NULL DEFAULT 'android'`
   - `last_active_at` `DATETIME NOT NULL`
   - `created_at`, `updated_at`
   - Index: `idx_user_devices_user_id (user_id)`

5. **`auth_logs`** (Audit trail autentikasi tanpa password/token mentah)
   - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
   - `user_id` `BIGINT UNSIGNED NULL` FK -> `users(id)` `ON DELETE SET NULL ON UPDATE CASCADE`
   - `identifier_attempted` `VARCHAR(120) NOT NULL`
   - `event_type` `ENUM('login_success', 'login_failed', 'logout', 'token_refreshed', 'password_changed') NOT NULL`
   - `ip_address` `VARCHAR(45) NOT NULL`
   - `user_agent` `VARCHAR(255) NULL`
   - `created_at`, `updated_at`
   - Index: `idx_auth_logs_user_id (user_id)`, `idx_auth_logs_event_created (event_type, created_at)`

6. **`categories`**
   - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
   - `name` `VARCHAR(60) NOT NULL`
   - `slug` `VARCHAR(80) NOT NULL UNIQUE`
   - `icon_url` `VARCHAR(255) NULL`
   - `sort_order` `INT UNSIGNED NOT NULL DEFAULT 0`
   - `is_active` `BOOLEAN NOT NULL DEFAULT TRUE`
   - `created_at`, `updated_at`, `deleted_at`
   - Index: `idx_categories_active_sort (is_active, sort_order)`

7. **`stores`**
   - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
   - `owner_user_id` `BIGINT UNSIGNED NOT NULL` FK -> `users(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
   - `district_id` `BIGINT UNSIGNED NOT NULL` FK -> `districts(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
   - `name` `VARCHAR(120) NOT NULL`
   - `slug` `VARCHAR(140) NOT NULL UNIQUE`
   - `description` `TEXT NULL`
   - `address` `TEXT NOT NULL`
   - `whatsapp_number` `VARCHAR(20) NOT NULL`
   - `photo_url` `VARCHAR(255) NOT NULL`
   - `qris_image_url` `VARCHAR(255) NULL`
   - `verification_status` `ENUM('pending', 'active', 'suspended') NOT NULL DEFAULT 'pending'`
   - `verification_note` `VARCHAR(255) NULL`
   - `is_open_manual` `BOOLEAN NOT NULL DEFAULT FALSE`
   - `is_temporarily_closed` `BOOLEAN NOT NULL DEFAULT FALSE` *(diubah true jika 3x reject/ignore sehari, `BR-13`)*
   - `consecutive_reject_count` `TINYINT UNSIGNED NOT NULL DEFAULT 0`
   - `last_reject_date` `DATE NULL`
   - `supports_delivery` `BOOLEAN NOT NULL DEFAULT FALSE`
   - `delivery_fee_type` `ENUM('flat', 'zone') NOT NULL DEFAULT 'flat'`
   - `flat_delivery_fee` `DECIMAL(15, 2) NOT NULL DEFAULT 0.00`
   - `rating_avg` `DECIMAL(3, 2) NOT NULL DEFAULT 0.00` *(denormalisasi terukur untuk menghindari query AVG berat di halaman beranda; di-update transaksional saat ada review baru)*
   - `rating_count` `INT UNSIGNED NOT NULL DEFAULT 0` *(denormalisasi terukur)*
   - `created_at`, `updated_at`, `deleted_at`
   - Index: `idx_stores_owner (owner_user_id)`, `idx_stores_district_status (district_id, verification_status, deleted_at)`, `idx_stores_name (name)`

8. **`banners`**
   - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
   - `district_id` `BIGINT UNSIGNED NULL` FK -> `districts(id)` `ON DELETE SET NULL ON UPDATE CASCADE`
   - `target_store_id` `BIGINT UNSIGNED NULL` FK -> `stores(id)` `ON DELETE SET NULL ON UPDATE CASCADE`
   - `title` `VARCHAR(120) NOT NULL`
   - `image_url` `VARCHAR(255) NOT NULL`
   - `target_url` `VARCHAR(255) NULL`
   - `sort_order` `INT UNSIGNED NOT NULL DEFAULT 0`
   - `starts_at` `DATETIME NULL`
   - `ends_at` `DATETIME NULL`
   - `is_active` `BOOLEAN NOT NULL DEFAULT TRUE`
   - `created_at`, `updated_at`, `deleted_at`
   - Index: `idx_banners_district (district_id)`, `idx_banners_store (target_store_id)`, `idx_banners_active_schedule (is_active, starts_at, ends_at)`

9. **`store_schedules`**
   - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
   - `store_id` `BIGINT UNSIGNED NOT NULL` FK -> `stores(id)` `ON DELETE CASCADE ON UPDATE CASCADE`
   - `day_of_week` `TINYINT UNSIGNED NOT NULL` *(0 = Minggu .. 6 = Sabtu)*
   - `open_time` `TIME NOT NULL`
   - `close_time` `TIME NOT NULL`
   - `is_closed_day` `BOOLEAN NOT NULL DEFAULT FALSE`
   - `created_at`, `updated_at`
   - Unique & Index: `uq_store_schedule_day (store_id, day_of_week)`

10. **`store_delivery_zones`**
    - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
    - `store_id` `BIGINT UNSIGNED NOT NULL` FK -> `stores(id)` `ON DELETE CASCADE ON UPDATE CASCADE`
    - `zone_name` `VARCHAR(100) NOT NULL`
    - `delivery_fee` `DECIMAL(15, 2) NOT NULL DEFAULT 0.00`
    - `is_active` `BOOLEAN NOT NULL DEFAULT TRUE`
    - `created_at`, `updated_at`, `deleted_at`
    - Index: `idx_delivery_zones_store (store_id, is_active)`

11. **`menus`**
    - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
    - `store_id` `BIGINT UNSIGNED NOT NULL` FK -> `stores(id)` `ON DELETE CASCADE ON UPDATE CASCADE`
    - `category_id` `BIGINT UNSIGNED NOT NULL` FK -> `categories(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
    - `name` `VARCHAR(120) NOT NULL`
    - `description` `TEXT NULL`
    - `price` `DECIMAL(15, 2) NOT NULL`
    - `image_url` `VARCHAR(255) NULL`
    - `is_available` `BOOLEAN NOT NULL DEFAULT TRUE`
    - `sort_order` `INT UNSIGNED NOT NULL DEFAULT 0`
    - `created_at`, `updated_at`, `deleted_at`
    - Index: `idx_menus_store (store_id, is_available, deleted_at)`, `idx_menus_category (category_id)`, `idx_menus_name (name)`

12. **`menu_variants`**
    - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
    - `menu_id` `BIGINT UNSIGNED NOT NULL` FK -> `menus(id)` `ON DELETE CASCADE ON UPDATE CASCADE`
    - `group_name` `VARCHAR(60) NOT NULL` *(misal: "Level Pedas", "Ukuran")*
    - `option_name` `VARCHAR(60) NOT NULL` *(misal: "Sedang", "Jumbo")*
    - `additional_price` `DECIMAL(15, 2) NOT NULL DEFAULT 0.00`
    - `is_required` `BOOLEAN NOT NULL DEFAULT FALSE`
    - `is_available` `BOOLEAN NOT NULL DEFAULT TRUE`
    - `created_at`, `updated_at`, `deleted_at`
    - Index: `idx_menu_variants_menu (menu_id, is_available)`

13. **`orders`**
    - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
    - `order_number` `VARCHAR(32) NOT NULL UNIQUE` *(misal: `JF-20261219-0001`)*
    - `customer_id` `BIGINT UNSIGNED NOT NULL` FK -> `users(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
    - `store_id` `BIGINT UNSIGNED NOT NULL` FK -> `stores(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
    - `fulfillment_type` `ENUM('pickup', 'delivery') NOT NULL`
    - `payment_method` `ENUM('cod_cash', 'cod_qris') NOT NULL`
    - `status` `ENUM('PENDING', 'COOKING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PENDING'`
    - `pickup_code` `CHAR(4) NULL` *(diisi 4 digit unik saat `fulfillment_type = 'pickup'`)*
    - `delivery_address` `TEXT NULL`
    - `delivery_zone_name` `VARCHAR(100) NULL`
    - `customer_note` `TEXT NULL`
    - `subtotal_amount` `DECIMAL(15, 2) NOT NULL`
    - `delivery_fee` `DECIMAL(15, 2) NOT NULL DEFAULT 0.00`
    - `total_amount` `DECIMAL(15, 2) NOT NULL`
    - `cancel_reason` `VARCHAR(255) NULL`
    - `cancelled_by` `ENUM('customer', 'merchant', 'system', 'admin') NULL`
    - `idempotency_key` `VARCHAR(64) NULL`
    - `pending_expires_at` `DATETIME NULL` *(diisi `created_at + 5..10 menit` untuk Auto-Cancel)*
    - `accepted_at` `DATETIME NULL`
    - `ready_at` `DATETIME NULL`
    - `completed_at` `DATETIME NULL`
    - `cancelled_at` `DATETIME NULL`
    - `created_at`, `updated_at`, `deleted_at`
    - Unique & Index: `uq_orders_idempotency (customer_id, idempotency_key)`, `idx_orders_customer (customer_id, created_at)`, `idx_orders_store_status (store_id, status, created_at)`, `idx_orders_auto_cancel (status, pending_expires_at)`

14. **`order_items`**
    - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
    - `order_id` `BIGINT UNSIGNED NOT NULL` FK -> `orders(id)` `ON DELETE CASCADE ON UPDATE CASCADE`
    - `menu_id` `BIGINT UNSIGNED NOT NULL` FK -> `menus(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
    - `menu_name_snapshot` `VARCHAR(120) NOT NULL` *(denormalisasi historis agar struk tidak berubah jika menu diedit)*
    - `variant_summary_snapshot` `VARCHAR(255) NULL`
    - `unit_price` `DECIMAL(15, 2) NOT NULL`
    - `variant_price` `DECIMAL(15, 2) NOT NULL DEFAULT 0.00`
    - `quantity` `INT UNSIGNED NOT NULL`
    - `line_total` `DECIMAL(15, 2) NOT NULL`
    - `item_note` `VARCHAR(255) NULL`
    - `created_at`, `updated_at`
    - Index: `idx_order_items_order (order_id)`, `idx_order_items_menu (menu_id)`

15. **`order_status_logs`**
    - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
    - `order_id` `BIGINT UNSIGNED NOT NULL` FK -> `orders(id)` `ON DELETE CASCADE ON UPDATE CASCADE`
    - `from_status` `VARCHAR(32) NULL`
    - `to_status` `VARCHAR(32) NOT NULL`
    - `changed_by_user_id` `BIGINT UNSIGNED NULL` FK -> `users(id)` `ON DELETE SET NULL ON UPDATE CASCADE`
    - `actor_type` `ENUM('customer', 'merchant', 'system', 'admin') NOT NULL`
    - `note` `VARCHAR(255) NULL`
    - `created_at`, `updated_at`
    - Index: `idx_order_status_logs_order (order_id, created_at)`

16. **`reviews`**
    - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
    - `order_id` `BIGINT UNSIGNED NOT NULL UNIQUE` FK -> `orders(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
    - `customer_id` `BIGINT UNSIGNED NOT NULL` FK -> `users(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
    - `store_id` `BIGINT UNSIGNED NOT NULL` FK -> `stores(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
    - `rating` `TINYINT UNSIGNED NOT NULL`
    - `comment` `TEXT NULL`
    - `created_at`, `updated_at`, `deleted_at`
    - Index: `idx_reviews_store_created (store_id, created_at)`, `idx_reviews_customer (customer_id)`

17. **`complaints`** *(Tambahan tabel #17 untuk FR-A03 & US-A4 penanganan komplain dasar)*
    - `id` `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
    - `order_id` `BIGINT UNSIGNED NOT NULL` FK -> `orders(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
    - `reporter_user_id` `BIGINT UNSIGNED NOT NULL` FK -> `users(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
    - `store_id` `BIGINT UNSIGNED NOT NULL` FK -> `stores(id)` `ON DELETE RESTRICT ON UPDATE CASCADE`
    - `category` `VARCHAR(60) NOT NULL`
    - `description` `TEXT NOT NULL`
    - `status` `ENUM('open', 'in_progress', 'resolved', 'rejected') NOT NULL DEFAULT 'open'`
    - `admin_resolution_note` `TEXT NULL`
    - `resolved_by_admin_id` `BIGINT UNSIGNED NULL` FK -> `users(id)` `ON DELETE SET NULL ON UPDATE CASCADE`
    - `resolved_at` `DATETIME NULL`
    - `created_at`, `updated_at`, `deleted_at`
    - Index: `idx_complaints_order (order_id)`, `idx_complaints_status (status, created_at)`, `idx_complaints_store (store_id)`

---

## 3. Tahapan Implementasi (Issues)

---

### FASE 0: Setup Monorepo, Environment, & Skeleton Backend

#### ISSUE-01: Inisialisasi Struktur Monorepo & Environment Config
* **Dependensi:** Tidak ada (mulai dari sini)
* **Target Lokasi:** Root repo, `.gitignore`, `.env.example`, `README.md`
* **Tujuan:** Menyiapkan struktur folder standar agar kode backend, core Dart package, dan 3 aplikasi Flutter terpisah rapi.
* **Task Checklist:**
  - [ ] Buat struktur folder `backend/`, `packages/joufood_core/`, `apps/customer_app/`, `apps/merchant_app/`, `apps/admin_web/`.
  - [ ] Buat `.gitignore` (abaikan `node_modules/`, `dist/`, `.env`, `backend/uploads/*`, `.dart_tool/`, `build/`, file kunci Firebase `service-account*.json`).
  - [ ] Buat `.env.example` di `backend/` berisi template variabel:
    `NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_ACCESS_SECRET` (min 32 char), `JWT_REFRESH_SECRET` (min 32 char), `JWT_ACCESS_EXPIRES_IN=15m`, `JWT_REFRESH_EXPIRES_IN=7d`, `CORS_ALLOWED_ORIGINS`, `UPLOAD_MAX_SIZE_MB=5`, `ORDER_AUTO_CANCEL_MINUTES=7`, `STORE_MAX_DAILY_REJECTS=3`, `FIREBASE_SERVICE_ACCOUNT_PATH`.
  - [ ] Buat `README.md` dengan instruksi menjalankan MySQL lokal, backend, dan Flutter apps.
* **Guardrails:**
  - **Dilarang** meng-commit file `.env` asli atau file credential Firebase ke Git.
* **Acceptance Criteria:**
  - Semua folder terbentuk sesuai struktur §0.3.
  - `.env.example` terdokumentasi lengkap dan valid.

---

#### ISSUE-02: Setup Skeleton Backend Node.js + TypeScript + Middleware Global
* **Dependensi:** `ISSUE-01`
* **Target Lokasi:** `backend/`
* **Referensi Aturan:** [4.Aturan Backend.md](./4.Aturan%20Backend.md) (§1, §2, §3, §5)
* **Tujuan:** Membangun kerangka server Node.js berarsitektur berlapis (`Routes/Controllers -> Services -> Repositories`) lengkap dengan security headers, structured logging, error handler, dan health check.
* **Task Checklist:**
  - [ ] Inisialisasi `backend/package.json` & `tsconfig.json` (`strict: true`). Install dependencies inti: `express`, `cors`, `helmet`, `zod`, `pino`, `pino-http`, `dotenv`, `cookie-parser`, serta devDependencies (`typescript`, `tsx`, `vitest`/`jest`, `@types/*`).
  - [ ] Buat `src/config/env.ts` untuk memvalidasi `.env` saat startup menggunakan `zod` (termasuk memastikan `JWT_ACCESS_SECRET.length >= 32` dan `JWT_REFRESH_SECRET.length >= 32`).
  - [ ] Buat `src/utils/response.ts` untuk format JSON envelope seragam (`sendSuccess`, `sendError`).
  - [ ] Buat `src/utils/errors.ts` (`AppError`, `BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `ValidationError`).
  - [ ] Buat `src/middlewares/correlationId.ts` (menghasilkan/meneruskan header `X-Request-Id`) dan konfigurasi logger `pino` JSON terstruktur dengan `request_id`.
  - [ ] Buat `src/middlewares/validate.ts` berbasis `zod` untuk validasi `body`, `params`, dan `query` dengan `.strict()` (menolak field asing yang tidak dikenal).
  - [ ] Buat `src/middlewares/errorHandler.ts`: tangkap error menjadi status HTTP akurat (`400/401/403/404/409/422/429/500`); sembunyikan `stack` dan raw DB error bila `NODE_ENV=production`.
  - [ ] Setup `helmet()`, CORS eksplisit dari `CORS_ALLOWED_ORIGINS` (dukung `credentials: true` untuk Admin Web), dan `express.json({ limit: '1mb' })`.
  - [ ] Buat endpoint `GET /api/v1/health` yang mengecek koneksi server + query ringan MySQL (`SELECT 1`).
* **Guardrails:**
  - **Dilarang** memakai `cors({ origin: '*' })` di konfigurasi produksi.
  - **Dilarang** membiarkan server menyala jika `.env` wajib tidak valid.
* **Acceptance Criteria:**
  - `npm run build` (tsc) lulus tanpa error tipe.
  - `GET /api/v1/health` mengembalikan HTTP `200` dengan `{ success: true, status: "success", data: { uptime, db: "connected" } }` dan header `X-Request-Id`.

---

### FASE 1: Desain & Migrasi Database MySQL

#### ISSUE-03: Implementasi Prisma Schema & Migrasi Awal MySQL (17 Tabel)
* **Dependensi:** `ISSUE-02`
* **Target Lokasi:** `backend/prisma/schema.prisma`, `backend/prisma/migrations/`
* **Referensi Aturan:** [2.Aturan Pembuatan dan Pengelolaan DataBase.md](./2.Aturan%20Pembuatan%20dan%20Pengelolaan%20DataBase.md)
* **Tujuan:** Menerjemahkan spesifikasi 17 tabel di §2 menjadi file migrasi MySQL resmi.
* **Task Checklist:**
  - [ ] Install `prisma` dan `@prisma/client`. Set datasource `provider = "mysql"`.
  - [ ] Tulis `prisma/schema.prisma` untuk seluruh 17 tabel pada §2.2 dengan atribut eksplisit:
    - `@@map("nama_tabel_jamak")` dan `@map("nama_kolom_snake_case")`
    - `@id @default(autoincrement()) @db.UnsignedBigInt`
    - `@db.Decimal(15, 2)` untuk semua harga/ongkir/total
    - `@db.VarChar(n)` sesuai §2.2 (jangan `VarChar(255)` semua)
    - `createdAt`, `updatedAt`, `deletedAt` pada tabel master/transaksi
    - `onDelete: Restrict` / `Cascade` / `SetNull` sesuai §2.2
    - `@@index([...])` pada seluruh Foreign Key dan kolom pencarian/status.
  - [ ] Jalankan `npx prisma migrate dev --name init_joufood_schema` ke MySQL 8.0 lokal.
  - [ ] Verifikasi hasil DDL SQL di folder `prisma/migrations/` agar benar-benar membentuk tabel `InnoDB`, `DECIMAL(15,2)`, `FOREIGN KEY`, dan `INDEX`.
  - [ ] Buat `src/config/db.ts` (singleton `PrismaClient` dengan helper DI).
* **Guardrails:**
  - **Dilarang** memakai `Float` untuk kolom uang.
  - **Dilarang** mengubah tabel MySQL secara manual via GUI (phpMyAdmin/DBeaver) tanpa file migrasi Prisma.
  - Pastikan `GET /api/v1/health` sekarang benar-benar mengeksekusi `prisma.$queryRaw\`SELECT 1\``.
* **Acceptance Criteria:**
  - Migrasi berjalan bersih dari database kosong (`npx prisma migrate reset --force` sukses).
  - Seluruh 17 tabel, relasi FK, dan index tampil sesuai §2.2 di MySQL.

---

#### ISSUE-04: Seeder Data Awal (Kecamatan Sijunjung, Admin, Kategori, & Dummy Dev)
* **Dependensi:** `ISSUE-03`
* **Target Lokasi:** `backend/prisma/seed.ts`
* **Referensi Aturan:** [2.Aturan Pembuatan dan Pengelolaan DataBase.md](./2.Aturan%20Pembuatan%20dan%20Pengelolaan%20DataBase.md) (§5)
* **Tujuan:** Menyediakan data awal yang idempoten (aman dijalankan berulang kali) untuk pengembangan dan awal rilis MVP Kecamatan Sijunjung.
* **Task Checklist:**
  - [ ] Buat `prisma/seed.ts` dan daftarkan di `package.json` (`"prisma": { "seed": "tsx prisma/seed.ts" }`).
  - [ ] Seed `districts`: `"Sumatera Barat"`, `"Kabupaten Sijunjung"`, `"Kecamatan Sijunjung"` (`is_active: true`).
  - [ ] Seed 1 akun `admin` default (password di-hash dengan `bcrypt` cost 12, email/pass dibaca dari env atau default dev yang jelas dicatat).
  - [ ] Seed minimal 6 `categories` awal (misal: *Nasi & Lauk*, *Kedai Kopi & Minuman*, *Jajanan & Cemilan*, *Mie & Bakso*, *Sate & Bakaran*, *Kue & Roti*).
  - [ ] (Khusus `NODE_ENV !== 'production'`) Seed 1 akun `customer`, 2 akun `merchant` + `stores` aktif di Kec. Sijunjung (1 *Pick-up only*, 1 *Pick-up & Delivery Toko*) beserta jadwal, kategori, menu, dan banner contoh.
* **Guardrails:**
  - Gunakan `upsert` agar seeder idempoten (tidak error duplicate key jika dijalankan 2x).
  - Seeder dummy merchant/customer hanya berjalan di non-production.
* **Acceptance Criteria:**
  - `npx prisma db seed` sukses dijalankan berulang kali tanpa error.
  - Data Kecamatan Sijunjung, Admin, dan Kategori tersedia di database.

---

### FASE 2: Autentikasi, Autorisasi (RBAC), & Keamanan API

#### ISSUE-05: Sistem Autentikasi Dual-JWT, Password Hashing, & Audit Trail
* **Dependensi:** `ISSUE-03`, `ISSUE-04`
* **Target Lokasi:** `backend/src/modules/auth/`, `backend/src/middlewares/rateLimiter.ts`, `backend/src/utils/`
* **Referensi Aturan:** [3.Aturan Endpoint Autentikasi.md](./3.Aturan%20Endpoint%20Autentikasi.md), `FR-C01`
* **Tujuan:** Membangun sistem autentikasi aman sesuai standar OWASP & aturan auth untuk role `customer`, `merchant`, dan `admin`.
* **Task Checklist:**
  - [ ] Buat `src/utils/password.ts`: `hashPassword` (`bcrypt` cost 12) & `verifyPassword`; plus validator kekuatan password di `zod`: minimal 8 karakter, wajib mengandung huruf besar, huruf kecil, dan angka/simbol.
  - [ ] Buat `src/utils/jwt.ts`: sign & verify Access Token (`15m`, payload minimal `{ sub, role }`) dan Refresh Token (`7d`, payload `{ sub, jti }`).
  - [ ] Buat `src/utils/sanitizer.ts`: normalisasi `email` (`trim().toLowerCase()`) dan `phone` (`08...` -> `628...`).
  - [ ] Buat `src/middlewares/rateLimiter.ts` menggunakan `express-rate-limit`: maksimal **5 percobaan per menit** per IP/identifier pada `login`, `register`, dan `forgot-password` (HTTP `429`).
  - [ ] Implementasikan `auth.repository.ts`, `auth.service.ts`, `auth.controller.ts`, `auth.routes.ts`:
    - `POST /api/v1/auth/register`: daftar `customer` atau `merchant` (dilarang daftar sebagai `admin` lewat endpoint publik!), cek duplikasi email/HP, hash password, simpan user, catat `auth_logs`.
    - `POST /api/v1/auth/login`: login dengan `identifier` (email atau no HP) + `password`. Jika salah, catat `login_failed` di `auth_logs` dan kembalikan HTTP `401` dengan pesan generik `"Email/No. HP atau password salah"` (anti user enumeration!).
    - `POST /api/v1/auth/refresh`: baca refresh token (dari cookie jika `X-Client-Type: web` atau body JSON jika `mobile`), validasi hash di tabel `refresh_tokens`, **revoke token lama** dan terbitkan token baru (**Token Rotation**). Jika token sudah pernah dicabut (indikasi reuse attack), cabut seluruh token user tersebut dan balas `401`.
    - `POST /api/v1/auth/logout`: revoke refresh token aktif di DB, hapus cookie jika web, catat `logout` di `auth_logs`.
    - `GET /api/v1/auth/me`: ambil profil lengkap user login + ringkasan toko jika `role === 'merchant'` (tanpa `password_hash`).
* **Guardrails:**
  - **Dilarang** mengirim `password_hash` atau `refresh_token` hash dalam objek `user` di JSON response.
  - **Dilarang** mencatat password atau token mentah di log Pino maupun tabel `auth_logs`.
  - **Dilarang** mengizinkan `role: 'admin'` melalui `POST /api/v1/auth/register`.
* **Acceptance Criteria:**
  - Unit/Integration test lulus untuk: register sukses, password lemah ditolak (`422`), login salah memberi pesan generik (`401`), hit login > 5x/menit mengembalikan `429`, refresh token lama tidak bisa dipakai ulang setelah rotasi (`401`), logout membatalkan refresh token.

---

#### ISSUE-06: Middleware Authentication, RBAC, & Registrasi Device FCM
* **Dependensi:** `ISSUE-05`
* **Target Lokasi:** `backend/src/middlewares/auth.ts`, `backend/src/modules/devices/`
* **Referensi Aturan:** [3.Aturan Endpoint Autentikasi.md](./3.Aturan%20Endpoint%20Autentikasi.md) (§4), `FR-S04`
* **Tujuan:** Memisahkan middleware verifikasi identitas (`401`) dengan otorisasi peran (`403`), serta menyediakan endpoint registrasi token FCM perangkat.
* **Task Checklist:**
  - [ ] Buat `authenticate` middleware: ekstrak `Bearer <token>` dari header `Authorization`, verifikasi Access Token, cek `user.is_active && !user.deleted_at`, inject `req.user = { id, role }`. Jika tidak valid/expired, lempar `401 Unauthorized`.
  - [ ] Buat `authorizeRoles(...allowedRoles)` middleware: periksa `req.user.role`. Jika tidak cocok, lempar `403 Forbidden`.
  - [ ] Buat modul `devices`:
    - `POST /api/v1/devices/fcm-token` (login required): upsert `fcm_token` dan `platform` (`android`/`ios`/`web`) ke `user_devices` untuk `req.user.id`.
    - `DELETE /api/v1/devices/fcm-token` (login required): hapus token saat logout agar perangkat tidak menerima notif akun lama.
* **Guardrails:**
  - Middleware `authenticate` dan `authorizeRoles` wajib terpisah agar error `401` dan `403` tidak tertukar.
* **Acceptance Criteria:**
  - Request tanpa token ke `/auth/me` mengembalikan `401`.
  - Customer mengakses endpoint khusus Admin mengembalikan `403`.
  - Token FCM tersimpan di tabel `user_devices` dengan kolom `SELECT` eksplisit.

---

### FASE 3: Backend Core API — Master Data, Toko, Menu, & Upload Media

#### ISSUE-07: Layanan Upload Gambar Aman (Validasi MIME Asli & Batas 5MB)
* **Dependensi:** `ISSUE-06`
* **Target Lokasi:** `backend/src/middlewares/upload.ts`, `backend/src/modules/uploads/`
* **Referensi Aturan:** [4.Aturan Backend.md](./4.Aturan%20Backend.md) (Tips Upload File)
* **Tujuan:** Menyediakan endpoint & middleware upload gambar untuk foto toko, QRIS toko, menu, dan banner promo dengan proteksi MIME spoofing.
* **Task Checklist:**
  - [ ] Konfigurasi `multer` (`memoryStorage`, `limits: { fileSize: 5 * 1024 * 1024 }`).
  - [ ] Validasi **real MIME type** menggunakan magic bytes (`file-type` library) hanya untuk `image/jpeg`, `image/png`, `image/webp`. Tolak file palsu (misal `.exe` yang di-rename menjadi `.jpg`) dengan HTTP `422`.
  - [ ] Simpan file dengan nama acak aman (`crypto.randomUUID() + ext`) ke `uploads/{folder}/` dan sajikan via static route aman (atau abstraksi interface `StorageService` agar mudah dipindah ke S3/R2).
  - [ ] Buat `POST /api/v1/uploads/image` (terproteksi `authenticate`, query/body `folder` enum `'stores' | 'menus' | 'banners' | 'qris'`) mengembalikan `{ url }`.
* **Guardrails:**
  - **Dilarang** mempercayai `file.mimetype` bawaan HTTP header/ekstensi nama file tanpa cek magic bytes.
  - **Dilarang** menerima file > `5MB`.
* **Acceptance Criteria:**
  - Upload gambar JPG/PNG valid (< 5MB) sukses mengembalikan URL.
  - Upload file teks yang di-rename ke `.png` ditolak dengan `422`.
  - Upload file > 5MB ditolak dengan `400`/`413`.

---

#### ISSUE-08: Backend API Publik Customer — Beranda, Pencarian UMKM, & Detail Toko
* **Dependensi:** `ISSUE-06`
* **Target Lokasi:** `backend/src/modules/districts/`, `categories/`, `banners/`, `stores/`
* **Referensi Aturan:** [4.Aturan Backend.md](./4.Aturan%20Backend.md) (§2, §4), `FR-C02`, `FR-C03`
* **Tujuan:** Menyediakan API cepat (ramah 4G, anti N+1) untuk menampilkan beranda Customer dan detail katalog toko.
* **Task Checklist:**
  - [ ] `GET /api/v1/districts`: daftar kecamatan aktif (`Kecamatan Sijunjung` untuk MVP).
  - [ ] `GET /api/v1/categories`: daftar kategori aktif terurut `sort_order`.
  - [ ] `GET /api/v1/banners`: daftar banner aktif yang sedang berada dalam rentang `starts_at <= NOW() <= ends_at` (atau NULL) sesuai `district_id`.
  - [ ] `GET /api/v1/stores`: daftar toko **hanya yang `verification_status = 'active'` dan `deleted_at IS NULL`**.
    - Dukung query `district_id`, `search` (nama toko / nama menu), `category_id`, `supports_delivery`, `is_open`, `page` (default 1), `limit` (default 10, **max 100**), `sort_by`, `order`.
    - Hitung status `is_currently_open` secara dinamis dari `is_open_manual && !is_temporarily_closed && sesuai store_schedules hari/jam ini`.
  - [ ] `GET /api/v1/stores/:id`: detail toko lengkap (jam operasional 7 hari, status dukungan *Pick-up only* / *Pick-up & Delivery Toko*, zona ongkir, daftar `menus` lengkap dengan `menu_variants` dan status `is_available`).
  - [ ] `GET /api/v1/stores/:id/reviews`: daftar ulasan toko berpaginasi.
* **Guardrails:**
  - **Wajib** eager loading / `JOIN` / Prisma `include` dengan `select` kolom eksplisit (dilarang N+1 query di dalam loop dan dilarang `SELECT *`).
  - Toko berstatus `pending` atau `suspended` **dilarang keras** muncul di endpoint publik Customer.
  - Batasi `limit` maksimal `100`.
* **Acceptance Criteria:**
  - Pagination mengembalikan objek `meta` (`page`, `limit`, `total`, `total_pages`).
  - Pencarian menu/toko menampilkan hasil akurat tanpa menyertakan toko `pending`/`suspended`.

---

#### ISSUE-09: Backend API Merchant — Onboarding Toko, Jam Operasional, & Delivery Toko
* **Dependensi:** `ISSUE-06`, `ISSUE-07`
* **Target Lokasi:** `backend/src/modules/stores/` (endpoint `/api/v1/merchant/store/*`)
* **Referensi Aturan:** `FR-M01`, `FR-M06`, `BR-07`, `BR-08`, `BR-13`, `BR-15`
* **Tujuan:** Memungkinkan Merchant mendaftarkan UMKM-nya untuk diverifikasi Admin serta mengatur buka/tutup toko dan layanan Delivery Toko.
* **Task Checklist:**
  - [ ] `POST /api/v1/merchant/store` (`role: merchant`): pendaftaran profil UMKM (nama usaha, `district_id`, alamat lengkap di Sijunjung, `whatsapp_number`, `photo_url`, opsional `qris_image_url`). Status otomatis `verification_status = 'pending'`. Satu user merchant maksimal 1 toko di MVP.
  - [ ] `GET /api/v1/merchant/store`: melihat profil toko milik merchant sendiri beserta `verification_status`, `verification_note`, `is_temporarily_closed`, jadwal, dan zona delivery.
  - [ ] `PUT /api/v1/merchant/store`: update profil dasar (termasuk `qris_image_url`).
  - [ ] `PATCH /api/v1/merchant/store/open-status`: toggle manual `is_open_manual` (hanya bisa dibuka jika `verification_status === 'active'` dan `!is_temporarily_closed`).
  - [ ] `PUT /api/v1/merchant/store/schedules`: simpan/update jadwal otomatis 7 hari (`store_schedules`) dalam transaksi ACID.
  - [ ] `PUT /api/v1/merchant/store/delivery-settings`: atur `supports_delivery`, `delivery_fee_type` (`flat` / `zone`), `flat_delivery_fee` (`>= 0`), serta CRUD `store_delivery_zones` (`POST/PUT/DELETE /api/v1/merchant/store/delivery-zones`).
* **Guardrails:**
  - Validasi ownership: Merchant A **tidak boleh** mengubah toko milik Merchant B (`store.owner_user_id === req.user.id`, jika tidak -> `403`).
  - Nominal `flat_delivery_fee` & `delivery_fee` divalidasi `>= 0` (simpan sebagai `DECIMAL(15, 2)`).
* **Acceptance Criteria:**
  - Merchant baru mendaftar masuk dengan status `pending`.
  - Jadwal 7 hari dan zona ongkir tersimpan dalam transaksi atomik.

---

#### ISSUE-10: Backend API Merchant — Manajemen Menu, Variasi, & 1-Tap Toggle Stok
* **Dependensi:** `ISSUE-09`
* **Target Lokasi:** `backend/src/modules/menus/`
* **Referensi Aturan:** `FR-M05`, `US-M1`, `BR-14`
* **Tujuan:** Menyediakan CRUD menu beserta variasi dan endpoint super cepat untuk mengubah ketersediaan stok dengan 1 kali ketuk.
* **Task Checklist:**
  - [ ] `GET /api/v1/merchant/menus`: daftar menu toko milik merchant sendiri (termasuk yang stok habis, berpaginasi).
  - [ ] `POST /api/v1/merchant/menus`: buat menu baru (`category_id`, `name`, `description`, `price`, `image_url`, opsional `variants[]`) dalam transaksi ACID.
  - [ ] `PUT /api/v1/merchant/menus/:id`: edit menu dan variasi-variasinya.
  - [ ] `PATCH /api/v1/merchant/menus/:id/availability`: endpoint ringkas khusus toggle `{ is_available: boolean }` untuk 1-tap switch stok tersedia/habis.
  - [ ] `DELETE /api/v1/merchant/menus/:id`: **Soft Delete** (`deleted_at = NOW()`), dilarang hard delete agar riwayat `order_items` tidak rusak.
* **Guardrails:**
  - Selalu validasi kepemilikan `menu.store_id === merchantStore.id`.
  - Harga menu & harga tambahan variasi wajib divalidasi `>= 0` dengan Zod.
* **Acceptance Criteria:**
  - Delete menu hanya mengisi `deleted_at`, data historis tetap aman.
  - Endpoint `/availability` merespons cepat dan langsung memengaruhi visibilitas ketersediaan di `GET /api/v1/stores/:id`.

---

### FASE 4: Backend Core API — Order State Machine, Transaksi ACID, Laporan & Admin

#### ISSUE-11: Backend API Checkout & Pembuatan Pesanan Customer (ACID + Idempotency)
* **Dependensi:** `ISSUE-08`, `ISSUE-10`
* **Target Lokasi:** `backend/src/modules/orders/`
* **Referensi Aturan:** `FR-C04`, `FR-S02`, `BR-01`, `BR-03`, `BR-05`, `BR-08`, `BR-10`, [2.Aturan Pembuatan dan Pengelolaan DataBase.md](./2.Aturan%20Pembuatan%20dan%20Pengelolaan%20DataBase.md) (§5), [4.Aturan Backend.md](./4.Aturan%20Backend.md) (§5)
* **Tujuan:** Memproses checkout pesanan secara aman, anti duplikasi, anti manipulasi harga dari klien, dan menghasilkan kode pick-up 4 digit unik.
* **Task Checklist:**
  - [ ] Buat `src/utils/pickupCode.ts`: generator 4 digit angka acak (`1000`–`9999` atau `0000`–`9999` zero-padded string 4 char) yang dicek keunikannya terhadap pesanan aktif pada toko yang sama.
  - [ ] Implementasikan `POST /api/v1/orders` (`role: customer`):
    1. Baca header wajib/opsional `Idempotency-Key`: jika key sudah ada untuk `customer_id` yang sama, kembalikan pesanan existing (`200`) tanpa membuat order ganda.
    2. Validasi payload: `store_id`, `fulfillment_type` (`pickup` | `delivery`), `payment_method` (`cod_cash` | `cod_qris`), `delivery_zone_id` (jika `delivery` & `delivery_fee_type === 'zone'`), `delivery_address` (wajib jika `delivery`), `items[]` (`menu_id`, `quantity >= 1`, `variant_ids[]`, `item_note`).
    3. Pastikan semua `menu_id` berasal dari **1 `store_id` yang sama (`BR-01`)**, `menu.deleted_at IS NULL`, dan `menu.is_available === true` (jika stok habis -> tolak `422`).
    4. Pastikan toko `verification_status === 'active'` dan **sedang buka** saat ini (`is_open_manual && !is_temporarily_closed && masuk jam operasional`).
    5. Jika `fulfillment_type === 'delivery'`, pastikan `store.supports_delivery === true` (`BR-07`). Hitung `delivery_fee` di server dari DB toko/zona (`BR-08`).
    6. Hitung `subtotal_amount` dan `total_amount` murni dari harga DB (**abaikan harga dari frontend**).
    7. Bungkus dalam **`prisma.$transaction`** (`BEGIN/COMMIT/ROLLBACK`): simpan `orders` (`status: 'PENDING'`, `pickup_code` jika `pickup`, `pending_expires_at = NOW() + ORDER_AUTO_CANCEL_MINUTES`), simpan `order_items` (beserta snapshot nama & harga), dan catat log awal di `order_status_logs`.
* **Guardrails:**
  - **Dilarang keras** mempercayai `subtotal`, `delivery_fee`, atau `total_amount` yang dikirim client.
  - **Wajib** menggunakan transaksi ACID saat insert `orders`, `order_items`, dan `order_status_logs`.
  - Pastikan event trigger FCM ke Merchant dipanggil **setelah** transaksi commit sukses (non-blocking agar response cepat).
* **Acceptance Criteria:**
  - Mengirim 2 request identik dengan `Idempotency-Key` yang sama hanya menghasilkan 1 row di tabel `orders`.
  - Checkout menu dari toko berbeda atau menu stok habis ditolak dengan `422`.
  - Pesanan `pickup` memiliki `pickup_code` tepat 4 digit; pesanan `delivery` memiliki `pickup_code = null`.

---

#### ISSUE-12: Backend API Order State Machine (Customer Cancel & Aksi Merchant)
* **Dependensi:** `ISSUE-11`
* **Target Lokasi:** `backend/src/modules/orders/`
* **Referensi Aturan:** `FR-C05`, `FR-C06`, `FR-M02`, `FR-M04`, `FR-S03`, `BR-02`, `BR-04`, `BR-05`, `BR-06`, `BR-13`
* **Tujuan:** Mengatur perpindahan status pesanan sesuai State Machine resmi `BR-02` serta mencatat pelanggaran jika Merchant menolak/mengabaikan pesanan berturut-turut.
* **Task Checklist:**
  - [ ] Buat helper validasi State Machine eksplisit (`ALLOWED_TRANSITIONS`):
    - `PENDING` -> `COOKING` (Merchant Accept)
    - `PENDING` -> `CANCELLED` (Customer Cancel, Merchant Reject, atau System Auto-Cancel)
    - `COOKING` -> `READY_FOR_PICKUP` (jika `pickup`) atau `OUT_FOR_DELIVERY` (jika `delivery`)
    - `READY_FOR_PICKUP` -> `COMPLETED` (wajib cocok `pickup_code` 4 digit!) atau `CANCELLED` (jika no-show > 60 menit sesuai kebijakan toko `BR-06`, catat alasan)
    - `OUT_FOR_DELIVERY` -> `COMPLETED`
  - [ ] Endpoint Customer:
    - `GET /api/v1/orders` (riwayat/aktif customer, berpaginasi) & `GET /api/v1/orders/:id` (detail + `order_items` + `order_status_logs` + `store.whatsapp_number` untuk Chat Resto).
    - `POST /api/v1/orders/:id/cancel`: hanya boleh jika `status === 'PENDING'` (`BR-04`). Jika sudah `COOKING`, tolak dengan `409 Conflict` / `422` berpesan hubungi resto langsung.
  - [ ] Endpoint Merchant (`/api/v1/merchant/orders`):
    - `GET /api/v1/merchant/orders`: dukung filter `tab` (`baru`=`PENDING`, `diproses`=`COOKING`, `siap`=`READY_FOR_PICKUP,OUT_FOR_DELIVERY`, `selesai`=`COMPLETED`, `dibatalkan`=`CANCELLED`), paginasi.
    - `GET /api/v1/merchant/orders/:id`: detail pesanan (**Penting untuk `FR-M04` & `BR-05`:** jangan kirim `pickup_code` mentah ke respons Merchant; tampilkan ter-masking seperti `**21` atau `null`, lalu validasi kecocokan 4 digit input Merchant di endpoint `/complete`).
    - `POST /api/v1/merchant/orders/:id/accept`: `PENDING` -> `COOKING`, reset `consecutive_reject_count = 0`, set `accepted_at`.
    - `POST /api/v1/merchant/orders/:id/reject`: `PENDING` -> `CANCELLED` (wajib `cancel_reason`), tambah `consecutive_reject_count` untuk hari ini. Jika mencapai `3`x dalam sehari (`BR-13`), set `is_temporarily_closed = true` pada `stores`!
    - `POST /api/v1/merchant/orders/:id/ready`: `COOKING` -> `READY_FOR_PICKUP` / `OUT_FOR_DELIVERY`, set `ready_at`.
    - `POST /api/v1/merchant/orders/:id/complete`: jika `pickup`, **wajib** kirim `{ pickup_code: "4821" }` dan cocokkan dengan `orders.pickup_code` (`422` jika tidak cocok!). Set `COMPLETED`, `completed_at`.
  - [ ] Setiap perubahan status wajib terjadi di dalam `prisma.$transaction` bersama pencatatan `order_status_logs`.
* **Guardrails:**
  - Customer **tidak boleh** membatalkan pesanan setelah status `COOKING`.
  - Merchant **tidak boleh** melihat order toko lain dan tidak bisa menyelesaikan pesanan `pickup` tanpa memasukkan `pickup_code` yang cocok.
* **Acceptance Criteria:**
  - Seluruh transisi ilegal (misal `PENDING` langsung ke `COMPLETED`) ditolak dengan `422`/`409`.
  - Menolak 3 pesanan di hari yang sama otomatis men-set `stores.is_temporarily_closed = true`.

---

#### ISSUE-13: Backend API Rating/Ulasan, Laporan Penjualan Merchant, & Komplain
* **Dependensi:** `ISSUE-12`
* **Target Lokasi:** `backend/src/modules/reviews/`, `reports/`, `complaints/`
* **Referensi Aturan:** `FR-C07`, `FR-M07`, `FR-A03`, `US-A4`, `BR-16`
* **Tujuan:** Menyediakan fitur ulasan pasca pesanan selesai, rekap otomatis omzet Merchant, dan pelaporan komplain pelanggan.
* **Task Checklist:**
  - [ ] **Reviews:**
    - `POST /api/v1/orders/:id/reviews` (`role: customer`): cek `order.customer_id === req.user.id`, `order.status === 'COMPLETED'` (`BR-16`), dan belum pernah diulas. Simpan review (`rating` 1–5, `comment`) dan update `stores.rating_avg` & `stores.rating_count` secara atomik dalam `prisma.$transaction`.
  - [ ] **Reports (`role: merchant`):**
    - `GET /api/v1/merchant/reports/summary`: query `period` (`daily` | `monthly`), `date` (`YYYY-MM-DD`) atau `month` (`YYYY-MM`). Kembalikan: `total_completed_orders`, `total_cancelled_orders`, `gross_revenue` (`DECIMAL` sum `total_amount` status `COMPLETED`), `pickup_count`, `delivery_count`, `cod_cash_total`, `cod_qris_total`.
  - [ ] **Complaints (`role: customer` / `merchant`):**
    - `POST /api/v1/complaints`: buat komplain terkait `order_id` milik user (`category`, `description`).
    - `GET /api/v1/complaints/my`: lihat status komplain milik user sendiri.
* **Guardrails:**
  - Perhitungan omzet laporan hanya menjumlahkan pesanan berstatus `COMPLETED` dan dilakukan di SQL/aggregation (bukan fetch semua row ke JS lalu di-loop!).
  - Dilarang memberi ulasan untuk pesanan selain `COMPLETED`.
* **Acceptance Criteria:**
  - Memberi review pada status `COOKING` atau `CANCELLED` ditolak `422`.
  - Submit review valid langsung memperbarui `rating_avg` dan `rating_count` di tabel `stores`.
  - Laporan harian & bulanan menghasilkan angka akurat sesuai jumlah transaksi `COMPLETED`.

---

#### ISSUE-14: Backend API Web Admin Dashboard (Verifikasi UMKM, Kategori, Banner, Monitoring)
* **Dependensi:** `ISSUE-13`
* **Target Lokasi:** `backend/src/modules/admin/` (atau route `/api/v1/admin/*` terproteksi `authorizeRoles('admin')`)
* **Referensi Aturan:** `FR-A01`, `FR-A02`, `FR-A03`, `US-A1`–`A4`, `BR-13`, `BR-15`
* **Tujuan:** Menyediakan seluruh API pengelolaan platform bagi Admin JouFood.
* **Task Checklist:**
  - [ ] **Manajemen Merchant (`FR-A01`, `BR-15`):**
    - `GET /api/v1/admin/stores`: daftar semua toko filter `verification_status` (`pending`, `active`, `suspended`), `district_id`, `search`, paginasi.
    - `GET /api/v1/admin/stores/:id`: lihat berkas lengkap UMKM (nama usaha, alamat Kec. Sijunjung, WA, foto toko, pemilik).
    - `PATCH /api/v1/admin/stores/:id/status`: ubah `verification_status` (`active` / `suspended` / `pending`), isi `verification_note`, atau reset `is_temporarily_closed = false` & `consecutive_reject_count = 0`.
  - [ ] **Manajemen Kategori & Banner (`FR-A02`):**
    - `POST/PUT/DELETE /api/v1/admin/categories/:id` (soft delete pada DELETE).
    - `GET/POST/PUT/DELETE /api/v1/admin/banners/:id` (dukung jadwal `starts_at`, `ends_at`, `is_active`, soft delete).
  - [ ] **Monitoring Transaksi & Komplain (`FR-A03`):**
    - `GET /api/v1/admin/orders`: monitoring seluruh pesanan lintas toko (filter `status`, `store_id`, `date_from`, `date_to`, `search` `order_number`, paginasi).
    - `GET /api/v1/admin/dashboard/stats`: ringkasan jumlah UMKM aktif/pending, transaksi hari ini, auto-cancel rate (%).
    - `GET /api/v1/admin/complaints` & `PATCH /api/v1/admin/complaints/:id`: update status (`in_progress`, `resolved`, `rejected`) + `admin_resolution_note`.
* **Guardrails:**
  - Semua endpoint `/api/v1/admin/*` wajib memiliki middleware `authenticate` + `authorizeRoles('admin')`.
  - Gunakan `SELECT` eksplisit dan paginasi `limit <= 100`.
* **Acceptance Criteria:**
  - Non-admin yang mengakses `/api/v1/admin/*` mendapat `403`.
  - Admin dapat menyetujui toko `pending` -> `active`, sehingga toko langsung muncul di endpoint publik Customer (`ISSUE-08`).

---

### FASE 5: Otomatisasi Sistem & Push Notification (FCM + Cron Jobs)

#### ISSUE-15: Layanan Push Notification (FCM) Order Masuk & Update Status
* **Dependensi:** `ISSUE-06`, `ISSUE-12`
* **Target Lokasi:** `backend/src/services/notification.service.ts` (atau `src/modules/notifications/`)
* **Referensi Aturan:** `FR-M03`, `FR-S04`, NFR Reliability, [4.Aturan Backend.md](./4.Aturan%20Backend.md) (§4)
* **Tujuan:** Memastikan Merchant mendapat notifikasi suara nyaring saat pesanan masuk (walau layar terkunci/background) dan Customer mendapat update status.
* **Task Checklist:**
  - [ ] Inisialisasi `firebase-admin` di `src/config/firebase.ts` (jika kredensial belum diisi di mode dev lokal, log mode *mock/dry-run* agar dev tetap jalan tanpa crash).
  - [ ] Buat `NotificationService` dengan method asinkron non-blocking:
    - `notifyMerchantNewOrder(storeId, order)`: kirim ke seluruh `user_devices` pemilik toko dengan `android.priority = 'high'`, `channelId = 'joufood_new_order_alarm'`, `sound = 'order_alarm'`, payload data `{ type: 'NEW_ORDER', order_id, order_number, fulfillment_type }` (badge `PICK-UP` / `DELIVERY TOKO`).
    - `notifyCustomerOrderStatus(customerId, order, title, body)`: kirim saat pesanan diterima (`COOKING`), siap diambil/diantar (`READY_FOR_PICKUP`/`OUT_FOR_DELIVERY`), selesai, atau dibatalkan/auto-cancel.
  - [ ] Bersihkan otomatis `fcm_token` dari `user_devices` jika FCM mengembalikan error `messaging/registration-token-not-registered`.
* **Guardrails:**
  - Kegagalan pengiriman FCM **tidak boleh** membatalkan transaksi database pesanan yang sudah berhasil; tangkap error dan catat ke structured logger (`WARN`/`ERROR`).
* **Acceptance Criteria:**
  - Trigger order baru memanggil `NotificationService` secara async tanpa menahan respons HTTP checkout.
  - Payload Android mencakup high-priority notification channel khusus order masuk.

---

#### ISSUE-16: Background Jobs (`node-cron`) — Auto-Cancel & Penanganan Ignore Pesanan
* **Dependensi:** `ISSUE-12`, `ISSUE-15`
* **Target Lokasi:** `backend/src/jobs/`
* **Referensi Aturan:** `FR-S01`, `FR-S03`, `BR-03`, `BR-13`
* **Tujuan:** Menjalankan tugas otomatis di latar belakang agar pesanan `PENDING` tidak menggantung tanpa kepastian.
* **Task Checklist:**
  - [ ] Buat `src/jobs/autoCancelOrders.job.ts` berjalan tiap **1 menit** (`* * * * *`):
    - Cari pesanan `status = 'PENDING'` yang `pending_expires_at <= NOW()`.
    - Untuk tiap pesanan, jalankan `prisma.$transaction`: update `status = 'CANCELLED'`, `cancelled_by = 'system'`, `cancel_reason = 'Melebihi batas waktu konfirmasi toko'`, `cancelled_at = NOW()`, catat `order_status_logs`.
    - Naikkan counter pengabaian/penolakan toko (`consecutive_reject_count` untuk hari ini); jika mencapai `3`x dalam sehari (`BR-13`), set `is_temporarily_closed = true` dan kirim notifikasi peringatan ke Merchant.
    - Kirim Push Notification ke Customer bahwa pesanan dibatalkan otomatis (`FR-S01`).
  - [ ] Buat `src/jobs/dailyMaintenance.job.ts` (berjalan setiap pukul `00:05` WIB): reset `consecutive_reject_count = 0` untuk hari baru.
  - [ ] Pasang guard flag (`isRunning`) agar cron job tidak tumpang tindih jika eksekusi sebelumnya belum selesai, dan jalankan di `server.ts`.
* **Guardrails:**
  - Gunakan klausa update bersyarat (`where: { id, status: 'PENDING' }`) di dalam transaksi agar tidak terjadi race condition jika Merchant meng-accept di detik yang sama dengan cron!
* **Acceptance Criteria:**
  - Pesanan `PENDING` dengan `pending_expires_at` lewat otomatis berubah jadi `CANCELLED` dalam 1 menit, log tercatat, dan notifikasi terpicu.

---

### FASE 6: Flutter Shared Core (`packages/joufood_core`)

#### ISSUE-17: Setup `joufood_core` — Design Tokens, ThemeData, & Atomic Widgets
* **Dependensi:** `ISSUE-01`
* **Target Lokasi:** `packages/joufood_core/lib/`
* **Referensi Aturan:** [5.Aturan Frontend.md](./5.Aturan%20Frontend.md) (§1, §2, §3, §4, §5)
* **Tujuan:** Menyediakan fondasi UI konsisten untuk ketiga aplikasi Flutter (Customer, Merchant, Admin Web) tanpa duplikasi kode dan tanpa hardcoded hex/spacing.
* **Task Checklist:**
  - [ ] Inisialisasi `packages/joufood_core/pubspec.yaml`.
  - [ ] Buat Design Tokens (`lib/config/`):
    - `app_colors.dart`: palet warna utama (misal Primary Brand hangat kuliner, Secondary, Success, Warning, Danger, Neutral Surface/Text).
    - `app_spacing.dart`: kelipatan `4.0` dan `8.0` (`xs=4, sm=8, md=16, lg=24, xl=32`) + radius standar.
    - `app_typography.dart`: skala tipografi konsisten.
    - `app_theme.dart`: `ThemeData` Material 3 lengkap memakai tokens di atas.
  - [ ] Buat Atomic Reusable Widgets (`lib/widgets/`):
    - `app_button.dart`: minimum area sentuh `44x44px` (sesuai A11y), mendukung `isLoading` (otomatis disabled + spinner agar **anti double-submit**).
    - `app_text_field.dart`: validasi inline di bawah field + label aksesibel.
    - `state_view.dart`: widget wajib untuk menangani **4 UI States** (`Loading` skeleton/shimmer, `Empty` dengan pesan ramah + tombol CTA opsional, `Error` dengan pesan mudah dipahami + tombol **"Coba Lagi"**, `Success` builder).
    - `confirm_dialog.dart`: modal konfirmasi sebelum aksi destruktif.
    - `app_snackbar.dart`: helper feedback sukses/gagal.
    - `app_network_image.dart`: wrapper `cached_network_image` dengan placeholder & fallback error.
  - [ ] Buat `lib/utils/`: `CurrencyFormatter` (format `Rp 15.000`), `Debouncer` (default `350ms >= 300ms`), `Validators` (email, no HP Indonesia, password kuat).
* **Guardrails:**
  - **Dilarang** memakai `Color(0xFF...)` langsung di file widget/screen aplikasi; semua warna harus berasal dari `AppColors` / `Theme.of(context).colorScheme`.
  - Ukuran tombol interaktif minimal `44x44px`.
* **Acceptance Criteria:**
  - `flutter analyze` pada `packages/joufood_core` 0 error & 0 warning.
  - `StateView` bisa merender keempat kondisi UI dengan rapi.

---

#### ISSUE-18: `joufood_core` — Centralized Dio API Client, Auth Interceptor, & Strict Models
* **Dependensi:** `ISSUE-05`, `ISSUE-17`
* **Target Lokasi:** `packages/joufood_core/lib/network/`, `storage/`, `models/`
* **Referensi Aturan:** [5.Aturan Frontend.md](./5.Aturan%20Frontend.md) (§1, §3), [3.Aturan Endpoint Autentikasi.md](./3.Aturan%20Endpoint%20Autentikasi.md) (§3)
* **Tujuan:** Membangun HTTP client terpusat dengan interceptor refresh token otomatis saat `401` dan model data bertipe ketat (tanpa `dynamic`).
* **Task Checklist:**
  - [ ] Buat `TokenStorage` abstrak beserta implementasi:
    - `MobileTokenStorage` memakai `flutter_secure_storage` (menyimpan `access_token` & `refresh_token`).
    - `WebTokenStorage` menyimpan `access_token` di memori (karena `refresh_token` ada di `HttpOnly` cookie browser via `withCredentials: true`).
  - [ ] Buat `ApiResponse<T>` & `PaginationMeta` sesuai envelope backend §0.2, serta `ApiException` yang memparsing pesan error ramah pengguna.
  - [ ] Buat `DioClient`:
    - Konfigurasi `baseUrl` dari `--dart-define=API_BASE_URL=...`, timeouts (`connectTimeout`, `receiveTimeout` cocok untuk 4G).
    - Header otomatis `X-Client-Type: mobile` atau `web`.
    - **Request Interceptor:** sisipkan `Authorization: Bearer <access_token>`.
    - **Response/Error Interceptor:** jika menerima `401` pada endpoint non-auth, kunci antrean refresh (`QueuedInterceptor` / mutex lock) lalu panggil `POST /api/v1/auth/refresh`, simpan token baru, dan **ulangi request asal**. Jika refresh juga gagal (`401`), panggil callback `onSessionExpired` untuk redirect ke layar Login.
  - [ ] Buat model Dart immutable (`fromJson`/`toJson`, **tanpa `dynamic`**): `UserModel`, `DistrictModel`, `CategoryModel`, `BannerModel`, `StoreModel`, `StoreScheduleModel`, `DeliveryZoneModel`, `MenuModel`, `MenuVariantModel`, `OrderModel`, `OrderItemModel`, `ReviewModel`, `ComplaintModel`, `MerchantReportSummaryModel`.
* **Guardrails:**
  - **Dilarang** menyimpan token di `SharedPreferences` atau `localStorage`.
  - **Dilarang** membiarkan model atau controller memakai tipe `Map<String, dynamic>` mentah di layer UI.
* **Acceptance Criteria:**
  - Unit test untuk `DioClient` 401 refresh interceptor dan `fromJson` model utama lulus.
  - `flutter analyze` bersih.

---

### FASE 7: Aplikasi Mobile Customer (`apps/customer_app`)

#### ISSUE-19: Customer App — Setup Proyek, Navigasi, & Autentikasi
* **Dependensi:** `ISSUE-18`
* **Target Lokasi:** `apps/customer_app/`
* **Referensi Aturan:** `FR-C01`, [5.Aturan Frontend.md](./5.Aturan%20Frontend.md)
* **Tujuan:** Membuat kerangka aplikasi Customer dengan login/register tervalidasi, aman dari double-submit, dan registrasi FCM token.
* **Task Checklist:**
  - [ ] Init `apps/customer_app`, hubungkan `joufood_core`, setup `AppTheme`, `go_router`, dan `MultiProvider` (`AuthProvider`).
  - [ ] Buat `AuthProvider` (`login`, `register`, `loadSession`, `logout`, kirim `fcm_token` ke `/devices/fcm-token` setelah login sukses).
  - [ ] Buat `LoginScreen` & `RegisterScreen`:
    - Gunakan `SafeArea` dan `SingleChildScrollView` agar form tidak tertutup keyboard.
    - Validasi real-time pada email/no HP dan kekuatan password.
    - Tombol submit memakai `AppButton(isLoading: ...)` agar tidak bisa diklik dua kali.
* **Guardrails:**
  - Pisahkan logika API ke `AuthProvider` / `AuthRepository`; file Screen hanya berisi tampilan & binding event.
* **Acceptance Criteria:**
  - Customer bisa register, login, auto-login saat app dibuka ulang (via Secure Storage), dan logout.

---

#### ISSUE-20: Customer App — Beranda (Lokasi Sijunjung, Search Debounce, Banner, Kategori, Toko)
* **Dependensi:** `ISSUE-19`
* **Target Lokasi:** `apps/customer_app/lib/features/home/`
* **Referensi Aturan:** `FR-C02`, [5.Aturan Frontend.md](./5.Aturan%20Frontend.md) (§3, §5)
* **Tujuan:** Menampilkan beranda yang cepat, informatif, dan responsif di jaringan 4G.
* **Task Checklist:**
  - [ ] Buat `HomeProvider` untuk memuat kecamatan aktif (default *Kec. Sijunjung*), banners, categories, dan daftar toko berpaginasi (`infinite scroll`).
  - [ ] Implementasikan search bar dengan `Debouncer(milliseconds: 350)` agar pencarian tidak menembak API di setiap ketikan.
  - [ ] Implementasikan filter berdasarkan kategori dan badge info toko (Buka/Tutup, Rating, *Pick-up only* / *Pick-up & Delivery Toko*).
  - [ ] Gunakan `StateView` untuk menangani 4 UI state (Loading skeleton, Empty + tombol Reset Filter, Error + tombol Coba Lagi, Success).
* **Guardrails:**
  - Pecah UI menjadi komponen kecil (`HomeLocationHeader`, `PromoBannerSlider`, `CategoryChips`, `StoreCard`).
* **Acceptance Criteria:**
  - Mengetik di search bar hanya memanggil API setelah jeda >= 300ms.
  - Scroll sampai bawah memuat halaman berikutnya; jika API mati, muncul tombol *Coba Lagi*.

---

#### ISSUE-21: Customer App — Detail Toko & Manajemen Keranjang (Single-Store Rule)
* **Dependensi:** `ISSUE-20`
* **Target Lokasi:** `apps/customer_app/lib/features/store_detail/`, `cart/`
* **Referensi Aturan:** `FR-C03`, `US-C3`, `BR-01`, `BR-14`
* **Tujuan:** Memungkinkan pelanggan melihat katalog menu, memilih variasi/catatan, dan mengisi keranjang dengan aturan tegas 1 toko per pesanan.
* **Task Checklist:**
  - [ ] Buat `StoreDetailScreen` + `StoreDetailProvider`: info jam buka hari ini, status tutup sementara/buka, dukungan Pick-up/Delivery Toko, daftar menu dikelompokkan per kategori.
  - [ ] Menu dengan `is_available == false` ditandai jelas **"Stok Habis"** dan tombol Tambah dinonaktifkan (`US-C3`).
  - [ ] Buat modal pilih variasi (`menu_variants`) dan catatan per item (`item_note`).
  - [ ] Buat `CartProvider`: simpan item di memori/state dengan validasi **`BR-01` (Satu Pesanan, Satu Toko)**: jika user menambah menu dari toko berbeda saat keranjang belum kosong, tampilkan `ConfirmDialog` ("Ganti toko? Keranjang dari toko sebelumnya akan dikosongkan").
  - [ ] Tampilkan sticky bar ringkasan keranjang di bawah layar jika keranjang terisi.
* **Guardrails:**
  - Pastikan halaman menghormati `SafeArea` di bagian bawah agar sticky bar keranjang tidak bertumpuk dengan navigation bar OS.
* **Acceptance Criteria:**
  - Menambah item dari toko kedua memunculkan dialog konfirmasi penggantian keranjang.
  - Menu stok habis tidak bisa dimasukkan ke keranjang.

---

#### ISSUE-22: Customer App — Checkout Pick-up / Delivery Toko & Pembuatan Pesanan
* **Dependensi:** `ISSUE-21`
* **Target Lokasi:** `apps/customer_app/lib/features/checkout/`
* **Referensi Aturan:** `FR-C04`, `US-C1`, `BR-08`, `BR-10`, Goal (< 2 menit checkout)
* **Tujuan:** Alur checkout ringkas dan transparan untuk memilih metode ambil/antar dan pembayaran di tempat.
* **Task Checklist:**
  - [ ] Buat `CheckoutScreen` + `CheckoutProvider`:
    - Toggle **Ambil Sendiri (Pick-up)** vs **Diantar Resto (Delivery Toko)** (opsi Delivery otomatis nonaktif + info keterangan jika `store.supports_delivery == false`).
    - Jika `Delivery Toko`: tampilkan input alamat lengkap di Kec. Sijunjung + pilih zona ongkir (jika `delivery_fee_type == 'zone'`) atau tampilkan tarif tetap (`flat_delivery_fee`) secara transparan (`BR-08`).
    - Pilih metode bayar: **COD Tunai** atau **QRIS Toko (Bayar di Tempat / saat Diantar)** (`BR-10`).
    - Rincian biaya jelas: Subtotal, Ongkir, Total Bayar.
    - Hasilkan `Idempotency-Key` unik (`uuid`) per sesi klik checkout dan cegah double-submit via loading state pada `AppButton`.
    - Setelah berhasil (`201`), kosongkan `CartProvider` dan arahkan langsung ke `OrderDetailScreen`.
* **Guardrails:**
  - Jangan membuat form checkout bertele-tele agar target waktu pemesanan **< 2 menit** tercapai.
* **Acceptance Criteria:**
  - Customer dapat menyelesaikan checkout Pick-up dan Delivery Toko tanpa error.
  - Mengklik tombol Pesan berulang saat jaringan lambat hanya memicu 1 order di backend.

---

#### ISSUE-23: Customer App — Status Pesanan, Kode Pick-up, Chat Resto, Riwayat & Ulasan
* **Dependensi:** `ISSUE-22`
* **Target Lokasi:** `apps/customer_app/lib/features/orders/`, `reviews/`
* **Referensi Aturan:** `FR-C05`, `FR-C06`, `FR-C07`, `US-C2`, `US-C4`–`C6`, `BR-02`, `BR-04`, `BR-05`, `BR-16`, `BR-17`
* **Tujuan:** Memberikan visibilitas status pesanan real-time, kode verifikasi 4 digit, akses Chat Resto WhatsApp, dan form ulasan.
* **Task Checklist:**
  - [ ] Buat `OrderDetailScreen` + `OrderDetailProvider` (auto-refresh saat FCM status masuk + pull-to-refresh):
    - Widget `OrderStatusStepper` 4 tahap: *Menunggu → Diproses → Siap Diambil / Diantar → Selesai* (atau tampilan *Dibatalkan* beserta alasannya).
    - Tampilkan **Kode Pick-up 4 Digit** besar dan jelas (misal `#4821`) khusus pesanan `pickup`.
    - Tombol **Chat Resto** (`url_launcher` ke `https://wa.me/<store.whatsapp_number>?text=Halo+saya+pemesan+JouFood+No.+<order_number>...`, `BR-17`).
    - Tombol **Batalkan Pesanan** dengan `ConfirmDialog`: **hanya aktif saat `status == 'PENDING'`**, langsung hilang/nonaktif saat status `COOKING` (`BR-04`).
  - [ ] Buat `OrderHistoryScreen` (tab *Berlangsung* & *Riwayat*, infinite scroll, 4 UI states).
  - [ ] Buat `ReviewBottomSheet` / `ReviewScreen`: **hanya muncul saat `status == 'COMPLETED'` dan belum diulas** (`BR-16`), rating bintang 1–5 + komentar.
  - [ ] Tambahkan tombol opsional **"Laporkan Kendala"** (`POST /api/v1/complaints`) pada detail pesanan untuk diteruskan ke Admin (`US-A4`).
* **Guardrails:**
  - Pastikan form ulasan tidak bisa dibuka pada pesanan `PENDING`, `COOKING`, atau `CANCELLED`.
* **Acceptance Criteria:**
  - Stepper berubah otomatis atau saat refresh sesuai alur status backend.
  - Tombol Chat Resto membuka aplikasi WhatsApp dengan nomor toko & pesan pre-filled.

---

### FASE 8: Aplikasi Mobile Merchant (`apps/merchant_app`)

#### ISSUE-24: Merchant App — Autentikasi, Onboarding UMKM, & Status Verifikasi
* **Dependensi:** `ISSUE-18`
* **Target Lokasi:** `apps/merchant_app/`
* **Referensi Aturan:** `FR-A01`, `BR-15`
* **Tujuan:** Memungkinkan mitra UMKM login, mendaftarkan tokonya (nama, alamat Sijunjung, WA aktif, upload foto asli), dan melihat status verifikasi.
* **Task Checklist:**
  - [ ] Init `apps/merchant_app`, hubungkan `joufood_core`, setup `AppTheme`, `go_router`, dan `MerchantAuthProvider`.
  - [ ] Buat `MerchantLoginScreen` & `MerchantRegisterScreen` (validasi ketat & simpan token di Secure Storage).
  - [ ] Buat `StoreOnboardingScreen`: form nama toko, pilih Kecamatan Sijunjung, alamat jelas, nomor WhatsApp aktif, pilih/ambil foto tempat usaha (upload ke `/api/v1/uploads/image`, max `5MB`), serta upload foto QRIS Toko (opsional).
  - [ ] Buat `VerificationStatusBanner` / Screen khusus bila toko masih `pending` (menunggu verifikasi Admin) atau `suspended` (tampilkan `verification_note` + kontak Admin).
* **Guardrails:**
  - Jangan izinkan Merchant membuka operasional pesanan sebelum `verification_status == 'active'`.
* **Acceptance Criteria:**
  - Merchant baru dapat mendaftar & mengunggah foto asli toko (< 5MB).
  - Tampilan jelas menunjukkan status `Pending` hingga Admin menyetujui di Dashboard Web.

---

#### ISSUE-25: Merchant App — Manajemen Pesanan 5 Tab, Notifikasi Nyaring FCM, & Verifikasi Kode
* **Dependensi:** `ISSUE-24`, `ISSUE-15`
* **Target Lokasi:** `apps/merchant_app/lib/features/orders/`
* **Referensi Aturan:** `FR-M02`, `FR-M03`, `FR-M04`, `FR-S04`, `US-M2`, `BR-02`, `BR-05`, `BR-06`
* **Tujuan:** Memberikan kasir/pemilik UMKM layar pengelolaan pesanan yang cepat, tidak melewatkan order di jam sibuk, dan aman saat serah-terima Pick-up.
* **Task Checklist:**
  - [ ] Setup `firebase_messaging` + `flutter_local_notifications` dengan Android Notification Channel high-importance dan custom alarm sound agar berbunyi nyaring meski layar kasir terkunci / app di background (`FR-M03`, NFR Reliability).
  - [ ] Buat `MerchantOrdersScreen` dengan **5 Tab wajib (`FR-M02`)**:
    1. *Baru* (`PENDING`)
    2. *Diproses* (`COOKING`)
    3. *Siap Diambil / Diantar* (`READY_FOR_PICKUP` / `OUT_FOR_DELIVERY`)
    4. *Selesai* (`COMPLETED`)
    5. *Dibatalkan* (`CANCELLED`)
  - [ ] Setiap kartu order menampilkan **Badge Jelas** `PICK-UP` (warna distinct dari token) vs `DELIVERY TOKO`, sisa countdown auto-cancel (untuk tab *Baru*), rincian item, catatan, metode bayar (`COD Tunai` / `QRIS Toko`).
  - [ ] Tombol aksi per tab:
    - Tab *Baru*: **Terima Pesanan** (`COOKING`) & **Tolak** (dialog pilih alasan + peringatan jika mendekati 3x tolak/abaikan).
    - Tab *Diproses*: **Siap Diambil** / **Kirim Sekarang**.
    - Tab *Siap Diambil / Diantar*: untuk `PICK-UP`, klik **Selesaikan** membuka modal input **4 Digit Kode Pick-up** untuk dicocokkan ke backend (`FR-M04`, `BR-05`), plus info pengingat batas ambil 60 menit (`BR-06`).
* **Guardrails:**
  - Gunakan `ConfirmDialog` sebelum menolak/membatalkan pesanan.
  - Tangani seluruh 4 UI States pada setiap tab.
* **Acceptance Criteria:**
  - Saat pesanan baru masuk, notifikasi suara berbunyi dan daftar tab *Baru* otomatis ter-refresh.
  - Pesanan `PICK-UP` gagal diselesaikan jika kode 4 digit yang diinput salah, dan sukses menjadi `COMPLETED` jika benar.

---

#### ISSUE-26: Merchant App — Manajemen Menu (1-Tap Stok) & Pengaturan Toko/Delivery
* **Dependensi:** `ISSUE-24`
* **Target Lokasi:** `apps/merchant_app/lib/features/menus/`, `store_settings/`
* **Referensi Aturan:** `FR-M01`, `FR-M05`, `FR-M06`, `US-M1`, `US-M3`, `US-M4`, `BR-07`, `BR-08`, `BR-14`
* **Tujuan:** Memudahkan Merchant mengelola ketersediaan menu dalam 1 ketukan, jadwal buka/tutup otomatis, dan ongkir Delivery Toko.
* **Task Checklist:**
  - [ ] **Manajemen Menu (`FR-M05`):**
    - Daftar menu dengan **1-Tap Switch Stok Tersedia / Habis** menggunakan **Optimistic UI** (switch langsung berubah instan, lalu rollback + snackbar error jika API gagal!).
    - Form Tambah/Edit Menu (foto max 5MB, nama, kategori, harga, deskripsi, tambah/hapus variasi opsi & harga tambahannya) + Hapus menu dengan `ConfirmDialog`.
  - [ ] **Pengaturan Toko (`FR-M01`, `FR-M06`):**
    - Toggle **Buka / Tutup Toko Manual** + tampilan alert jika toko berstatus `is_temporarily_closed` akibat 3x reject/ignore (`BR-13`).
    - Layar atur **Jadwal Operasional Otomatis** (Senin–Minggu: jam buka, jam tutup, atau tandai libur).
    - Toggle **Terima Delivery Toko** (`BR-07`), pilih mode **Tarif Tetap (Flat)** atau **Zona Sederhana** (`store_delivery_zones`, `BR-08`).
* **Guardrails:**
  - Optimistic UI switch stok wajib mengembalikan posisi switch semula jika request API gagal.
* **Acceptance Criteria:**
  - Switch stok berubah instan dengan 1 ketukan dan tetap konsisten saat halaman di-refresh.
  - Pengaturan jadwal dan delivery toko tersimpan dan langsung terefleksi di `customer_app`.

---

#### ISSUE-27: Merchant App — Laporan Penjualan Harian & Bulanan Otomatis
* **Dependensi:** `ISSUE-25`
* **Target Lokasi:** `apps/merchant_app/lib/features/reports/`
* **Referensi Aturan:** `FR-M07`, `US-M5`
* **Tujuan:** Menampilkan rekap penjualan otomatis tanpa hitung manual dari chat.
* **Task Checklist:**
  - [ ] Buat `MerchantReportsScreen` + `MerchantReportProvider`:
    - Filter pilihan **Harian** (pilih tanggal) dan **Bulanan** (pilih bulan/tahun).
    - Tampilkan kartu ringkasan: **Omzet Kotor** (format `Rp`), **Total Transaksi Selesai**, **Pesanan Dibatalkan**, perbandingan jumlah order **Pick-up vs Delivery Toko**, serta rincian COD Tunai vs QRIS Toko.
    - Tangani 4 UI States (`StateView`).
* **Guardrails:**
  - Format uang wajib pakai `CurrencyFormatter` dari `joufood_core`.
* **Acceptance Criteria:**
  - Setelah 1 pesanan `COMPLETED`, angka omzet dan counter Pick-up/Delivery pada laporan hari ini langsung bertambah akurat.

---

### FASE 9: Web Admin Dashboard (`apps/admin_web`) & QA Akhir

#### ISSUE-28: Admin Web — Layout Responsif & Autentikasi Admin (HttpOnly Cookie)
* **Dependensi:** `ISSUE-18`
* **Target Lokasi:** `apps/admin_web/`
* **Referensi Aturan:** [5.Aturan Frontend.md](./5.Aturan%20Frontend.md) (§2), [3.Aturan Endpoint Autentikasi.md](./3.Aturan%20Endpoint%20Autentikasi.md) (§3)
* **Tujuan:** Membangun kerangka Web Admin Dashboard Flutter Web yang responsif di desktop/tablet/mobile dengan autentikasi aman.
* **Task Checklist:**
  - [ ] Init `apps/admin_web`, hubungkan `joufood_core`, aktifkan `BrowserHttpClientAdapter(withCredentials: true)` pada `Dio` agar cookie `HttpOnly` refresh token terkirim otomatis.
  - [ ] Buat `AdminLoginScreen` (tolak login di UI jika user bukan `role: 'admin'`).
  - [ ] Buat `AdminShellLayout` responsif menggunakan `LayoutBuilder`: Sidebar permanen pada desktop (`>= 1024px`), Drawer pada tablet/mobile (`< 1024px`) tanpa *horizontal overflow*.
  - [ ] Tambahkan halaman awal **Overview Stats** (UMKM aktif, pending verifikasi, transaksi hari ini, auto-cancel rate %).
* **Guardrails:**
  - **Dilarang** menyimpan refresh token atau access token admin di `localStorage` / `sessionStorage`.
  - Gunakan tag/semantics yang baik agar navigasi keyboard (`Tab`, `Enter`) bekerja lancar di web.
* **Acceptance Criteria:**
  - Refresh halaman browser pada session aktif tetap dapat memperbarui `access_token` lewat cookie `HttpOnly` `/auth/refresh`.
  - Layout bersih di ukuran layar 1366px, 768px, dan 375px tanpa overflow.

---

#### ISSUE-29: Admin Web — Verifikasi & Manajemen Merchant + Kategori & Banner
* **Dependensi:** `ISSUE-28`, `ISSUE-14`
* **Target Lokasi:** `apps/admin_web/lib/features/merchants/`, `categories/`, `banners/`
* **Referensi Aturan:** `FR-A01`, `FR-A02`, `US-A1`–`A3`, `BR-13`, `BR-15`
* **Tujuan:** Memberikan Admin kendali penuh atas toko yang tampil di aplikasi serta konten kategori & banner promo.
* **Task Checklist:**
  - [ ] **Halaman Manajemen Merchant (`FR-A01`):**
    - Tab/Filter: `Pending`, `Aktif`, `Suspended`, dan flag `Tutup Sementara (3x Ignore/Reject)`.
    - Modal/Halaman Detail Verifikasi (`BR-15`): tampilkan nama usaha, alamat di Kecamatan Sijunjung, nomor WhatsApp, dan **foto asli tempat usaha**.
    - Tombol **Aktifkan / Setujui**, **Suspend** (wajib isi catatan alasan), atau **Pulihkan Tutup Sementara** dengan `ConfirmDialog`.
  - [ ] **Halaman Kategori & Banner (`FR-A02`):**
    - CRUD Tabel Kategori Global (nama, urutan, icon, status aktif).
    - CRUD Banner Promo Beranda (judul, upload gambar banner max 5MB, pilih target toko opsional, jadwal tayang `starts_at`–`ends_at`, toggle aktif).
* **Guardrails:**
  - Semua aksi ubah status/hapus wajib memakai `ConfirmDialog` dan feedback `AppSnackbar`.
* **Acceptance Criteria:**
  - Admin menyetujui toko `Pending` -> status berubah `Aktif` dan toko langsung tampil di `customer_app`.
  - Banner baru yang diaktifkan langsung tampil di carousel beranda `customer_app`.

---

#### ISSUE-30: Admin Web — Monitoring Transaksi & Penyelesaian Komplain Dasar
* **Dependensi:** `ISSUE-28`, `ISSUE-14`
* **Target Lokasi:** `apps/admin_web/lib/features/transactions/`, `complaints/`
* **Referensi Aturan:** `FR-A03`, `US-A4`
* **Tujuan:** Memungkinkan Admin mengawasi seluruh transaksi berjalan dan menindaklanjuti komplain pelanggan/merchant.
* **Task Checklist:**
  - [ ] **Halaman Monitoring Transaksi:** DataTable berpaginasi menampilkan nomor order, nama toko, pelanggan, metode (`Pick-up` / `Delivery`), metode bayar, nominal, dan status terkini; filter berdasarkan status, toko, dan rentang tanggal.
  - [ ] **Halaman Detail Transaksi:** Timeline perubahan status (`order_status_logs`) untuk investigasi cepat jika ada selisih/kendala.
  - [ ] **Halaman Komplain:** Daftar komplain (`open`, `in_progress`, `resolved`, `rejected`), tombol tindak lanjut untuk mengubah status dan mengisi `admin_resolution_note`, serta tautan cepat WA ke pelapor/toko jika dibutuhkan.
* **Guardrails:**
  - Pastikan tabel pada layar kecil dibungkus scroll horizontal terkontrol atau berubah ke card list agar halaman tidak rusak.
* **Acceptance Criteria:**
  - Admin dapat memfilter transaksi `CANCELLED` atau `PENDING` dan menyelesaikan komplain dari `open` ke `resolved`.

---

#### ISSUE-31: Pengujian End-to-End (E2E), Audit Aturan, & Persiapan Rilis MVP
* **Dependensi:** `ISSUE-01` s/d `ISSUE-30`
* **Target Lokasi:** Seluruh workspace
* **Referensi Aturan:** Seluruh 5 dokumen acuan (`PRD_JouFood.md` Goals & NFR, dan `2/3/4/5.Aturan *.md`)
* **Tujuan:** Memastikan seluruh alur bisnis utama berjalan mulus dari hulu ke hilir dan tidak ada pelanggaran aturan teknis sebelum uji lapangan di Kecamatan Sijunjung.
* **Task Checklist:**
  - [ ] **Uji Alur E2E Skenario 1 (Pick-up Sukses):** Customer register/login -> cari toko -> tambah menu -> checkout Pick-up COD -> Merchant dapat notif FCM -> Merchant terima (`COOKING`) -> Customer cek tombol batal sudah nonaktif -> Merchant klik Siap Diambil -> Merchant verifikasi kode 4 digit -> `COMPLETED` -> Customer beri rating 5 -> Laporan omzet Merchant bertambah -> Admin memantau transaksi.
  - [ ] **Uji Alur E2E Skenario 2 (Delivery Toko):** Toko aktifkan Delivery + ongkir flat/zona -> Customer checkout Delivery -> Merchant antar (`OUT_FOR_DELIVERY`) -> Selesai (`COMPLETED`).
  - [ ] **Uji Alur E2E Skenario 3 (Auto-Cancel & 3x Ignore):** Buat order `PENDING`, biarkan lewat batas waktu -> Cron membatalkan otomatis (`CANCELLED`), Customer mendapat notif. Ulangi 3x pada toko yang sama -> `is_temporarily_closed` aktif.
  - [ ] **Audit Checklist 4 File Aturan:**
    - Tidak ada `SELECT *`, `FLOAT` untuk uang, hardcoded hex color di widget, `password_hash` bocor di JSON, atau stack trace bocor di `NODE_ENV=production`.
    - `npm test` & `npm run build` di `backend/` lulus 100%; `flutter analyze` & `flutter test` di `joufood_core` + 3 aplikasi lulus 100%.
  - [ ] Siapkan konfigurasi deployment produksi (`.env` production checklist, reverse proxy Nginx agar Admin Web + Backend satu domain untuk `SameSite=Strict` cookie, proses manager PM2/Docker untuk Node.js & cron).
* **Acceptance Criteria:**
  - Seluruh skenario E2E lulus tanpa error konsol/server.
  - Target waktu checkout Customer dari buka beranda hingga klik pesan teruji di bawah 2 menit.
