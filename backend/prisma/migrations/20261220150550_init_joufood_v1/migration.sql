-- CreateTable
CREATE TABLE `users` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(100) NOT NULL,
    `email` VARCHAR(120) NOT NULL,
    `no_wa` VARCHAR(20) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `is_verified` BOOLEAN NOT NULL DEFAULT false,
    `status_akun` ENUM('AKTIF', 'COOLDOWN', 'DIBLOKIR', 'DITANGGUHKAN') NOT NULL DEFAULT 'AKTIF',
    `jumlah_order_selesai` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `jumlah_laporan_valid` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `daily_cancel_count` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `last_cancel_date` DATE NULL,
    `cooldown_until` DATETIME(3) NULL,
    `failed_login_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `tnc_accepted_at` DATETIME(3) NOT NULL,
    `privacy_accepted_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    UNIQUE INDEX `users_no_wa_key`(`no_wa`),
    INDEX `idx_users_status_deleted`(`status_akun`, `deleted_at`),
    INDEX `idx_users_cooldown`(`cooldown_until`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `merchants` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama_toko` VARCHAR(120) NOT NULL,
    `alamat` TEXT NOT NULL,
    `lat` DECIMAL(10, 7) NOT NULL,
    `lng` DECIMAL(11, 7) NOT NULL,
    `no_wa` VARCHAR(20) NOT NULL,
    `email` VARCHAR(120) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `is_verified` BOOLEAN NOT NULL DEFAULT false,
    `status_toko` ENUM('MENUNGGU_VERIFIKASI', 'AKTIF', 'DITOLAK', 'DITANGGUHKAN') NOT NULL DEFAULT 'MENUNGGU_VERIFIKASI',
    `alasan_status_toko` VARCHAR(255) NULL,
    `is_open_manual` BOOLEAN NOT NULL DEFAULT false,
    `auto_schedule_enabled` BOOLEAN NOT NULL DEFAULT false,
    `jam_buka` CHAR(5) NULL,
    `jam_tutup` CHAR(5) NULL,
    `max_radius_km` TINYINT UNSIGNED NOT NULL DEFAULT 10,
    `ongkir_mode` ENUM('GRATIS_ONGKIR', 'RENTANG_JARAK', 'KELIPATAN_5KM') NOT NULL DEFAULT 'GRATIS_ONGKIR',
    `tarif_kelipatan` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    `qris_image_url` VARCHAR(255) NULL,
    `qris_raw_string` TEXT NULL,
    `qris_is_valid` BOOLEAN NOT NULL DEFAULT false,
    `qris_mode` ENUM('DINAMIS_KONVERSI', 'STATIS_MANUAL') NOT NULL DEFAULT 'DINAMIS_KONVERSI',
    `unresponded_count` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `failed_login_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `tnc_accepted_at` DATETIME(3) NOT NULL,
    `privacy_accepted_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `merchants_no_wa_key`(`no_wa`),
    UNIQUE INDEX `merchants_email_key`(`email`),
    INDEX `idx_merchants_status_deleted`(`status_toko`, `deleted_at`),
    INDEX `idx_merchants_lat_lng`(`lat`, `lng`),
    INDEX `idx_merchants_nama`(`nama_toko`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `merchant_shipping_rates` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `merchant_id` BIGINT UNSIGNED NOT NULL,
    `min_km` DECIMAL(5, 1) NOT NULL,
    `max_km` DECIMAL(5, 1) NOT NULL,
    `tarif_ongkir` BIGINT UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    INDEX `idx_shipping_rates_merchant`(`merchant_id`, `min_km`, `max_km`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `admins` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(100) NOT NULL,
    `email` VARCHAR(120) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('SUPER_ADMIN', 'ADMIN') NOT NULL DEFAULT 'ADMIN',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `failed_login_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `admins_email_key`(`email`),
    INDEX `idx_admins_role_active`(`role`, `is_active`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `otp_codes` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `no_wa` VARCHAR(20) NOT NULL,
    `tujuan` ENUM('REGISTER_USER', 'REGISTER_MERCHANT', 'CHANGE_PHONE_USER', 'CHANGE_PHONE_MERCHANT', 'RESET_PASSWORD_USER', 'RESET_PASSWORD_MERCHANT') NOT NULL,
    `kode_hash` VARCHAR(255) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `used_at` DATETIME(3) NULL,
    `invalidated_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `idx_otp_wa_tujuan_created`(`no_wa`, `tujuan`, `created_at`),
    INDEX `idx_otp_expires`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refresh_tokens` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `actor_type` ENUM('USER', 'MERCHANT', 'ADMIN') NOT NULL,
    `user_id` BIGINT UNSIGNED NULL,
    `merchant_id` BIGINT UNSIGNED NULL,
    `admin_id` BIGINT UNSIGNED NULL,
    `token_hash` VARCHAR(255) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `revoked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `refresh_tokens_token_hash_key`(`token_hash`),
    INDEX `idx_rt_user`(`user_id`),
    INDEX `idx_rt_merchant`(`merchant_id`),
    INDEX `idx_rt_admin`(`admin_id`),
    INDEX `idx_rt_expires`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `device_tokens` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `owner_tipe` ENUM('USER', 'MERCHANT') NOT NULL,
    `user_id` BIGINT UNSIGNED NULL,
    `merchant_id` BIGINT UNSIGNED NULL,
    `fcm_token` VARCHAR(255) NOT NULL,
    `platform` ENUM('ANDROID', 'WEB') NOT NULL DEFAULT 'ANDROID',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `device_tokens_fcm_token_key`(`fcm_token`),
    INDEX `idx_device_user`(`user_id`),
    INDEX `idx_device_merchant`(`merchant_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `categories` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama` VARCHAR(60) NOT NULL,
    `slug` VARCHAR(80) NOT NULL,
    `urutan` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `categories_slug_key`(`slug`),
    INDEX `idx_categories_active_urutan`(`is_active`, `urutan`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menus` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `merchant_id` BIGINT UNSIGNED NOT NULL,
    `category_id` BIGINT UNSIGNED NOT NULL,
    `nama` VARCHAR(120) NOT NULL,
    `harga` BIGINT UNSIGNED NOT NULL,
    `deskripsi` TEXT NULL,
    `foto_url` VARCHAR(255) NULL,
    `stok_harian` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `stok_awal` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `is_stok_unlimited` BOOLEAN NOT NULL DEFAULT true,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    INDEX `idx_menus_merchant`(`merchant_id`, `is_active`, `deleted_at`),
    INDEX `idx_menus_category`(`category_id`),
    INDEX `idx_menus_nama`(`nama`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_toppings` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `menu_id` BIGINT UNSIGNED NOT NULL,
    `nama_topping` VARCHAR(80) NOT NULL,
    `harga_tambahan` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    INDEX `idx_menu_toppings_menu`(`menu_id`, `is_active`, `deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `orders` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `faktur_code` VARCHAR(20) NOT NULL,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `merchant_id` BIGINT UNSIGNED NOT NULL,
    `tipe_layanan` ENUM('DELIVERY', 'PICKUP') NOT NULL,
    `metode_bayar` ENUM('COD', 'QRIS') NOT NULL,
    `subtotal` BIGINT UNSIGNED NOT NULL,
    `ongkir` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    `kode_unik` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `total_bayar` BIGINT UNSIGNED NOT NULL,
    `jarak_km` DECIMAL(5, 1) NULL,
    `alamat_kirim` TEXT NULL,
    `lat_kirim` DECIMAL(10, 7) NULL,
    `lng_kirim` DECIMAL(11, 7) NULL,
    `patokan_kirim` VARCHAR(255) NULL,
    `catatan` VARCHAR(200) NULL,
    `status` ENUM('DRAFT_TIMER_30S', 'MENUNGGU_BAYAR_QRIS', 'MENUNGGU_KONFIRMASI', 'DIPROSES', 'DIANTAR', 'SIAP_DIAMBIL', 'SELESAI', 'DITOLAK', 'DIBATALKAN', 'GAGAL_DIAMBIL') NOT NULL,
    `dibatalkan_oleh` ENUM('PELANGGAN', 'TOKO', 'SISTEM') NULL,
    `alasan_status` VARCHAR(255) NULL,
    `qris_dynamic_string` TEXT NULL,
    `bukti_bayar_url` VARCHAR(255) NULL,
    `paid_claimed_at` DATETIME(3) NULL,
    `expires_at` DATETIME(3) NULL,
    `reminded_at` DATETIME(3) NULL,
    `estimasi_menit` SMALLINT UNSIGNED NULL,
    `processed_at` DATETIME(3) NULL,
    `dispatched_or_ready_at` DATETIME(3) NULL,
    `finalized_at` DATETIME(3) NULL,
    `refund_status` ENUM('TIDAK_PERLU', 'MENUNGGU_REFUND', 'SUDAH_DIREFUND', 'TIDAK_ADA_DANA') NOT NULL DEFAULT 'TIDAK_PERLU',
    `refund_deadline_at` DATETIME(3) NULL,
    `refund_proof_url` VARCHAR(255) NULL,
    `refunded_at` DATETIME(3) NULL,
    `refund_disputed_at` DATETIME(3) NULL,
    `idempotency_key` VARCHAR(64) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `orders_faktur_code_key`(`faktur_code`),
    INDEX `idx_orders_status_merchant_created`(`status`, `merchant_id`, `created_at`),
    INDEX `idx_orders_user_created`(`user_id`, `created_at`),
    INDEX `idx_orders_status_expires`(`status`, `expires_at`),
    INDEX `idx_orders_refund_status_deadline`(`refund_status`, `refund_deadline_at`),
    INDEX `idx_orders_merchant_qris_active`(`merchant_id`, `metode_bayar`, `status`, `total_bayar`),
    UNIQUE INDEX `uq_orders_user_idempotency`(`user_id`, `idempotency_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_items` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_id` BIGINT UNSIGNED NOT NULL,
    `menu_id` BIGINT UNSIGNED NOT NULL,
    `nama_menu_snapshot` VARCHAR(120) NOT NULL,
    `harga_snapshot` BIGINT UNSIGNED NOT NULL,
    `qty` INTEGER UNSIGNED NOT NULL,
    `catatan_topping` VARCHAR(255) NULL,
    `harga_topping_total` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    `subtotal_item` BIGINT UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `idx_order_items_order`(`order_id`),
    INDEX `idx_order_items_menu`(`menu_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_item_toppings` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_item_id` BIGINT UNSIGNED NOT NULL,
    `menu_topping_id` BIGINT UNSIGNED NULL,
    `nama_topping_snapshot` VARCHAR(80) NOT NULL,
    `harga_tambahan_snapshot` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `idx_order_item_toppings_item`(`order_item_id`),
    INDEX `idx_order_item_toppings_topping`(`menu_topping_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_status_logs` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_id` BIGINT UNSIGNED NOT NULL,
    `status_lama` VARCHAR(30) NULL,
    `status_baru` VARCHAR(30) NOT NULL,
    `aktor_tipe` ENUM('PELANGGAN', 'TOKO', 'ADMIN', 'SISTEM') NOT NULL,
    `user_id` BIGINT UNSIGNED NULL,
    `merchant_id` BIGINT UNSIGNED NULL,
    `admin_id` BIGINT UNSIGNED NULL,
    `catatan` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `idx_order_logs_order_created`(`order_id`, `created_at`),
    INDEX `idx_order_logs_user`(`user_id`),
    INDEX `idx_order_logs_merchant`(`merchant_id`),
    INDEX `idx_order_logs_admin`(`admin_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fraud_reports` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_id` BIGINT UNSIGNED NOT NULL,
    `merchant_id` BIGINT UNSIGNED NOT NULL,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `alasan` ENUM('GAGAL_AMBIL', 'TIDAK_ADA_DI_LOKASI', 'KLAIM_BAYAR_PALSU', 'ORDER_FIKTIF') NOT NULL,
    `catatan` TEXT NOT NULL,
    `status_validasi` ENUM('MENUNGGU', 'VALID', 'DITOLAK') NOT NULL DEFAULT 'MENUNGGU',
    `validated_by_admin_id` BIGINT UNSIGNED NULL,
    `validation_note` VARCHAR(255) NULL,
    `validated_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `fraud_reports_order_id_key`(`order_id`),
    INDEX `idx_fraud_status_created`(`status_validasi`, `created_at`),
    INDEX `idx_fraud_user_status`(`user_id`, `status_validasi`),
    INDEX `idx_fraud_merchant_status`(`merchant_id`, `status_validasi`),
    INDEX `idx_fraud_admin`(`validated_by_admin_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blacklist_numbers` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `no_wa` VARCHAR(20) NOT NULL,
    `user_id` BIGINT UNSIGNED NULL,
    `alasan` VARCHAR(255) NOT NULL,
    `created_by_admin_id` BIGINT UNSIGNED NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `blacklist_numbers_no_wa_key`(`no_wa`),
    INDEX `idx_blacklist_deleted`(`deleted_at`),
    INDEX `idx_blacklist_user`(`user_id`),
    INDEX `idx_blacklist_admin`(`created_by_admin_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `appeals` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `pesan` TEXT NOT NULL,
    `status` ENUM('MENUNGGU', 'DITERIMA', 'DITOLAK') NOT NULL DEFAULT 'MENUNGGU',
    `due_at` DATETIME(3) NULL,
    `decided_by_admin_id` BIGINT UNSIGNED NULL,
    `decision_note` TEXT NULL,
    `decided_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    INDEX `idx_appeals_user`(`user_id`),
    INDEX `idx_appeals_status_created`(`status`, `created_at`),
    INDEX `idx_appeals_admin`(`decided_by_admin_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_complaints` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_id` BIGINT UNSIGNED NOT NULL,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `kategori` ENUM('REFUND_BELUM_DITERIMA', 'BAYAR_TIDAK_DIAKUI', 'PESANAN_TIDAK_SESUAI', 'LAINNYA') NOT NULL,
    `pesan` TEXT NOT NULL,
    `status` ENUM('BARU', 'DIPROSES', 'SELESAI') NOT NULL DEFAULT 'BARU',
    `handled_by_admin_id` BIGINT UNSIGNED NULL,
    `catatan_admin` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    `deleted_at` DATETIME(3) NULL,

    INDEX `idx_complaints_order`(`order_id`),
    INDEX `idx_complaints_user`(`user_id`),
    INDEX `idx_complaints_status_created`(`status`, `created_at`),
    INDEX `idx_complaints_admin`(`handled_by_admin_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `system_settings` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `kunci` VARCHAR(80) NOT NULL,
    `nilai` VARCHAR(255) NOT NULL,
    `tipe_data` ENUM('INTEGER', 'STRING', 'BOOLEAN') NOT NULL DEFAULT 'INTEGER',
    `deskripsi` VARCHAR(255) NULL,
    `updated_by_admin_id` BIGINT UNSIGNED NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `system_settings_kunci_key`(`kunci`),
    INDEX `idx_settings_admin`(`updated_by_admin_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `admin_id` BIGINT UNSIGNED NOT NULL,
    `aksi` VARCHAR(80) NOT NULL,
    `target_tipe` VARCHAR(60) NOT NULL,
    `target_id` BIGINT UNSIGNED NOT NULL,
    `data_sebelum` JSON NULL,
    `data_sesudah` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `idx_audit_admin_created`(`admin_id`, `created_at`),
    INDEX `idx_audit_target`(`target_tipe`, `target_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `merchant_shipping_rates` ADD CONSTRAINT `merchant_shipping_rates_merchant_id_fkey` FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_merchant_id_fkey` FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `admins`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `device_tokens` ADD CONSTRAINT `device_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `device_tokens` ADD CONSTRAINT `device_tokens_merchant_id_fkey` FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menus` ADD CONSTRAINT `menus_merchant_id_fkey` FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menus` ADD CONSTRAINT `menus_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_toppings` ADD CONSTRAINT `menu_toppings_menu_id_fkey` FOREIGN KEY (`menu_id`) REFERENCES `menus`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_merchant_id_fkey` FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_menu_id_fkey` FOREIGN KEY (`menu_id`) REFERENCES `menus`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_item_toppings` ADD CONSTRAINT `order_item_toppings_order_item_id_fkey` FOREIGN KEY (`order_item_id`) REFERENCES `order_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_item_toppings` ADD CONSTRAINT `order_item_toppings_menu_topping_id_fkey` FOREIGN KEY (`menu_topping_id`) REFERENCES `menu_toppings`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_status_logs` ADD CONSTRAINT `order_status_logs_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_status_logs` ADD CONSTRAINT `order_status_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_status_logs` ADD CONSTRAINT `order_status_logs_merchant_id_fkey` FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_status_logs` ADD CONSTRAINT `order_status_logs_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `admins`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fraud_reports` ADD CONSTRAINT `fraud_reports_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fraud_reports` ADD CONSTRAINT `fraud_reports_merchant_id_fkey` FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fraud_reports` ADD CONSTRAINT `fraud_reports_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fraud_reports` ADD CONSTRAINT `fraud_reports_validated_by_admin_id_fkey` FOREIGN KEY (`validated_by_admin_id`) REFERENCES `admins`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blacklist_numbers` ADD CONSTRAINT `blacklist_numbers_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blacklist_numbers` ADD CONSTRAINT `blacklist_numbers_created_by_admin_id_fkey` FOREIGN KEY (`created_by_admin_id`) REFERENCES `admins`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `appeals` ADD CONSTRAINT `appeals_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `appeals` ADD CONSTRAINT `appeals_decided_by_admin_id_fkey` FOREIGN KEY (`decided_by_admin_id`) REFERENCES `admins`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_complaints` ADD CONSTRAINT `order_complaints_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_complaints` ADD CONSTRAINT `order_complaints_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_complaints` ADD CONSTRAINT `order_complaints_handled_by_admin_id_fkey` FOREIGN KEY (`handled_by_admin_id`) REFERENCES `admins`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `system_settings` ADD CONSTRAINT `system_settings_updated_by_admin_id_fkey` FOREIGN KEY (`updated_by_admin_id`) REFERENCES `admins`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_admin_id_fkey` FOREIGN KEY (`admin_id`) REFERENCES `admins`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE merchants ADD CONSTRAINT chk_merchants_radius CHECK (max_radius_km BETWEEN 10 AND 15);
ALTER TABLE merchant_shipping_rates ADD CONSTRAINT chk_shipping_min_max CHECK (min_km >= 0 AND max_km > min_km);
ALTER TABLE menus ADD CONSTRAINT chk_menus_harga CHECK (harga >= 0);
ALTER TABLE orders ADD CONSTRAINT chk_orders_kode_unik CHECK (kode_unik BETWEEN 0 AND 99);
