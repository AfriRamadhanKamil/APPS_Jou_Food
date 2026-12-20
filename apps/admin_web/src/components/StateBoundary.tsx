import type { ReactNode } from "react";
import { Button } from "./Button";

interface StateBoundaryProps {
  loading: boolean;
  empty: boolean;
  error: string | null;
  onRetry: () => void;
  emptyTitle?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  children?: ReactNode;
}

export function StateBoundary({
  loading, empty, error, onRetry, emptyTitle = "Belum ada data",
  emptyActionLabel = "Tambah", onEmptyAction, children
}: StateBoundaryProps) {
  if (loading) {
    return <div className="space-y-3" aria-label="Memuat"><div className="h-20 animate-pulse rounded-lg bg-slate-200" /><div className="h-20 animate-pulse rounded-lg bg-slate-200" /></div>;
  }
  if (error) {
    return <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center"><p className="text-red-800">{error}</p><Button className="mt-4" onClick={onRetry}>Coba Lagi</Button></div>;
  }
  if (empty) {
    return <div className="rounded-lg border border-slate-200 p-10 text-center"><p className="font-semibold">{emptyTitle}</p>{onEmptyAction ? <Button className="mt-4" onClick={onEmptyAction}>{emptyActionLabel}</Button> : null}</div>;
  }
  return <>{children}</>;
}
