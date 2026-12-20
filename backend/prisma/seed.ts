import bcrypt from "bcrypt";
import { prisma } from "../src/config/db";

const productionSettings = [
  ["cod_max_total", "100000", "INTEGER", "Nilai maksimum pesanan COD"],
  ["merchant_min_radius_km", "10", "INTEGER", "Radius minimum toko"],
  ["merchant_max_radius_km", "15", "INTEGER", "Radius maksimum toko"],
  ["cod_cancel_timer_seconds", "30", "INTEGER", "Timer awal COD/pick-up"],
  ["qris_payment_expiry_minutes", "15", "INTEGER", "Batas pembayaran QRIS"],
  ["merchant_response_timeout_minutes", "10", "INTEGER", "Batas respons toko"],
  ["merchant_response_reminder_minutes", "5", "INTEGER", "Pengingat respons toko"],
  ["max_active_orders_new_user", "2", "INTEGER", "Batas pesanan aktif pengguna baru"],
  ["max_active_orders_regular_user", "5", "INTEGER", "Batas pesanan aktif pengguna reguler"],
  ["new_user_completed_threshold", "3", "INTEGER", "Ambang pengguna reguler"],
  ["cancel_cooldown_limit", "3", "INTEGER", "Batas pembatalan harian"],
  ["cancel_cooldown_hours", "24", "INTEGER", "Durasi cooldown pembatalan"],
  ["blacklist_min_valid_reports", "3", "INTEGER", "Minimum laporan valid"],
  ["blacklist_min_distinct_merchants", "2", "INTEGER", "Minimum toko berbeda"],
  ["fraud_report_window_hours", "24", "INTEGER", "Batas laporan kecurangan"],
  ["auto_complete_hours", "3", "INTEGER", "Durasi auto-selesai"],
  ["refund_deadline_hours", "24", "INTEGER", "Batas refund"],
  ["otp_expiry_minutes", "5", "INTEGER", "Masa berlaku OTP"],
  ["otp_max_attempts", "3", "INTEGER", "Maksimal percobaan OTP"],
  ["otp_resend_cooldown_seconds", "60", "INTEGER", "Jeda kirim ulang OTP"],
  ["otp_max_per_hour", "3", "INTEGER", "Maksimal OTP per jam"],
  ["login_max_failed_attempts", "5", "INTEGER", "Maksimal gagal login"],
  ["login_lock_minutes", "15", "INTEGER", "Durasi kunci login"],
  ["appeal_sla_business_days", "3", "INTEGER", "SLA banding hari kerja"]
] as const;

const categories = [
  "Makanan",
  "Minuman",
  "Camilan",
  "Kopi & Teh",
  "Mie & Bakso",
  "Kue & Roti"
] as const;

async function seedProduction() {
  for (const [kunci, nilai, tipeData, deskripsi] of productionSettings) {
    await prisma.systemSetting.upsert({
      where: { kunci },
      update: { nilai, tipeData: tipeData as "INTEGER", deskripsi },
      create: { kunci, nilai, tipeData: tipeData as "INTEGER", deskripsi }
    });
  }

  for (let index = 0; index < categories.length; index += 1) {
    const nama = categories[index];
    const slug = nama.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    await prisma.category.upsert({
      where: { slug },
      update: { nama, urutan: index, isActive: true },
      create: { nama, slug, urutan: index, isActive: true }
    });
  }

  const email = process.env.INITIAL_ADMIN_EMAIL ?? "superadmin@joufood.local";
  const password = process.env.INITIAL_ADMIN_PASSWORD ?? "SuperAdminJouFood1!";
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.admin.upsert({
    where: { email },
    update: { nama: "Super Admin JouFood", role: "SUPER_ADMIN", isActive: true, passwordHash },
    create: { nama: "Super Admin JouFood", email, passwordHash, role: "SUPER_ADMIN", isActive: true }
  });
}

