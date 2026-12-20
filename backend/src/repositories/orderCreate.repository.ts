import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { badRequest, forbidden, conflict } from "../utils/errors";
import { isMerchantOpenNow } from "../utils/storeSchedule";
import { generateNominalQris } from "../services/qris.service";
import { getSystemSettings } from "../config/settings";

export interface CheckoutItem {
  menuId: bigint;
  qty: number;
  toppingIds?: bigint[];
}

export interface CreateOrderInput {
  userId: bigint;
  merchantId: bigint;
  tipeLayanan: "DELIVERY" | "PICKUP";
  metodeBayar: "COD" | "QRIS";
  latKirim?: number;
  lngKirim?: number;
  alamatKirim?: string;
  patokanKirim?: string;
  catatan?: string;
  idempotencyKey: string;
  items: CheckoutItem[];
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return Math.ceil(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export async function createOrderTransaction(input: CreateOrderInput) {
  return prisma.$transaction(async (tx) => {
    if (input.catatan && input.catatan.length > 200) {
      throw badRequest("Catatan pesanan maksimal 200 karakter");
    }
    const existing = await tx.order.findFirst({
      where: { userId: input.userId, idempotencyKey: input.idempotencyKey },
      select: { id: true, fakturCode: true, status: true, totalBayar: true }
    });
    if (existing) return existing;

    const user = await tx.user.findFirst({
      where: { id: input.userId, deletedAt: null, isVerified: true, statusAkun: "AKTIF" },
      select: { id: true, jumlahOrderSelesai: true, cooldownUntil: true }
    });
    if (!user || (user.cooldownUntil && user.cooldownUntil > new Date())) {
      throw forbidden("Pengguna tidak eligible untuk checkout");
    }

    const settingRows = await tx.systemSetting.findMany({
      where: { kunci: { in: [
        "max_active_orders_new_user", "max_active_orders_regular_user",
        "new_user_completed_threshold", "cod_max_total"
      ] } },
      select: { kunci: true, nilai: true }
    });
    const settings = Object.fromEntries(settingRows.map((row) => [row.kunci, Number(row.nilai)]));
    const activeCount = await tx.order.count({
      where: {
        userId: input.userId,
        status: { in: [
          "DRAFT_TIMER_30S", "MENUNGGU_BAYAR_QRIS", "MENUNGGU_KONFIRMASI",
          "DIPROSES", "DIANTAR", "SIAP_DIAMBIL"
        ] }
      }
    });
    const threshold = settings.new_user_completed_threshold ?? 3;
    const limit = user.jumlahOrderSelesai < threshold
      ? settings.max_active_orders_new_user ?? 2
      : settings.max_active_orders_regular_user ?? 5;
    if (activeCount >= limit) throw badRequest("Batas pesanan aktif tercapai");

    const merchant = await tx.merchant.findFirst({
      where: { id: input.merchantId, statusToko: "AKTIF", deletedAt: null },
      select: {
        id: true, lat: true, lng: true, maxRadiusKm: true, ongkirMode: true,
        tarifKelipatan: true, qrisIsValid: true, statusToko: true,
        isOpenManual: true, autoScheduleEnabled: true, jamBuka: true, jamTutup: true,
        qrisMode: true, qrisRawString: true
      }
    });
    if (!merchant) throw forbidden("Toko tidak aktif");
    if (!isMerchantOpenNow(merchant)) throw forbidden("Toko sedang tutup");

    if (!input.items.length) throw badRequest("Pesanan tidak boleh kosong");
    const menuIds = [...new Set(input.items.map((item) => item.menuId))];
    const menus = await tx.menu.findMany({
      where: { id: { in: menuIds }, merchantId: input.merchantId, isActive: true, deletedAt: null },
      select: { id: true, nama: true, harga: true, stokHarian: true, isStokUnlimited: true }
    });
    if (menus.length !== menuIds.length) throw badRequest("Seluruh menu harus berasal dari satu toko aktif");

    const toppingIds = [...new Set(input.items.flatMap((item) => item.toppingIds ?? []))];
    const toppings = toppingIds.length ? await tx.menuTopping.findMany({
      where: { id: { in: toppingIds }, isActive: true, deletedAt: null },
      select: { id: true, menuId: true, namaTopping: true, hargaTambahan: true }
    }) : [];
    const menuById = new Map(menus.map((menu) => [menu.id, menu]));
    let subtotal = 0n;
    for (const item of input.items) {
      if (!Number.isInteger(item.qty) || item.qty < 1) throw badRequest("Qty tidak valid");
      const menu = menuById.get(item.menuId);
      if (!menu) throw badRequest("Menu tidak ditemukan");
      if (!menu.isStokUnlimited && menu.stokHarian < item.qty) throw conflict("Stok tidak cukup");
      const selected = toppings.filter((topping) =>
        (item.toppingIds ?? []).includes(topping.id) && topping.menuId === item.menuId
      );
      if (selected.length !== (item.toppingIds ?? []).length) throw badRequest("Topping tidak valid");
      const toppingTotal = selected.reduce((sum, topping) => sum + topping.hargaTambahan, 0n);
      subtotal += (menu.harga + toppingTotal) * BigInt(item.qty);
    }

    let jarakKm: number | null = null;
    let ongkir = 0n;
    if (input.tipeLayanan === "DELIVERY") {
      if (input.latKirim == null || input.lngKirim == null) throw badRequest("Lokasi pengiriman wajib diisi");
      jarakKm = haversineKm(Number(merchant.lat), Number(merchant.lng), input.latKirim, input.lngKirim);
      if (jarakKm > merchant.maxRadiusKm) throw badRequest("Lokasi di luar radius toko");
      if (merchant.ongkirMode === "RENTANG_JARAK") {
        const rate = await tx.merchantShippingRate.findFirst({
          where: { merchantId: merchant.id, deletedAt: null, minKm: { lte: jarakKm }, maxKm: { gte: jarakKm } },
          orderBy: { minKm: "asc" },
          select: { tarifOngkir: true }
        });
        if (!rate) throw badRequest("Tarif ongkir rentang tidak tersedia");
        ongkir = rate.tarifOngkir;
      } else if (merchant.ongkirMode === "KELIPATAN_5KM") {
        ongkir = merchant.tarifKelipatan * BigInt(Math.ceil(jarakKm / 5));
      }
    }

    let metodeBayar = input.metodeBayar;
    if (subtotal + ongkir >= BigInt(settings.cod_max_total ?? 100000) && metodeBayar === "COD") {
      throw badRequest("COD tidak diizinkan untuk total ini");
    }
    if (metodeBayar === "QRIS" && !merchant.qrisIsValid) throw badRequest("QRIS toko belum valid");

    let kodeUnik = 0;
    if (metodeBayar === "QRIS") {
      const base = subtotal + ongkir;
      const active = await tx.order.findMany({
        where: {
          merchantId: merchant.id, metodeBayar: "QRIS",
          status: { in: ["MENUNGGU_BAYAR_QRIS", "MENUNGGU_KONFIRMASI", "DIPROSES", "DIANTAR", "SIAP_DIAMBIL"] }
        },
        select: { totalBayar: true, kodeUnik: true }
      });
      for (let candidate = 1; candidate <= 99; candidate += 1) {
        if (!active.some((row) => row.totalBayar === base + BigInt(candidate))) {
          kodeUnik = candidate;
          break;
        }
      }
      if (!kodeUnik) throw conflict("Kode unik QRIS penuh");
    }
    const totalBayar = subtotal + ongkir + BigInt(kodeUnik);
    const timerSettings = await getSystemSettings([
      "cod_cancel_timer_seconds",
      "qris_payment_expiry_minutes"
    ]);
    const expiresSeconds = metodeBayar === "QRIS"
      ? (Number(timerSettings.qris_payment_expiry_minutes) || 15) * 60
      : (Number(timerSettings.cod_cancel_timer_seconds) || 30);
    const qrisDynamicString = metodeBayar === "QRIS" &&
      merchant.qrisMode === "DINAMIS_KONVERSI" &&
      merchant.qrisRawString
      ? generateNominalQris(merchant.qrisRawString, totalBayar)
      : null;

    const date = new Date();
    const yy = String(date.getUTCFullYear()).slice(-2);
    const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(date.getUTCDate()).padStart(2, "0");
    const sequence = await tx.$queryRaw<Array<{ n: bigint }>>`
      SELECT COALESCE(MAX(id), 0) + 1 AS n FROM orders
    `;
    const fakturCode = `JF-${yy}${mm}${dd}-${String(sequence[0].n).padStart(4, "0").slice(-4)}`;
    const now = new Date();
    const status = metodeBayar === "QRIS" ? "MENUNGGU_BAYAR_QRIS" : "DRAFT_TIMER_30S";
    const expiresAt = new Date(now.getTime() + expiresSeconds * 1000);

    const order = await tx.order.create({
      data: {
        fakturCode, userId: input.userId, merchantId: input.merchantId,
        tipeLayanan: input.tipeLayanan, metodeBayar,
        subtotal, ongkir, kodeUnik, totalBayar, jarakKm: jarakKm ? new Prisma.Decimal(jarakKm) : null,
        alamatKirim: input.alamatKirim, latKirim: input.latKirim == null ? null : new Prisma.Decimal(input.latKirim),
        lngKirim: input.lngKirim == null ? null : new Prisma.Decimal(input.lngKirim),
        patokanKirim: input.patokanKirim, catatan: input.catatan,
        status, expiresAt, idempotencyKey: input.idempotencyKey,
        qrisDynamicString
      },
      select: { id: true, fakturCode: true, status: true, totalBayar: true }
    });

    for (const item of input.items) {
      const menu = menuById.get(item.menuId)!;
      const selected = toppings.filter((topping) =>
        (item.toppingIds ?? []).includes(topping.id) && topping.menuId === item.menuId
      );
      const toppingTotal = selected.reduce((sum, topping) => sum + topping.hargaTambahan, 0n);
      const subtotalItem = (menu.harga + toppingTotal) * BigInt(item.qty);
      const created = await tx.orderItem.create({
        data: {
          orderId: order.id, menuId: menu.id, namaMenuSnapshot: menu.nama,
          hargaSnapshot: menu.harga, qty: item.qty,
          catatanTopping: selected.map((topping) => topping.namaTopping).join(", ") || null,
          hargaToppingTotal: toppingTotal, subtotalItem
        },
        select: { id: true }
      });
      if (selected.length) {
        await tx.orderItemTopping.createMany({
          data: selected.map((topping) => ({
            orderItemId: created.id,
            menuToppingId: topping.id,
            namaToppingSnapshot: topping.namaTopping,
            hargaTambahanSnapshot: topping.hargaTambahan
          }))
        });
      }
    }
    await tx.orderStatusLog.create({
      data: { orderId: order.id, statusBaru: status, aktorTipe: "SISTEM", userId: input.userId }
    });
    return order;
  });
}
