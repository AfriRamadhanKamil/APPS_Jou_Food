import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./index.css";
import { AdminLayout } from "./components/AdminLayout";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";

const SystemSettingsPage = lazy(async () => {
  const module = await import("./pages/SystemSettingsPage");
  return { default: module.SystemSettingsPage };
});
const AuditLogsPage = lazy(async () => {
  const module = await import("./pages/AuditLogsPage");
  return { default: module.AuditLogsPage };
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={<div className="p-8">Memuat halaman...</div>}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="/merchants" element={<PlaceholderPage title="Manajemen Toko" description="Daftar toko dan verifikasi menunggu sinkronisasi endpoint detail." />} />
            <Route path="/customers" element={<PlaceholderPage title="Daftar Pelanggan" description="Daftar pelanggan dan tindakan akun menunggu sinkronisasi endpoint." />} />
            <Route path="/moderation" element={<PlaceholderPage title="Moderasi Fraud & Banding" description="Antrean fraud dan banding tersedia di backend." />} />
            <Route path="/complaints-refunds" element={<PlaceholderPage title="Keluhan & Refund" description="Keluhan, refund tertunda, dan sengketa akan ditampilkan di sini." />} />
            <Route path="/orders" element={<PlaceholderPage title="Monitoring Pesanan" description="Monitoring pesanan read-only tersedia setelah sinkronisasi endpoint." />} />
            <Route path="/settings" element={<SystemSettingsPage />} />
            <Route path="/audit" element={<AuditLogsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>
);
