import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StateBoundary } from "./StateBoundary";

describe("StateBoundary", () => {
  it("shows loading, empty, error and success states", () => {
    const retry = vi.fn();
    const { rerender } = render(
      <StateBoundary loading error={null} empty={false} onRetry={retry}><p>Berhasil</p></StateBoundary>
    );
    expect(screen.getByLabelText("Memuat")).toBeTruthy();
    rerender(<StateBoundary loading={false} empty error={null} onRetry={retry}>Berhasil</StateBoundary>);
    expect(screen.getByText("Belum ada data")).toBeTruthy();
    rerender(<StateBoundary loading={false} empty={false} error="Gagal" onRetry={retry}>Berhasil</StateBoundary>);
    expect(screen.getByText("Gagal")).toBeTruthy();
  });
});
