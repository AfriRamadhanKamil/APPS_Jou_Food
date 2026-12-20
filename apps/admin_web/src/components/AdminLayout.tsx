import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LayoutDashboard, Store, Users, ShieldAlert, MessageSquare, Settings, ClipboardList, LogOut, Menu } from "lucide-react";
import { Button } from "./Button";
import { logout } from "../services/authService";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/merchants", label: "Toko", icon: Store },
  { to: "/customers", label: "Pelanggan", icon: Users },
  { to: "/moderation", label: "Moderasi", icon: ShieldAlert },
  { to: "/complaints-refunds", label: "Keluhan & Refund", icon: MessageSquare },
  { to: "/orders", label: "Pesanan", icon: ClipboardList },
  { to: "/settings", label: "Pengaturan", icon: Settings },
  { to: "/audit", label: "Audit Log", icon: ClipboardList }
];

export function AdminLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();
  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };
  return (
    <div className="min-h-screen bg-slate-100 lg:grid lg:grid-cols-[256px_1fr]">
      <button className="fixed left-4 top-4 z-40 min-h-11 rounded-lg bg-white p-3 shadow lg:hidden" onClick={() => setDrawerOpen(true)} aria-label="Buka navigasi"><Menu size={20} /></button>
      {drawerOpen ? <button className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" onClick={() => setDrawerOpen(false)} aria-label="Tutup navigasi" /> : null}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-slate-900 p-4 text-white transition lg:static lg:translate-x-0 ${drawerOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <h1 className="px-3 py-4 text-xl font-bold">JouFood Admin</h1>
        <nav aria-label="Navigasi utama" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return <NavLink key={item.to} to={item.to} onClick={() => setDrawerOpen(false)} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive ? "bg-blue-700" : "hover:bg-slate-800"}`}><Icon size={18} /><span>{item.label}</span></NavLink>;
          })}
        </nav>
        <Button variant="secondary" className="absolute bottom-4 left-4 right-4 flex items-center justify-center gap-2" onClick={handleLogout}><LogOut size={17} />Keluar</Button>
      </aside>
      <main className="min-w-0 p-4 pt-20 lg:p-8 lg:pt-8"><Outlet /></main>
    </div>
  );
}