async function seedDevelopment() {
  const now = new Date();
  const customerSpecs = [
    { noWa: "+628111111111", email: "baru@joufood.local", nama: "Pelanggan Baru", selesai: 1, verified: true },
    { noWa: "+628122222222", email: "reguler@joufood.local", nama: "Pelanggan Reguler", selesai: 5, verified: true },
    { noWa: "+628133333333", email: "belum-otp@joufood.local", nama: "Pelanggan Belum OTP", selesai: 0, verified: false }
  ];
  const passwordHash = await bcrypt.hash("CustomerJouFood1!", 12);
  for (const spec of customerSpecs) {
    await prisma.user.upsert({
      where: { email: spec.email },
      update: { nama: spec.nama, noWa: spec.noWa, isVerified: spec.verified, jumlahOrderSelesai: spec.selesai },
      create: {
        nama: spec.nama, email: spec.email, noWa: spec.noWa, passwordHash,
        isVerified: spec.verified, statusAkun: "AKTIF", jumlahOrderSelesai: spec.selesai,
        tncAcceptedAt: now, privacyAcceptedAt: now
      }
    });
  }

  const merchantSpecs = [
    { email: "gratis@joufood.local", noWa: "+628211111111", nama: "Warung Gratis Ongkir", lat: "-0.6928", lng: "100.9522", mode: "GRATIS_ONGKIR" as const, status: "AKTIF" as const, qrisMode: "DINAMIS_KONVERSI" as const, radius: 10 },
    { email: "rentang@joufood.local", noWa: "+628222222222", nama: "Kedai Rentang Ongkir", lat: "-0.6810", lng: "100.9590", mode: "RENTANG_JARAK" as const, status: "AKTIF" as const, qrisMode: "STATIS_MANUAL" as const, radius: 12 },
    { email: "menunggu@joufood.local", noWa: "+628233333333", nama: "Toko Menunggu Verifikasi", lat: "-0.7010", lng: "100.9430", mode: "GRATIS_ONGKIR" as const, status: "MENUNGGU_VERIFIKASI" as const, qrisMode: "DINAMIS_KONVERSI" as const, radius: 10 }
  ];
  const merchantPassword = await bcrypt.hash("MerchantJouFood1!", 12);
  const merchants = [];
  for (const spec of merchantSpecs) {
    const merchant = await prisma.merchant.upsert({
      where: { email: spec.email },
      update: {
        namaToko: spec.nama, lat: spec.lat, lng: spec.lng, noWa: spec.noWa,
        statusToko: spec.status, ongkirMode: spec.mode, maxRadiusKm: spec.radius,
        qrisMode: spec.qrisMode, qrisIsValid: spec.status === "AKTIF",
        isOpenManual: spec.status === "AKTIF"
      },
      create: {
        namaToko: spec.nama, alamat: "Kecamatan Sijunjung, Kabupaten Sijunjung",
        lat: spec.lat, lng: spec.lng, noWa: spec.noWa, email: spec.email,
        passwordHash: merchantPassword, isVerified: spec.status === "AKTIF",
        statusToko: spec.status, isOpenManual: spec.status === "AKTIF",
        maxRadiusKm: spec.radius, ongkirMode: spec.mode, qrisMode: spec.qrisMode,
        qrisIsValid: spec.status === "AKTIF", tncAcceptedAt: now, privacyAcceptedAt: now
      }
    });
    merchants.push(merchant);
  }

  for (const rate of [
    { minKm: 0, maxKm: 2, tarifOngkir: 3000 },
    { minKm: 2, maxKm: 5, tarifOngkir: 6000 },
    { minKm: 5, maxKm: 12, tarifOngkir: 10000 }
  ]) {
    const existing = await prisma.merchantShippingRate.findFirst({
      where: { merchantId: merchants[1].id, minKm: rate.minKm, maxKm: rate.maxKm }
    });
    if (existing) {
      await prisma.merchantShippingRate.update({
        where: { id: existing.id },
        data: { tarifOngkir: rate.tarifOngkir, deletedAt: null }
      });
    } else {
      await prisma.merchantShippingRate.create({
        data: { merchantId: merchants[1].id, minKm: rate.minKm, maxKm: rate.maxKm, tarifOngkir: rate.tarifOngkir }
      });
    }
  }

  const foodCategory = await prisma.category.findFirst({ where: { slug: "makanan" } });
  if (!foodCategory) throw new Error("Kategori makanan tidak tersedia");
  for (let index = 0; index < merchants.length - 1; index += 1) {
    for (let menuIndex = 0; menuIndex < 3; menuIndex += 1) {
      const unlimited = (menuIndex + index) % 2 === 0;
      const menu = await prisma.menu.upsert({
        where: { id: BigInt(index * 1000 + menuIndex + 1) },
        update: {},
        create: {
          merchantId: merchants[index].id,
          categoryId: foodCategory.id,
          nama: `Menu Contoh ${index + 1}-${menuIndex + 1}`,
          harga: BigInt(15000 + menuIndex * 3000),
          deskripsi: "Menu contoh JouFood",
          stokHarian: unlimited ? 0 : 10,
          stokAwal: unlimited ? 0 : 10,
          isStokUnlimited: unlimited,
          isActive: true
        }
      });
      await prisma.menuTopping.upsert({
        where: { id: BigInt(index * 1000 + menuIndex + 101) },
        update: {},
        create: { menuId: menu.id, namaTopping: "Telur", hargaTambahan: 3000, isActive: true }
      });
    }
  }

  const regularUser = await prisma.user.findUnique({ where: { email: "reguler@joufood.local" } });
  const devMenu = await prisma.menu.findFirst({
    where: { merchantId: merchants[0].id, deletedAt: null },
    select: { id: true, nama: true, harga: true }
  });
  if (regularUser && devMenu) {
    const samples = [
      { code: "JF-261220-0001", metodeBayar: "COD" as const, status: "SELESAI" as const, merchant: merchants[0] },
      { code: "JF-261220-0002", metodeBayar: "QRIS" as const, status: "SELESAI" as const, merchant: merchants[1] },
      { code: "JF-261220-0003", metodeBayar: "COD" as const, status: "MENUNGGU_KONFIRMASI" as const, merchant: merchants[0] }
    ];
    for (const sample of samples) {
      const order = await prisma.order.upsert({
        where: { fakturCode: sample.code },
        update: { status: sample.status },
        create: {
          fakturCode: sample.code,
          userId: regularUser.id,
          merchantId: sample.merchant.id,
          tipeLayanan: "PICKUP",
          metodeBayar: sample.metodeBayar,
          subtotal: devMenu.harga,
          ongkir: 0,
          kodeUnik: sample.metodeBayar === "QRIS" ? 1 : 0,
          totalBayar: devMenu.harga + (sample.metodeBayar === "QRIS" ? 1n : 0n),
          status: sample.status,
          finalizedAt: sample.status === "SELESAI" ? now : null
        }
      });
      await prisma.orderItem.upsert({
        where: { id: order.id },
        update: {},
        create: {
          id: order.id,
          orderId: order.id,
          menuId: devMenu.id,
          namaMenuSnapshot: devMenu.nama,
          hargaSnapshot: devMenu.harga,
          qty: 1,
          subtotalItem: devMenu.harga
        }
      });
      const existingLog = await prisma.orderStatusLog.findFirst({
        where: { orderId: order.id, statusBaru: sample.status, aktorTipe: "SISTEM" }
      });
      if (!existingLog) {
        await prisma.orderStatusLog.create({
          data: { orderId: order.id, statusBaru: sample.status, aktorTipe: "SISTEM" }
        });
      }
    }
  }
}

async function main() {
  await seedProduction();
  if (process.env.NODE_ENV !== "production") await seedDevelopment();
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
