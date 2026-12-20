import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "../services/apiClient";
import type { ApiEnvelope, DashboardStats } from "../types/admin";
import { StateBoundary } from "../components/StateBoundary";

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get<ApiEnvelope<DashboardStats>>("/admin/dashboard");
      setStats(response.data.data);
    } catch {
      setError("Dashboard gagal dimuat");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const cards: Array<{ label: string; value: number; to: string }> = stats ? [
    { label: "Toko Aktif", value: stats.toko_aktif, to: "/merchants" },
    { label: "Toko Menunggu", value: stats.toko_menunggu_verifikasi, to: "/merchants" },
    { label: "Pelanggan Terverifikasi", value: stats.pelanggan_terverifikasi, to: "/customers" },
    { label: "Fraud Menunggu", value: stats.fraud_menunggu, to: "/moderation" },
    { label: "Banding Menunggu", value: stats.banding_menunggu, to: "/moderation" },
    { label: "Keluhan Baru", value: stats.keluhan_baru, to: "/complaints-refunds" },
    { label: "Refund Terlambat", value: stats.refund_terlambat_24h, to: "/complaints-refunds" }
  ] : [];

  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">Dashboard Admin</h1>
      <StateBoundary loading={loading} empty={stats !== null && cards.length === 0} error={error} onRetry={() => void load()}>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <Link key={card.label} to={card.to} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-300">
              <p className="text-sm text-slate-600">{card.label}</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{card.value}</p>
            </Link>
          ))}
        </div>
      </StateBoundary>
    </section>
  );
}
