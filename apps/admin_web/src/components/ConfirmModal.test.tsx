import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmModal } from "./ConfirmModal";

describe("ConfirmModal", () => {
  it("closes on Escape", () => {
    const onClose = vi.fn();
    render(<ConfirmModal open title="Konfirmasi" message="Lanjutkan?" onConfirm={() => undefined} onClose={onClose} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });
});
