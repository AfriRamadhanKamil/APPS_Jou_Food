import { useEffect, useState } from "react";
import { apiClient } from "../services/apiClient";
import type { ApiEnvelope } from "../types/admin";
import { StateBoundary } from "../components/StateBoundary";

interface Setting {
  id: string;
  kunci: string;
  nilai: string;
  tipeData: "INTEGER" | "STRING" | "BOOLEAN";
  deskripsi: string | null;
}

export function SystemSettingsPage() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get<ApiEnvelope<Setting[]>>("/admin/settings");
      setSettings(response.data.data);
    } catch {
      setError("Pengaturan gagal dimuat");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);
  return (
    <section>
      <h1 className="text-2xl font-bold">Pengaturan Sistem</h1>
      <div className="mt-6 overflow-x-auto">
        <StateBoundary loading={loading} empty={settings.length === 0} error={error} onRetry={() => void load()}>
          <table className="w-full min-w-[640px] border-collapse rounded-xl bg-white">
            <thead><tr className="border-b text-left"><th className="p-3">Kunci</th><th className="p-3">Nilai</th><th className="p-3">Tipe</th><th className="p-3">Deskripsi</th></tr></thead>
            <tbody>{settings.map((setting) => <tr key={setting.id} className="border-b"><td className="p-3 font-mono">{setting.kunci}</td><td className="p-3">{setting.nilai}</td><td className="p-3">{setting.tipeData}</td><td className="p-3 text-slate-600">{setting.deskripsi ?? "-"}</td></tr>)}</tbody>
          </table>
        </StateBoundary>
      </div>
    </section>
  );
}
