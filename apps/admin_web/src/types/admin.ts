export type AdminRole = "ADMIN" | "SUPER_ADMIN";

export interface AdminUser {
  id: string;
  nama: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
}

export interface DashboardStats {
  toko_aktif: number;
  toko_menunggu_verifikasi: number;
  pelanggan_terverifikasi: number;
  fraud_menunggu: number;
  banding_menunggu: number;
  keluhan_baru: number;
  refund_terlambat_24h: number;
}

export interface ApiEnvelope<T> {
  success: boolean;
  status: "success" | "error";
  message: string;
  data: T;
  meta?: { page: number; limit: number; total: number; total_pages: number };
}
