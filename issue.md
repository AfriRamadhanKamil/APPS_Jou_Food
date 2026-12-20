# Panduan & Tahapan Implementasi Frontend (UI & Client App) — JouFood

> **Fokus Dokumen:** Dokumen ini **khusus membahas perancangan dan implementasi Frontend / Antarmuka Pengguna (UI, State Management, API Client, Form UX, & Aksesibilitas)** untuk seluruh klien JouFood berdasarkan:
> 1. [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (v1.0 Draft · 20 Desember 2026)
> 2. [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (v1.0 Draft · 20 Desember 2026)
> 3. [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md)
>
> Disusun bertahap agar **junior programmer** maupun **model AI yang lebih kecil/murah** dapat membangun antarmuka yang modular, responsif, tahan sinyal lemah, bertipe ketat (*type-safe*), dan bebas hardcoded styling.

---

## 0. Konteks, Audit Kondisi Kode Saat Ini, & Penyelarasan Aturan

### 0.1 Audit Kondisi Repositori Saat Ini (Wajib Dibaca Sebelum Ngoding)

1. **Kondisi Paket & Aplikasi Frontend Saat Ini (Masih Prototype Blueprint Lama):**
   - `packages/joufood_core/`: baru berisi kerangka dasar (`app_theme.dart` dengan warna primer biru generik, `dio_client.dart`, `token_storage.dart`, `app_button.dart`, `state_view.dart` tanpa skeleton, `formatters.dart`), dan **belum memiliki** `AppTextField`, `ConfirmDialog`, `AppSnackbar`, `AppNetworkImage`, model Dart bertipe ketat, maupun `OfflineBanner`.
   - **Bug Penting di `packages/joufood_core/lib/network/dio_client.dart`:**
     - Pada error interceptor `401`, pemanggilan `POST /auth/refresh` belum mengirimkan `data: { 'refresh_token': ... }` untuk klien `mobile`, serta masih memakai flag boolean `_refreshing` sederhana (bukan `QueuedInterceptor`/lock, sehingga request paralel saat token expired akan gagal).
     - `base_url_io.dart` masih meng-hardcode IP LAN lokal (`192.168.1.16`).
   - `apps/customer_app/lib/main.dart` & `apps/merchant_app/lib/main.dart`: masih berupa **1 file tunggal** (~200–260 baris) yang mencampur UI, `DioClient`, dan `Map<String, Object?>` mentah, serta masih memanggil endpoint blueprint lama (`/stores`, `/merchant/orders`, login `{ identifier, password }` tanpa `actor_type` dan tanpa OTP WhatsApp) — **melanggar `5.Aturan Frontend.md` §1**.
   - **Ketidaksesuaian Stack di `apps/admin_web/`:**
     - Folder `apps/admin_web/` saat ini berisi prototype **Flutter Web** (`lib/main.dart`), padahal [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (§1) menetapkan:
       * **JouFood Customer:** **Flutter (mobile)** (`apps/customer_app`)
       * **JouFood Merchant:** **Flutter (mobile)** (`apps/merchant_app`)
       * **JouFood Admin:** **React.js (website)**
     - Oleh karena itu, dalam roadmap ini `apps/admin_web/` dimigrasikan/dibangun ulang memakai **React.js + TypeScript + Vite + Tailwind CSS + Axios** sesuai ketetapan PRD dan mencakup seluruh aturan web semantik pada `5.Aturan Frontend.md`!

2. **Catatan Sinkronisasi Kontrak API Backend Saat Ini (`backend/src/modules/`):**
   Backend REST API sudah memiliki sebagian besar endpoint di `/api/v1/*`, namun pengembang Frontend wajib mencatat hal berikut agar tidak terjebak:
   - **Auth:** Login memakai `POST /api/v1/auth/login` dengan `{ actor_type: "USER" | "MERCHANT" | "ADMIN", email, password }`, dan registrasi memakai OTP WhatsApp (`/auth/otp/request` & `/auth/otp/verify`).
   - **Katalog Customer:** memakai `GET /api/v1/categories`, `GET /api/v1/menus`, `GET /api/v1/menus/:id`, `GET /api/v1/merchants/:id` (bukan `/stores`).
   - **Beberapa Endpoint Backend yang Belum Lengkap / Perlu Dilengkapi Paralel di Backend Sebelum Integrasi Penuh Layar Terkait:**
     - Di `orders.routes.ts`: route `POST /api/v1/orders/:id/payment-claim` saat ini terdefinisi di dalam handler `POST /:id/refund-dispute` (bug nesting di backend), dan `POST /api/v1/orders/preview` baru mengembalikan echo input tanpa kalkulasi ongkir/total.
     - Di `merchant.routes.ts`: `GET /me/orders/:id`, `POST /me/orders/:id/reject`, `POST /me/orders/:id/confirm-qris`, `POST /me/orders/:id/dispatch-or-ready`, `POST /me/orders/:id/fail-pickup`, `GET /me/refunds`, `PUT /me/menus/:id`, CRUD toppings, dan `GET /me/reports/sales` belum tersedia sebagai route.
     - Di `admin.routes.ts`: `GET /merchants/:id`, `PATCH /customers/:id/status`, `GET /appeals`, `GET/PATCH /complaints`, `GET /refunds`, dan `GET /orders` belum tersedia sebagai route.
   - *Aturan Kerja Frontend:* Buat lapisan `Repository` / `API Service` yang terisolasi per fitur + fixture mock data untuk unit test, dan laporkan/sinkronkan kontrak endpoint di atas jika backend belum dilengkapi.

3. **Batas Scope Dokumen Ini:** Hanya mencakup UI, State Management, Client Routing, API Client & Models, Form Validation, Offline/Cache UX, Aksesibilitas, dan Frontend Tests untuk Customer App, Merchant App, dan Admin Web. *Implementasi server Node.js & skema MySQL berada di luar scope dokumen ini.*

### 0.2 Penyelarasan Stack & Aturan Frontend (`5.Aturan Frontend.md`)

| Aspek | Flutter (`customer_app` & `merchant_app` + `joufood_core`) | React.js (`admin_web`) |
|---|---|---|
| **Arsitektur & Pemisahan** | `lib/features/<fitur>/{data,providers,widgets,screens}` — Screen hanya presentational; logika API & state di `ChangeNotifier` (`provider`). | `src/features/<fitur>/{services,hooks,components,pages}` — Page/Component presentational; logika API & state di `Custom Hooks`. |
| **Strict Type Safety** | Model immutable (`fromJson`/`toJson`). **Dilarang** `dynamic` atau `Map<String, Object?>` mentah di widget/screen. | TypeScript `strict: true`. Interface eksplisit untuk `props`, state, & API response. **Dilarang** `any`. |
| **Design Tokens** | `AppColors`, `AppSpacing` (4, 8, 16, 24, 32), `AppTypography`, `AppTheme` (`ThemeData`). **Dilarang** `Color(0xFF...)` di widget. | `tailwind.config.ts` & CSS variables (palet warna, skala font, spacing kelipatan `4px`). **Dilarang** hex inline di JSX/CSS komponen. |
| **4 UI States Wajib** | `StateView` (Loading skeleton/shimmer, Empty + CTA, Error + tombol *"Coba Lagi"*, Success). | `<StateBoundary>` (Loading skeleton, Empty + CTA, Error + tombol *"Coba Lagi"*, Success). |
| **Centralized API Client** | `DioClient` tunggal (`joufood_core`) + `QueuedInterceptor` refresh token + `MobileTokenStorage` (`flutter_secure_storage`). | `apiClient` (`axios.create`) tunggal + `withCredentials: true` + `in-memory` access token + queue interceptor `401`. |
| **Debouncing & Optimistic UI** | `Debouncer` (`>= 350ms`) di pencarian menu/toko; Optimistic UI pada toggle toko & stok/aktif menu. | `useDebounce` (`>= 350ms`) di pencarian tabel; Optimistic UI pada toggle ringan jika relevan. |
| **A11y & Responsif** | `SafeArea`, aman dari keyboard (`SingleChildScrollView`), area sentuh minimal **`44x44px`**, kontras tinggi. | Semantic HTML (`<header>`, `<nav>`, `<main>`, `<button>`), `<label>` tiap input, `alt` tiap gambar, navigasi keyboard (`Tab`, `Enter`, `Esc`), responsif mobile/tablet/desktop tanpa horizontal overflow. |

### 0.3 Larangan Keras (Global Guardrails Frontend)
* **Dilarang** menulis satu file halaman (`page`/`screen`) sepanjang ratusan baris berisi UI + pemanggilan HTTP langsung seperti di `main.dart` saat ini.
* **Dilarang** memakai `Color(0xFF...)`, hex `#123456`, atau padding/margin angka acak di luar Design Tokens.
* **Dilarang** memakai tipe `any` (TypeScript) atau `dynamic` / `Map` mentah di UI (Flutter).
* **Dilarang** menyimpan access/refresh token di `SharedPreferences`, `localStorage`, atau `sessionStorage`!
* **Dilarang** membiarkan tombol submit bisa diklik ganda saat request berjalan (wajib disabled + loading indicator).
* **Dilarang** membuat fitur di luar Scope v1 (`PRD` §8): tidak ada form Rating/Ulasan, tidak ada Voucher/Poin Loyalitas, tidak ada Chat in-app (hanya tombol pintas WhatsApp), tidak ada Peta Pelacakan Kurir Live, dan target mobile fokus Android 8.0+ (belum rilis iOS).

> **Template Prompt untuk AI Model Lebih Murah per Tahap:**
> *"Baca `issue.md` hanya pada bagian `FE-XX` beserta `docs/5.Aturan Frontend.md`. Patuhi seluruh Design Tokens, 4 UI States wajib, strict types, pemisahan UI vs Provider/Hook, dan Global Guardrails. Setelah selesai, jalankan linter/analyzer dan test yang tercantum di Acceptance Criteria."*

---

## 1. Struktur Monorepo Frontend Target

```text
APPS_Jou_Food/
├── packages/joufood_core/              # Shared Flutter Core (Customer + Merchant)
│   └── lib/
│       ├── config/                     # app_colors.dart, app_spacing.dart, app_typography.dart, app_theme.dart
│       ├── network/                    # dio_client.dart (QueuedInterceptor), api_response.dart, api_exception.dart, realtime_client.dart
│       ├── storage/                    # token_storage.dart, local_cache.dart (cache menu & offline flag)
│       ├── models/                     # UserModel, MerchantModel, MenuModel, OrderModel, ComplaintModel, AppealModel, dll.
│       ├── utils/                      # formatters.dart (Rupiah bulat, WIB), debouncer.dart, validators.dart
│       └── widgets/                    # app_button.dart, app_text_field.dart, state_view.dart (skeleton), confirm_dialog.dart, app_snackbar.dart, app_network_image.dart, offline_banner.dart
├── apps/customer_app/                  # Flutter Mobile Pelanggan (Android 8.0+)
│   └── lib/
│       ├── app/                        # router.dart (go_router), providers.dart, app.dart
│       └── features/                   # auth/, home/, store_menu/, cart/, checkout/, payment_qris/, orders/, history/, settings/
├── apps/merchant_app/                  # Flutter Mobile Toko/UMKM (Android 8.0+)
│   └── lib/
│       ├── app/                        # router.dart (go_router), providers.dart, app.dart
│       └── features/                   # auth/, reports/, orders/, menus/, settings/
└── apps/admin_web/                     # React.js + Vite + TypeScript + Tailwind CSS (Migrasi dari Flutter Web)
    └── src/
        ├── config/                     # env.ts, constants.ts
        ├── services/                   # apiClient.ts (Axios + Cookie HttpOnly refresh), authService.ts
        ├── types/                      # Strict TS interfaces untuk Admin, Merchant, Customer, Order, Fraud, Appeal, Complaint, Setting, AuditLog
        ├── hooks/                      # useDebounce.ts, useAsyncState.ts, custom feature hooks
        ├── components/                 # Button, InputField, SelectField, Modal/ConfirmModal, DataTable, StateBoundary, Toast, Layout (Header/Sidebar/Main)
        └── features/                   # auth/, dashboard/, merchants/, customers/, moderation/, complaints_refunds/, orders/, settings/, audit_logs/
```

---

## 2. Tahapan Implementasi Frontend (15 Issue Terurut)

---

### TAHAP 0: Fondasi Shared Flutter Core (`packages/joufood_core`)

#### FE-01: Design Tokens Lengkap, Atomic Widgets, & Strict Dart Models (`joufood_core`)
* **Dependensi:** Tidak ada (mulai dari sini)
* **Target File:** `packages/joufood_core/lib/config/*`, `widgets/*`, `models/*`, `utils/*`, `joufood_core.dart`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1, §2, §3, §4, §5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (§7 Koneksi lemah & Kegunaan)
* **Tujuan:** Melengkapi shared core Flutter agar aplikasi Customer & Merchant konsisten secara visual, bertipe ketat, dan mematuhi 4 UI states + area sentuh minimal `44x44px`.
* **Task Checklist:**
  - [ ] Pecah `app_theme.dart` menjadi file tokens terstruktur (`app_colors.dart` termasuk warna warning merah wajib QRIS & status badge, `app_spacing.dart` kelipatan `4.0`/`8.0`, `app_typography.dart`, `app_theme.dart` Material 3).
  - [ ] Perbarui `StateView` di `widgets/state_view.dart`:
    - **Loading State:** tampilkan widget **skeleton loader** (atau `loadingBuilder` kustom untuk daftar kartu) — hindari layar kosong.
    - **Empty State:** terima `emptyTitle`, `emptyMessage`, serta tombol aksi opsional (`emptyActionLabel` + `onEmptyAction`).
    - **Error State:** tampilkan pesan kesalahan bahasa Indonesia yang ramah beserta tombol **"Coba Lagi"** (`minHeight: 44`).
  - [ ] Tambahkan Atomic Widgets baru (`minTouchTarget >= 44x44px`):
    - `AppTextField`: dukungan label aksesibel, validasi real-time inline (`errorText` di bawah input), `maxLength` counter.
    - `ConfirmDialog`: modal konfirmasi standar sebelum aksi destruktif / kritis.
    - `AppSnackbar`: helper toast/snackbar konsisten (sukses, peringatan, error).
    - `AppNetworkImage`: wrapper `CachedNetworkImage` dengan placeholder, `memCacheWidth` untuk hemat RAM HP kelas menengah ke bawah, dan fallback icon error (serta dukungan `headers: {'Authorization': 'Bearer ...'}` untuk gambar privat di Merchant!).
    - `OfflineBanner`: banner indikator status koneksi terputus / mode cache.
  - [ ] Perbarui `CurrencyFormatter`: format bilangan bulat Rupiah (`Rp18.000`, tanpa desimal `,00`), dan helper format waktu ke **WIB (`UTC+7`)**.
  - [ ] Buat model Dart immutable bertipe ketat di `lib/models/` (tanpa `dynamic` di UI, parsing aman untuk angka/string `BigInt` dari JSON): `UserModel`, `MerchantModel`, `ShippingRateModel`, `CategoryModel`, `MenuModel`, `MenuToppingModel`, `OrderModel`, `OrderItemModel`, `OrderStatusLogModel`, `ComplaintModel`, `AppealModel`, `SalesReportModel`.
* **Guardrails:**
  - **Dilarang** memakai `Color(0xFF...)` atau angka jarak acak di widget selain file token (`app_colors.dart`, `app_spacing.dart`).
  - **Dilarang** mengekspor tipe `dynamic` pada parameter model/widget.
* **Acceptance Criteria:**
  - `flutter analyze` pada `packages/joufood_core` 0 error & 0 warning.
  - Widget test membuktikan `StateView` merender 4 kondisi (Loading, Empty+CTA, Error+Retry, Success) dan `AppButton` memiliki dimensi sentuh `>= 44px` serta menonaktifkan klik saat `isLoading: true`.

---

#### FE-02: Perbaikan `DioClient` (Refresh Queue + Retry Sinyal Lemah), Cache Lokal, & Realtime Client
* **Dependensi:** `FE-01`
* **Target File:** `packages/joufood_core/lib/network/*`, `packages/joufood_core/lib/storage/local_cache.dart`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§3, §4 Cache Awareness), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-S-05`, §7 Koneksi lemah)
* **Tujuan:** Memperbaiki bug refresh token di `DioClient`, menambahkan retry otomatis untuk request GET saat sinyal seluler lemah, menyediakan cache menu lokal, dan client pembaruan status real-time.
* **Task Checklist:**
  - [ ] Perbaiki `dio_client.dart`:
    - Gunakan `QueuedInterceptor` (dari `dio`) agar jika 3 request API paralel menerima `401`, hanya **1** panggilan `POST /auth/refresh` yang berjalan sementara 2 lainnya mengantre lalu diulang dengan token baru.
    - Saat `clientType == 'mobile'`, **wajib** kirim `data: {'refresh_token': await tokenStorage.readRefreshToken()}` pada `POST /auth/refresh`!
    - Tambahkan callback `VoidCallback? onSessionExpired` ketika refresh token gagal/habis agar UI otomatis mengarahkan user ke layar Login.
    - Tambahkan retry otomatis (maksimal 2x dengan exponential backoff `500ms`, `1500ms`) **hanya** untuk metode `GET` yang mengalami `connectionError` / `receiveTimeout` (ramah sinyal 4G Sijunjung, `PRD` §7).
  - [ ] Perbaiki `base_url_io.dart`: gunakan `http://10.0.2.2:3000/api/v1` sebagai default Android emulator (bukan IP LAN hardcode `192.168.1.16`), dan prioritaskan `--dart-define=API_BASE_URL=...`.
  - [ ] Buat `ApiException` & `ApiResponse<T>` / `PaginatedResponse<T>` (`meta: PaginationMeta`) yang mengubah `DioException` menjadi pesan error Bahasa Indonesia ramah pengguna.
  - [ ] Buat `LocalCacheService` (misal `shared_preferences` atau file JSON ringan hanya untuk cache daftar kategori/menu non-sensitif — **jangan pernah** simpan token di sini!) dengan flag `isFromCache` & timestamp untuk mendukung `PRD` §7 (*ada cache menu*).
  - [ ] Buat `RealtimeClient`: koneksi SSE `GET /api/v1/realtime/events` (header `Authorization: Bearer ...`) dengan auto-reconnect + fallback polling saat SSE terputus.
* **Guardrails:**
  - **Dilarang** mengulang (auto-retry) request `POST`/`PUT`/`PATCH`/`DELETE` secara otomatis kecuali jika jelas punya `Idempotency-Key`!
  - **Dilarang** menyimpan `access_token` atau `refresh_token` di `LocalCacheService` (`SharedPreferences`); token tetap eksklusif di `MobileTokenStorage` (`flutter_secure_storage`).
* **Acceptance Criteria:**
  - Unit test dengan mock `Dio` adapter membuktikan: 2 request paralel `401` hanya memanggil `/auth/refresh` 1 kali (dengan `refresh_token` di body mobile) dan keduanya sukses ter-retry.
  - Request `GET` yang timeout sekali otomatis di-retry hingga berhasil.

---

### TAHAP 1: Aplikasi Mobile Pelanggan (`apps/customer_app` — Flutter)

#### FE-03: Refactor Struktur `customer_app`, Routing (`GoRouter`), Auth, OTP WA, & Status Akun
* **Dependensi:** `FE-02`
* **Target File:** `apps/customer_app/lib/app/*`, `apps/customer_app/lib/features/auth/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1–§5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-C-01`–`03`, `FR-C-43`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-05.4`, `BR-05.9`–`11`, `BR-06`, `BR-12.1`)
* **Tujuan:** Memecah prototipe `main.dart` menjadi arsitektur modular (`Provider` + `Repository` + `Screen`) dengan alur Auth, OTP WhatsApp 6 digit, dan penanganan akun terblokir/cooldown.
* **Task Checklist:**
  - [ ] Hapus kode UI monolitik dari `apps/customer_app/lib/main.dart`; pindahkan setup ke `app/app.dart`, `app/router.dart` (`StatefulShellRoute` untuk 4 tab navbar kiri-ke-kanan: **Beranda · Pesanan · Riwayat · Pengaturan**), dan `MultiProvider`.
  - [ ] Buat `AuthRepository` & `AuthProvider`:
    - Login (`POST /api/v1/auth/login` dengan `actor_type: "USER"`, `email`, `password`). Jika server membalas `403` akun belum verifikasi OTP, arahkan langsung ke layar OTP (`BR-06.4`).
    - Register (`actor_type: "USER"`, `nama`, `email`, `no_wa`, `password`, checkbox wajib **Syarat & Ketentuan** serta **Kebijakan Privasi** `accept_tnc` & `accept_privacy` per `BR-12.1`).
    - Kirim & Verifikasi OTP 6 digit (`POST /auth/otp/request` & `/otp/verify`) dengan countdown resend **60 detik** (`BR-06.3`).
    - Lupa Password via OTP WhatsApp (`POST /auth/forgot-password`).
    - Registrasi FCM token perangkat (`POST /devices/tokens`) setelah login sukses, dan hapus saat logout.
  - [ ] Buat UI Screens terpisah (aman dari keyboard via `SafeArea` + `SingleChildScrollView`, validasi real-time di bawah field, `AppButton` anti double-submit):
    - `LoginScreen`, `RegisterScreen`, `OtpVerifyScreen`, `ForgotPasswordScreen`.
    - `BlockedAppealScreen`: tampil bila `statusAkun == 'DIBLOKIR'`, menampilkan alasan dan form **Ajukan Banding** (`POST /api/v1/customers/appeals`, `FR-C-43`).
* **Guardrails:**
  - File `*Screen` dilarang memanggil `Dio` langsung — semua komunikasi API lewat `AuthRepository` & `AuthProvider`.
* **Acceptance Criteria:**
  - Customer bisa register (wajib centang S&K & Privasi), verifikasi OTP 6 digit, login, dan mempertahankan sesi setelah app di-restart.
  - Menekan tombol Masuk saat loading tidak memicu request login kedua.

---

#### FE-04: Beranda Customer — GPS Terdekat, Search Debounced `350ms`, Kategori, Cache, & Detail Menu
* **Dependensi:** `FE-03`
* **Target File:** `apps/customer_app/lib/features/home/*`, `apps/customer_app/lib/features/store_menu/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1, §3, §5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-C-10`–`12`, §7 Performa/Koneksi Lemah), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-04.2`, `BR-07.3`)
* **Tujuan:** Menampilkan etalase menu dari toko terdekat di Kecamatan Sijunjung dengan cepat pada jaringan 4G, lengkap dengan cache saat sinyal lemah dan debounced search.
* **Task Checklist:**
  - [ ] Tambahkan paket lokasi (`geolocator`) + peta gratis OpenStreetMap (`flutter_map` + `latlong2` — sesuai `PRD` §7 biaya Rp0).
  - [ ] Buat `CatalogRepository` & `HomeProvider`:
    - Muat lokasi GPS perangkat (`lat`, `lng`) dan simpan koordinat terakhir (fallback manual pilih pin di peta Sijunjung bila izin GPS ditolak).
    - Muat daftar `categories` (`GET /api/v1/categories`) dan daftar `menus` berpaginasi (`GET /api/v1/menus?lat=...&lng=...&page=...&limit=15&category_id=...&search=...`).
    - Simpan hasil halaman pertama ke `LocalCacheService`: jika jaringan mati/lemah, tampilkan data cache + `OfflineBanner` *"Menampilkan data tersimpan (offline)"*.
    - Search bar menggunakan `Debouncer(delay: Duration(milliseconds: 350))` (`>= 300ms`).
  - [ ] Pecah komponen modular (`widgets/`):
    - `LocationBar` (tampilkan status GPS/koordinat + tombol ubah pin).
    - `CategoryFilterChips` (Semua, Makanan, Minuman, Camilan, dll.).
    - `MenuGridCard`: thumbnail lazy-load (`AppNetworkImage`), nama menu, nama toko, kategori, harga (`Rp`), jarak toko (`1.2 km`), serta **visual status jelas**: kartu abu-abu non-interaktif berlabel **`Habis`** jika `is_habis` (`BR-04.2`), dan label **`Toko Tutup`** jika `!is_toko_buka` (`BR-07.3`).
    - `StateView` menangani 4 state (Skeleton Grid saat loading, Empty + tombol *Reset Filter*, Error + tombol *Coba Lagi*, Success + infinite scroll pagination).
  - [ ] Buat `MenuDetailScreen` / BottomSheet (`GET /api/v1/menus/:id`) + `StoreDetailScreen` (`GET /api/v1/merchants/:id`):
    - Deskripsi menu, pilihan `menu_toppings` beserta harga tambahan, pemilih jumlah (`qty`), catatan (`maxLength: 200`, `BR-07.4`), dan tombol **Tambah ke Keranjang** (terkunci bila `Habis` atau `Toko Tutup`).
* **Guardrails:**
  - Daftar menu wajib memakai `ListView.builder` / `GridView.builder` dengan `ScrollController` pagination (dilarang merender ratusan item sekaligus tanpa pagination).
* **Acceptance Criteria:**
  - Mengetik cepat `"nasi goreng"` hanya mengirim 1 request API setelah berhenti mengetik >= 350ms.
  - Menu berstatus `Habis` tampil abu-abu dan tidak bisa ditambahkan ke keranjang.

---

#### FE-05: Keranjang 1-Toko, Checkout (`Delivery` / `Pick-up`), Pin Peta OpenStreetMap, & Timer 30 Detik COD
* **Dependensi:** `FE-04`
* **Target File:** `apps/customer_app/lib/features/cart/*`, `apps/customer_app/lib/features/checkout/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§3, §4), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-C-13`–`15`, Goals < 2 menit), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-01`, `BR-02.A`, `BR-03.1`, `BR-07`)
* **Tujuan:** Menyediakan alur keranjang hingga Buat Pesanan yang ringkas (target median < 2 menit) dengan validasi ulang di server dan proteksi anti-double-order.
* **Task Checklist:**
  - [ ] Buat `CartProvider`:
    - Terapkan aturan **1 Keranjang = 1 Toko (`BR-07.1`)**: jika menambah menu dari `merchant_id` berbeda saat keranjang terisi, tampilkan `ConfirmDialog` (*"Ganti Toko? Keranjang dari toko sebelumnya akan dikosongkan"*).
  - [ ] Buat `CheckoutProvider` & `CheckoutScreen` (aman keyboard & `SafeArea`):
    - Toggle **Delivery** vs **Pick-up** (`BR-01.1`).
    - Jika **Delivery**: widget peta **OpenStreetMap** (`flutter_map`) dengan pin tengah yang bisa digeser + input **Catatan Patokan** + alamat (`US-C-11`, `BR-01.6`).
    - Panggil `POST /api/v1/orders/preview` setiap kali tipe layanan atau pin lokasi berubah untuk mendapatkan jarak, ongkir, validasi radius, dan perubahan harga/stok terbaru (`BR-07.2` — tampilkan banner bila ada harga/stok berubah).
    - Jika jarak melebihi `max_radius_km` (Delivery) atau toko tutup: **kunci tombol Buat Pesanan** dan tampilkan teks persis `"Di luar jangkauan pengantaran toko"` / `"Toko Tutup"` (`BR-01.3`, `BR-07.3`).
    - Pilihan Metode Bayar (`BR-02.A`):
      - `COD / Bayar di Toko`: otomatis disabled jika total >= `Rp100.000` dengan keterangan wajib QRIS (`BR-02.2`).
      - `QRIS`: jika toko belum punya QRIS valid (`!qris_is_valid`), tampilkan keterangan *"Toko ini belum menerima QRIS"* (`BR-02.3`) dan kunci checkout bila total >= Rp100.000.
    - Tampilkan rincian transparan: Subtotal + Ongkir = Total Bayar (`FR-C-06`).
    - Saat tap **Buat Pesanan**: generate `Idempotency-Key` UUID per draft checkout (simpan di state sampai selesai/berubah agar retry tidak menggandakan pesanan!), nonaktifkan tombol (`isLoading: true`).
  - [ ] Buat `CodCancelTimerScreen` / Sheet (`DRAFT_TIMER_30S`, `FR-C-15`, `BR-03.1`):
    - Hitung mundur **30 detik** berdasarkan `expires_at` dari server, tombol **Batalkan Pesanan** (hanya di 30s), dan auto-transisi ke detail pesanan `MENUNGGU_KONFIRMASI` saat timer habis.
* **Guardrails:**
  - Jangan hitung jarak/ongkir final secara lokal sebagai kebenaran mutlak — selalu pakai angka hasil `POST /orders/preview` dan `POST /orders` dari server!
* **Acceptance Criteria:**
  - Menambah item dari toko kedua memunculkan `ConfirmDialog` sebelum mengganti keranjang.
  - Total >= Rp100.000 otomatis menonaktifkan pilihan COD.
  - Pin di luar radius toko mengunci tombol Buat Pesanan dengan pesan `"Di luar jangkauan pengantaran toko"`.

---

#### FE-06: Layar Pembayaran QRIS (`DINAMIS_KONVERSI` vs `STATIS_MANUAL`, Simpan QR, & Bukti Bayar)
* **Dependensi:** `FE-05`
* **Target File:** `apps/customer_app/lib/features/payment_qris/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§3, §4, §5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-C-16`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-02.C`, `BR-02.D`, `BR-03.2`)
* **Tujuan:** Memudahkan pelanggan membayar QRIS dengan satu HP (simpan QR ke galeri) atau mode cadangan statis manual dengan hitung mundur 15 menit.
* **Task Checklist:**
  - [ ] Tambahkan package render QR (`qr_flutter`) & simpan gambar (`gal` / `saver_gallery`) + `image_picker`.
  - [ ] Buat `QrisPaymentProvider` & `QrisPaymentScreen` (`MENUNGGU_BAYAR_QRIS`):
    - Tampilkan **Hitung Mundur 15 Menit** tersinkron dengan `expires_at` server; jika habis, tampilkan status Kedaluwarsa dan arahkan ke detail pesanan (*Laporkan Masalah Pesanan* bila terlanjur transfer, `BR-03.2`).
    - Tampilkan total bayar dalam teks besar; jika ada `kode_unik > 0`, tampilkan rincian *"Termasuk kode unik RpXX agar nominal tidak sama dengan pesanan lain"* (`BR-02.8`).
    - **Mode `DINAMIS_KONVERSI`:** render QR dari `qris_dynamic_string` via `QrImageView`; tombol **Upload Bukti Bayar** bersifat opsional.
    - **Mode `STATIS_MANUAL` (`BR-02.7`):** tampilkan gambar QRIS statis toko (fetch via header auth privat), teks peringatan besar agar mengetik nominal persis, tombol **Salin Nominal** (Clipboard + `AppSnackbar`), dan **wajib unggah foto bukti bayar** (`POST /api/v1/uploads` folder `payment_proofs`) sebelum tombol **Saya Sudah Bayar** aktif!
    - Tombol **Simpan QRIS ke Galeri** (`FR-C-16`) + tombol **Saya Sudah Bayar** (`AppButton` anti double-submit -> `POST /orders/:id/payment-claim`).
* **Guardrails:**
  - Pastikan semua tombol aksi QRIS (`Simpan QRIS`, `Salin Nominal`, `Unggah Bukti`, `Saya Sudah Bayar`) memiliki area sentuh `>= 44x44px`.
* **Acceptance Criteria:**
  - Pada `STATIS_MANUAL`, tombol *Saya Sudah Bayar* tetap nonaktif sebelum foto bukti bayar berhasil diunggah.
  - Tombol *Salin Nominal* menyalin angka bulat total bayar ke clipboard dan memunculkan snackbar konfirmasi.

---

#### FE-07: Tab Pesanan Aktif, Riwayat Faktur, Keluhan 7 Hari, & Pengaturan Customer
* **Dependensi:** `FE-03`, `FE-06`
* **Target File:** `apps/customer_app/lib/features/orders/*`, `history/*`, `settings/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1–§5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-C-20`–`23`, `FR-C-30`, `FR-C-40`–`43`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-03`, `BR-05.4`, `BR-06.5`, `BR-08`)
* **Tujuan:** Menyediakan pelacakan pesanan real-time, riwayat faktur lengkap, pelaporan kendala, serta manajemen akun & nomor WA pelanggan.
* **Task Checklist:**
  - [ ] **Tab Pesanan (`OrdersActiveScreen` & `OrderDetailScreen`):**
    - Subscribe ke `RealtimeClient` (SSE/polling) + FCM listener agar status (`MENUNGGU_KONFIRMASI` -> `DIPROSES` -> `DIANTAR`/`SIAP_DIAMBIL`) & timer estimasi toko (`BR-03.6`) ter-update otomatis tanpa harus keluar layar; dukung pull-to-refresh.
    - Tampilkan rincian menu, topping, catatan, lokasi antar, metode bayar, tipe layanan, status, dan `refund_status` (bila ditolak/batal QRIS).
    - Tombol **Batalkan Pesanan** (`ConfirmDialog`): hanya tampil/aktif saat `DRAFT_TIMER_30S`, `MENUNGGU_BAYAR_QRIS` (belum klaim bayar), atau `MENUNGGU_KONFIRMASI` (`COD`) (`BR-08.C.3`).
    - Tombol **Pesanan Diterima** (`ConfirmDialog` -> `POST /orders/:id/complete`) saat status `DIANTAR` / `SIAP_DIAMBIL`.
    - Tombol **Belum Terima Refund** (`POST /orders/:id/refund-dispute`) saat `refund_status == 'SUDAH_DIREFUND'` (`BR-08.D.6`).
    - Tombol **Laporkan Masalah Pesanan** (hanya muncul untuk pesanan `<= 7 hari`, `BR-08.E`) -> modal pilih 4 kategori + pesan -> `POST /api/v1/customers/complaints`.
  - [ ] **Tab Riwayat (`OrderHistoryScreen` & `InvoiceDetailScreen`):**
    - Daftar faktur berpaginasi urut terbaru ke terlama (`StateView`), detail faktur lengkap, serta tombol **Pesan Ulang** (masukkan item tersedia kembali ke `CartProvider`).
  - [ ] **Tab Pengaturan (`CustomerSettingsScreen`):**
    - Banner status cooldown (`COOLDOWN` beserta sisa waktu berakhir, `BR-05.4`) atau jumlah peringatan laporan valid (`BR-05.10`).
    - Form edit nama & email (`PATCH /customers/me`), ubah password (`POST /auth/change-password`), alur **Ganti Nomor WhatsApp** (`change-phone/request` + `change-phone/verify` OTP nomor baru, `BR-06.5`), atur pin alamat default, tombol Logout (`ConfirmDialog`).
* **Guardrails:**
  - **Jangan** membuat form Rating atau Ulasan (Out-of-Scope v1, `PRD` §8).
* **Acceptance Criteria:**
  - Pada status `DIPROSES`, tombol Batalkan Pesanan tidak tampil dan pelanggan diarahkan ke WhatsApp toko / Laporkan Masalah.
  - Seluruh layar menangani 4 UI states dan aman dari keyboard/SafeArea.

---

### TAHAP 2: Aplikasi Mobile Toko / UMKM (`apps/merchant_app` — Flutter)

#### FE-08: Refactor `merchant_app`, Auth Toko, Status Verifikasi, & Notifikasi Suara FCM
* **Dependensi:** `FE-02`
* **Target File:** `apps/merchant_app/lib/app/*`, `apps/merchant_app/lib/features/auth/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1–§5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-M-01`–`04`, `FR-M-21`, §7 Kegunaan), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-06.8`, `BR-11`)
* **Tujuan:** Membangun fondasi modular aplikasi Merchant lengkap dengan onboarding lokasi GPS toko, verifikasi OTP, gerbang status toko, serta notifikasi pesanan masuk bersuara nyaring.
* **Task Checklist:**
  - [ ] Hapus prototipe monolitik dari `apps/merchant_app/lib/main.dart`; atur `GoRouter` dengan 4 tab navbar: **Beranda · Pesanan · Kelola Menu · Pengaturan**, ditambah `MultiProvider`.
  - [ ] Buat `MerchantAuthProvider` & Screens:
    - Register Toko (`actor_type: 'MERCHANT'`): input nama toko, alamat + pin GPS **OpenStreetMap** (`flutter_map`), no WA, email, password, centang wajib S&K & Kebijakan Privasi (`BR-12.1`).
    - Verifikasi OTP WA (`REGISTER_MERCHANT`), Login (`actor_type: 'MERCHANT'`), Lupa Password via OTP.
    - **Status Banner / Gerbang `statusToko` (`BR-06.8`):** jika `MENUNGGU_VERIFIKASI`, izinkan Merchant membuka tab *Kelola Menu* dan *Pengaturan* untuk persiapan etalase, sambil menampilkan banner jelas dan mengunci penerimaan order; jika `DITOLAK`/`DITANGGUHKAN`, tampilkan `alasan_status_toko`.
  - [ ] Setup `firebase_messaging` + `flutter_local_notifications`:
    - Buat Android Notification Channel berprioritas tinggi (`joufood_new_order_alarm`, `Importance.max`, sound custom mengikuti volume perangkat) agar tetap berbunyi saat aplikasi di background/tertutup (`FR-M-21`, `BR-11`).
    - Deep-link saat notifikasi diklik langsung membuka detail pesanan masuk sehingga aksi terima maksimal **2 ketukan** (`PRD` §7).
    - Sertakan banner/panduan ringkas pengaturan penghemat baterai Android agar notifikasi tidak diblokir OS (`PRD` §9).
* **Guardrails:**
  - Pastikan semua tombol memiliki tinggi/area sentuh `>= 44x44px` agar mudah ditekan saat kasir/penjual sibuk di dapur.
* **Acceptance Criteria:**
  - Toko berstatus `MENUNGGU_VERIFIKASI` tetap dapat mengakses tab *Kelola Menu* untuk mengisi menu awal, namun tab *Pesanan* menampilkan status menunggu verifikasi admin.

---

#### FE-09: Beranda Laporan Toko & Tab Kelola Menu + Stok (`Optimistic UI`)
* **Dependensi:** `FE-08`
* **Target File:** `apps/merchant_app/lib/features/reports/*`, `apps/merchant_app/lib/features/menus/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1–§4), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-M-10`, `FR-M-30`, `FR-M-31`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-04`, `BR-09.4`)
* **Tujuan:** Menyediakan rekap omzet otomatis (Tunai vs QRIS, ongkir terpisah) dan manajemen menu/stok yang instan dipakai saat sibuk.
* **Task Checklist:**
  - [ ] **Tab Beranda (`MerchantReportsScreen` & `MerchantReportsProvider`):**
    - Filter periode: **Harian**, **Mingguan**, **Bulanan** (WIB).
    - Kartu ringkasan: total **Penjualan Menu** (`Rp`), total **Ongkir** terpisah (`BR-09.4`), total pesanan `SELESAI`, serta pemecahan **Tunai (COD) vs QRIS** + grafik tren sederhana (misal `fl_chart` atau custom lightweight bar chart).
    - Tangani 4 UI states via `StateView`.
  - [ ] **Tab Kelola Menu (`MerchantMenusScreen`, `MenuFormScreen`, & `MerchantMenuProvider`):**
    - Daftar menu berpaginasi + search bar `Debouncer(350ms)`.
    - **Optimistic UI** untuk toggle cepat `is_active` (`Switch` aktif/nonaktif menu) dan stepper/dialog cepat ubah `stok_harian` / `is_stok_unlimited` (`PATCH /merchants/me/menus/:id/stock`): ubah UI instan, lalu rollback + tampilkan `AppSnackbar` error jika request gagal!
    - Form Tambah/Edit Menu (`SafeArea` + validasi real-time): pilih/ambil foto (upload ke `/uploads` folder `menus`), nama, kategori dropdown, harga (integer Rupiah), deskripsi opsional, pilihan stok **Harian (angka)** vs **Selalu Tersedia**, serta sub-list CRUD **Topping & Harga Tambahan**.
    - Tombol hapus menu memakai `ConfirmDialog`.
* **Guardrails:**
  - Optimistic UI toggle wajib menyimpan nilai lama dan mengembalikannya jika API gagal.
* **Acceptance Criteria:**
  - Toggle aktif menu berubah seketika saat diketuk dan otomatis kembali ke posisi semula jika jaringan dimatikan (plus snackbar gagal).
  - Laporan menampilkan penjualan menu terpisah dari ongkir untuk Tunai vs QRIS.

---

#### FE-10: Tab Pesanan Toko, Peringatan Merah QRIS, Badge Reputasi, Refund, & Fraud Report
* **Dependensi:** `FE-08`, `FE-09`
* **Target File:** `apps/merchant_app/lib/features/orders/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1–§5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-M-20`–`27`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-02.E`, `BR-05.5`–`7`, `BR-08`, `BR-12.3`)
* **Tujuan:** Menyediakan layar pemrosesan pesanan harian yang aman dari salah konfirmasi QRIS, dilengkapi badge reputasi pelanggan dan alur refund/fraud.
* **Task Checklist:**
  - [ ] **Tab Pesanan (`MerchantOrdersScreen` & `MerchantOrdersProvider`):**
    - 5 filter status (`FR-M-20`): *Perlu Konfirmasi*, *Diproses*, *Diantar/Siap Ambil*, *Selesai*, *Ditolak/Batal*.
    - Terhubung ke `RealtimeClient` & FCM sehingga pesanan baru langsung muncul di atas + badge counter tab.
  - [ ] **Detail Pesanan Toko (`MerchantOrderDetailScreen`):**
    - Tampilkan **Badge Reputasi Anonim (`FR-M-22`, `BR-05.6`)**: `[Pengguna Baru]`, `[N Order Selesai]`, atau **`⚠️ [N Gagal Ambil/Bayar]`** (tanpa membocorkan identitas toko pelapor lain).
    - Tampilkan alamat + pin peta pelanggan (link buka peta) dan tombol pintas **Chat WhatsApp** (`url_launcher` ke `wa.me`) **hanya** untuk pesanan berjalan; setelah final tampilkan nomor tersamarkan dari server (`0812****789`, `BR-12.3`) dan sembunyikan tombol WA!
    - **Alur Aksi per Status (`FR-M-24`, `FR-M-25`):**
      - `MENUNGGU_KONFIRMASI` (**COD**): tombol **Terima** (pilih estimasi `15/30/45/60` menit -> `accept`) & **Tolak** (modal wajib pilih alasan `BR-08.2` + `ConfirmDialog`).
      - `MENUNGGU_KONFIRMASI` (**QRIS**): tampilkan foto bukti bayar privat (bila ada, via `AppNetworkImage` berheader auth), tampilkan **Kotak Peringatan Merah Wajib (`BR-02.12`)** tanpa opsi sembunyikan: *"Jangan tekan 'Konfirmasi Lunas & Terima' sebelum dana benar-benar masuk di aplikasi GoPay Merchant / mutasi rekening Anda."*, lalu tombol **Konfirmasi Lunas & Terima** (`confirm-qris`) atau **Tolak** (*Dana belum masuk / nominal tidak sesuai*).
      - `DIPROSES`: tombol **Tandai Diantar** / **Tandai Siap Diambil**, serta tombol **Batalkan Darurat** (modal wajib alasan + `ConfirmDialog`).
      - `DIANTAR` / `SIAP_DIAMBIL`: tombol **Tandai Selesai** atau **Tandai Gagal Diambil** (`ConfirmDialog` penjelasan status final & stok tidak kembali).
    - Tombol **Laporkan Pelanggan Iseng** (`FR-M-26`): aktif pada status final `<= 24 jam`, modal pilih 4 alasan + catatan wajib (`BR-05.7`).
  - [ ] **Daftar Refund Tertunda (`MerchantRefundsScreen`, `FR-M-27`):**
    - Tampilkan pesanan berstatus `MENUNGGU_REFUND` + batas waktu 24 jam, tombol **Dana Sudah Dikembalikan** (dengan modal opsional unggah bukti transfer ke `/uploads` folder `refund_proofs`).
* **Guardrails:**
  - Kotak peringatan merah QRIS **tidak boleh** memiliki checkbox *"Jangan tampilkan lagi"* (`BR-02.12`).
* **Acceptance Criteria:**
  - Pesanan QRIS `MENUNGGU_KONFIRMASI` selalu menampilkan peringatan merah sebelum tombol konfirmasi lunas.
  - Pada pesanan `SELESAI`, tombol Chat WhatsApp tidak tampil dan nomor pelanggan muncul dalam bentuk tersamarkan.

---

#### FE-11: Tab Pengaturan Toko — Buka/Tutup, Jadwal, Radius/Ongkir, & QRIS Statis
* **Dependensi:** `FE-08`
* **Target File:** `apps/merchant_app/lib/features/settings/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1–§4), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-M-40`–`44`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-01`, `BR-02.B`, `BR-09`)
* **Tujuan:** Memungkinkan Toko mengelola status buka/tutup, jam otomatis, skema ongkir tanpa celah, dan foto QRIS statis.
* **Task Checklist:**
  - [ ] Toggle manual **Buka / Tutup Toko** (`Optimistic UI` + rollback) serta toggle **Jadwal Operasional Otomatis** (`jam_buka` & `jam_tutup` via TimePicker, mendukung jam tutup lewat tengah malam `BR-09.1`).
  - [ ] Layar **Pengaturan Radius & Ongkir (`FR-M-42`, `BR-01.4`)**:
    - Slider/pilihan `max_radius_km` (`10`–`15` km).
    - Pilihan mode: `GRATIS_ONGKIR`, `RENTANG_JARAK` (editor baris `min_km`–`max_km` + `tarif_ongkir` dengan validasi real-time di UI jika ada celah/overlap sebelum disubmit!), atau `KELIPATAN_5KM` (input tarif per 5 km).
  - [ ] Layar **QRIS Toko (`FR-M-43`)**:
    - Tampilkan preview gambar QRIS statis milik toko (dimuat dari endpoint privat memakai header auth!), badge `qris_mode` (`DINAMIS_KONVERSI` / `STATIS_MANUAL`), tombol **Unggah / Ganti QRIS** (`PUT /merchants/me/qris` — tampilkan pesan error spesifik bila QR dinamis/rusak), dan **Hapus QRIS** (`ConfirmDialog`).
  - [ ] Layar Profil Toko (`nama_toko`, `alamat` + pin GPS, ganti nomor WA via OTP ulang, ubah password, Logout).
* **Guardrails:**
  - Validator UI pada `RENTANG_JARAK` wajib memblokir submit jika rentang akhir tidak sama dengan `max_radius_km` atau ada celah antar baris.
* **Acceptance Criteria:**
  - Menginput rentang `0–2 km` lalu `3–10 km` memunculkan pesan validasi langsung sebelum menekan Simpan.
  - Mengunggah gambar non-QRIS menampilkan pesan error yang mudah dipahami pengguna.

---

### TAHAP 3: Website Admin Platform (`apps/admin_web` — React.js + TypeScript + Tailwind CSS)

#### FE-12: Migrasi `apps/admin_web` ke React.js, Tailwind Design Tokens, Semantic Shell, & Cookie Auth
* **Dependensi:** Tidak bergantung pada Flutter apps (bisa dikerjakan paralel setelah API Auth & Admin siap)
* **Target File:** `apps/admin_web/` (gantikan prototipe Flutter Web lama dengan proyek Vite + React + TypeScript + Tailwind CSS)
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1–§5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (§1 `React.js(website)`, `FR-A-01`, `FR-A-02`)
* **Tujuan:** Menyelaraskan teknologi Admin Web dengan ketetapan `PRD JouFood.md` (`React.js`), membangun Design Tokens Tailwind, Axios `HttpOnly` cookie client, Semantic HTML layout responsif, dan Dashboard Overview.
* **Task Checklist:**
  - [ ] Arsipkan/hapus file prototipe Flutter Web lama di `apps/admin_web/` dan inisialisasi proyek **Vite + React + TypeScript (`strict: true`) + Tailwind CSS + React Router + Axios + Lucide React**.
  - [ ] Konfigurasi `tailwind.config.ts` dengan **Design Tokens** (warna brand/semantic, skala tipografi, spasi kelipatan `4px`).
  - [ ] Buat `src/services/apiClient.ts` (Axios instance terpusat):
    - `withCredentials: true`, header `X-Client-Type: web`.
    - Simpan `access_token` **hanya di memori JS** (dilarang `localStorage`/`sessionStorage`!).
    - Response interceptor `401`: antrekan request paralel selama 1 panggilan `POST /api/v1/auth/refresh` (cookie `HttpOnly` otomatis terkirim) berjalan; bila gagal, bersihkan sesi dan redirect ke `/login`.
  - [ ] Buat komponen atomik & aksesibel (`src/components/`):
    - `<Button>` (variants, `isLoading` disabled spinner anti double-submit), `<InputField>` (selalu punya `<label htmlFor>` + pesan error real-time di bawahnya), `<SelectField>`, `<ConfirmModal>` (navigasi keyboard + tutup via `Esc`), `<DataTable>` (responsif + pagination server-side), `<StateBoundary>` (**4 UI states wajib**: skeleton, empty + CTA, error + *"Coba Lagi"*, children), `<ToastContainer>`.
  - [ ] Buat `<AdminLayout>` dengan **Semantic HTML** (`<header>`, `<nav>`, `<main>`): sidebar permanen di desktop (`>= 1024px`), drawer toggle di tablet/mobile (`< 1024px`), dapat dioperasikan via keyboard, tanpa horizontal overflow.
  - [ ] Buat `LoginPage` (`actor_type: 'ADMIN'`, validasi real-time) + `DashboardPage` (`GET /api/v1/admin/dashboard`: kartu metrik `toko_aktif`, `toko_menunggu_verifikasi`, `pelanggan_terverifikasi`, antrean `fraud_menunggu`, `banding_menunggu`, `keluhan_baru`, `refund_terlambat_24h` dengan tombol pintas ke masing-masing halaman).
* **Guardrails:**
  - **Dilarang** memakai `any` di TypeScript, hex warna `#...` langsung di class Tailwind (`bg-[#...]`) atau inline style, maupun `<div onClick>` sebagai tombol (wajib `<button>`).
  - **Dilarang** menyimpan `access_token` di `localStorage` atau `sessionStorage`.
* **Acceptance Criteria:**
  - `tsc --noEmit` & `npm run build` di `apps/admin_web` lulus tanpa error.
  - Di layar `375px`, `768px`, dan `1366px`, tidak ada horizontal overflow (`scrollWidth <= clientWidth`).
  - Seluruh elemen form dan navigasi dapat dijangkau lewat tombol `Tab`, `Enter`, dan `Esc`.

---

#### FE-13: Admin Web — Verifikasi Toko, Daftar Pelanggan, Moderasi Laporan Fraud, & Banding
* **Dependensi:** `FE-12`
* **Target File:** `apps/admin_web/src/features/merchants/*`, `customers/*`, `moderation/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1–§5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-A-03`–`06`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-02.7`, `BR-05.8`–`12`, `BR-10.2`)
* **Tujuan:** Memberikan tim Admin panel kerja cepat untuk menyaring toko palsu, mengelola akun pelanggan, memvalidasi laporan iseng, dan memproses banding.
* **Task Checklist:**
  - [ ] **Halaman Manajemen Toko (`MerchantsPage` + custom hook `useMerchants`):**
    - Filter status (`MENUNGGU_VERIFIKASI`, `AKTIF`, `DITOLAK`, `DITANGGUHKAN`) + debounced search (`350ms`) + paginasi `<DataTable>`.
    - Tampilkan indikator peringatan bila sebuah toko memiliki >= 3 laporan fraud yang ditolak Admin (`BR-05.12`) agar mudah ditinjau/ditangguhkan!
    - Modal/Halaman Detail Toko (`lazy`-loaded route): tampilkan alamat, titik koordinat/link peta, status OTP WA, gambar QRIS statis (ambil via `apiClient.get(..., { responseType: 'blob' })` + `URL.createObjectURL` lalu `revokeObjectURL` saat unmount!), dropdown ubah `qris_mode` (`DINAMIS_KONVERSI` / `STATIS_MANUAL`), serta tombol **Setujui (`AKTIF`)**, **Tolak**, atau **Tangguhkan** (wajib isi alasan + `<ConfirmModal>`).
  - [ ] **Halaman Daftar Pelanggan (`CustomersPage` + `useCustomers`):**
    - Search debounced nama/email/no_wa, filter `status_akun` (`AKTIF`, `COOLDOWN`, `DIBLOKIR`, `DITANGGUHKAN`), tampilkan `jumlah_order_selesai` & `jumlah_laporan_valid`, tombol aksi **Tangguhkan** / **Buka Blokir** (`<ConfirmModal>`).
  - [ ] **Halaman Moderasi Fraud & Banding (`FraudReportsPage`, `AppealsPage`):**
    - Tab/Filter status `MENUNGGU`, `VALID`, `DITOLAK`; tampilkan detail faktur, alasan toko, catatan; tombol putuskan **Valid** / **Tolak** (catatan optional/wajib + `<ConfirmModal>`).
    - Halaman Banding (`AppealsPage`): tampilkan sisa batas SLA 3 hari kerja (`due_at`), pesan banding pelanggan, tombol **Terima Banding (Buka Blokir)** atau **Tolak Banding** (`<ConfirmModal>`).
* **Guardrails:**
  - Semua gambar QRIS & bukti bayar yang dimuat via `Blob URL` wajib dibersihkan dengan `URL.revokeObjectURL` saat modal ditutup agar tidak bocor memori.
* **Acceptance Criteria:**
  - Setiap tabel punya 4 UI states, pencarian ter-debounce >= 300ms, dan semua aksi ubah status dilindungi `<ConfirmModal>` + feedback `<Toast>`.

---

#### FE-14: Admin Web — Keluhan & Refund Tertunda, Monitoring Order, `system_settings`, & Audit Log
* **Dependensi:** `FE-12`
* **Target File:** `apps/admin_web/src/features/complaints_refunds/*`, `orders/*`, `settings/*`, `audit_logs/*`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1–§5), [docs/PRD JouFood.md](./docs/PRD%20JouFood.md) (`FR-A-07`–`10`), [docs/Aturan Bisnis JouFood.md](./docs/Aturan%20Bisnis%20JouFood.md) (`BR-08.D.7`, `BR-08.E`, `BR-10.1`, `BR-10.3`–`4`)
* **Tujuan:** Melengkapi panel pengawasan operasional, penyelesaian keluhan/refund tertunda, pengaturan parameter aturan dinamis, dan pelacakan audit log.
* **Task Checklist:**
  - [ ] **Halaman Keluhan & Refund Tertunda (`ComplaintsPage` & `RefundsQueuePage`):**
    - Daftar keluhan (`BARU`, `DIPROSES`, `SELESAI`), form ubah status & `catatan_admin`, serta pratinjau bukti bayar/refund privat (Blob URL).
    - Daftar antrean `MENUNGGU_REFUND` yang melewati batas **24 jam** (`refund_deadline_at`) atau disengketakan pelanggan (`refund_disputed_at`), lengkap dengan pintasan ke profil toko terkait agar Admin bisa menghubungi/menangguhkan toko (`BR-08.D.7`).
  - [ ] **Halaman Monitoring Pesanan (`OrdersMonitorPage`):**
    - Read-only murni (`BR-10.4`: **tanpa** tombol edit item/harga!), pencarian `faktur_code`, filter status, modal detail timeline `order_status_logs`.
  - [ ] **Halaman Pengaturan Parameter (`SystemSettingsPage`) & Audit Log (`AuditLogsPage`):**
    - Tampilkan seluruh 23 parameter `system_settings`. Tombol Edit hanya muncul/aktif untuk peran **`SUPER_ADMIN`** (`BR-10.1`), dilengkapi validasi tipe (integer >= 0 / boolean) dan `<ConfirmModal>`.
    - Halaman `AuditLogsPage` (`lazy`-loaded): filter per admin / `target_tipe`, tampilkan perbandingan `data_sebelum` vs `data_sesudah` dengan rapi.
* **Guardrails:**
  - Gunakan `React.lazy()` + `Suspense` untuk halaman yang jarang dibuka (`SystemSettingsPage`, `AuditLogsPage`) sesuai aturan optimasi performa render (`5.Aturan Frontend` §5).
* **Acceptance Criteria:**
  - Pengguna ber-role `ADMIN` biasa melihat `SystemSettingsPage` dalam mode *read-only*, sedangkan `SUPER_ADMIN` dapat menyimpan perubahan dengan `<ConfirmModal>`.

---

### TAHAP 4: Audit Kepatuhan Frontend, A11y, & Automated Testing

#### FE-15: Audit Aturan Frontend, Uji Responsivitas/A11y, & Automated Test Suite
* **Dependensi:** `FE-01` s/d `FE-14`
* **Target File:** `packages/joufood_core/test/*`, `apps/customer_app/test/*`, `apps/merchant_app/test/*`, `apps/admin_web/src/**/*.test.tsx`
* **Referensi Aturan:** [docs/5.Aturan Frontend.md](./docs/5.Aturan%20Frontend.md) (§1–§5)
* **Tujuan:** Memastikan seluruh kode Frontend (2 aplikasi Flutter + 1 React Web) bersih dari pelanggaran aturan UI, aksesibel, dan teruji otomatis.
* **Task Checklist:**
  - [ ] **Widget & Provider Tests (Flutter — `joufood_core`, `customer_app`, `merchant_app`):**
    - Test `StateView` 4 UI states, `DioClient` 401 refresh queue, `CartProvider` aturan 1-toko + konfirmasi, `CheckoutProvider` kunci COD >= Rp100rb & luar radius, `QrisPaymentScreen` wajib bukti pada `STATIS_MANUAL`, `MerchantMenuProvider` rollback Optimistic UI, dan `MerchantOrderDetailScreen` tampilan peringatan merah QRIS + penyembunyian chat pasca final.
    - Jalankan `flutter analyze` dan `flutter test` pada ketiga proyek Dart/Flutter hingga lulus 100%.
  - [ ] **Component & Hook Tests (React.js — `apps/admin_web` dengan Vitest + React Testing Library):**
    - Test `<StateBoundary>`, `apiClient` 401 refresh queue, validasi form login & prevensi double-submit, `<ConfirmModal>` `Esc` key handling, role guard `ADMIN` vs `SUPER_ADMIN` pada `SystemSettingsPage`.
    - Jalankan `npx tsc --noEmit`, `npm run lint`, `npm test`, dan `npm run build` di `apps/admin_web`.
  - [ ] **Checklist Audit Visual & A11y Manual:**
    - Verifikasi seluruh file `.dart` di `apps/*/lib/` tidak mengandung `Color(0xFF` atau `dynamic`.
    - Verifikasi seluruh tombol mobile `>= 44x44px`, seluruh form Flutter aman dari keyboard (`SafeArea` + scroll), dan `admin_web` bebas horizontal overflow di `375px`, `768px`, `1366px` dengan navigasi keyboard lancar.
* **Guardrails:**
  - **Dilarang** menonaktifkan lint rule (`// ignore: ...`, `@ts-ignore`, `eslint-disable`) untuk menyembunyikan pelanggaran type safety!
* **Acceptance Criteria:**
  - `flutter analyze` & `flutter test` lulus 100% di `packages/joufood_core`, `apps/customer_app`, dan `apps/merchant_app`.
  - `tsc --noEmit`, `npm test`, dan `npm run build` lulus 100% di `apps/admin_web`.

---

## 3. Ringkasan Checklist Penyelesaian (Definition of Done Frontend)

- [ ] `customer_app` & `merchant_app` memakai arsitektur modular (`Provider` + `Repository` + `Screen`), `SafeArea`, area sentuh `>= 44x44px`, serta `joufood_core` dengan `DioClient` `QueuedInterceptor` dan Design Tokens.
- [ ] `admin_web` dibangun dengan **React.js + TypeScript + Tailwind CSS**, semantic HTML, navigasi keyboard, Axios `HttpOnly` cookie `in-memory` token, dan responsif di mobile/tablet/desktop.
- [ ] Seluruh halaman pengambil data di ketiga aplikasi menangani **4 UI States wajib** (Loading skeleton, Empty + CTA, Error + *"Coba Lagi"*, Success).
- [ ] Pencarian memakai debouncing `>= 300ms`; toggle ringan memakai Optimistic UI; form memiliki validasi real-time, anti double-submit, toast/snackbar, dan modal konfirmasi.
- [ ] Alur kritis bisnis di UI terverifikasi: keranjang 1 toko, pin OpenStreetMap, batas COD < Rp100rb, QRIS `DINAMIS_KONVERSI`/`STATIS_MANUAL`, peringatan merah mutasi QRIS, badge reputasi anonim, serta moderasi & `audit_logs` Admin.
