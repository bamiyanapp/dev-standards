import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import QrCard from "./QrCard.jsx";
import { copyText } from "./useCopyToClipboard.js";

afterEach(cleanup);

describe("QrCard", () => {
  it("QRコードとURLを表示し、コピーできる", async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<QrCard url="https://example.com/a" />);
    expect(screen.getByText("https://example.com/a")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "URLをコピー" }));
    await waitFor(() => expect(screen.getByText("コピーしました")).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith("https://example.com/a");
  });

  it("クリップボードが使えなくても例外にならず、案内を出す", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    render(<QrCard url="https://example.com/b" />);
    fireEvent.click(screen.getByRole("button", { name: "URLをコピー" }));
    await waitFor(() => expect(screen.getByText(/長押しでコピー/)).toBeTruthy());
  });
});

describe("copyText", () => {
  it("失敗しても例外にしない", async () => {
    const result = await copyText("x", { writeText: () => Promise.reject(new Error("denied")) });
    expect(result.ok).toBe(false);
  });
});
