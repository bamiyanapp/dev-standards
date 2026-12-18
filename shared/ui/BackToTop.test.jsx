import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import BackToTop from "./BackToTop.jsx";

afterEach(cleanup);

describe("BackToTop", () => {
  it("既定ではトップへのリンクを表示する", () => {
    render(<BackToTop />);
    const link = screen.getByRole("link", { name: "← トップに戻る" });
    expect(link.getAttribute("href")).toBe("/");
  });

  it("リンクはナビゲーションのランドマークに入っている（axeのregion違反を避ける）", () => {
    render(<BackToTop />);
    const nav = screen.getByRole("navigation", { name: "トップへ戻る" });
    expect(nav.contains(screen.getByRole("link", { name: "← トップに戻る" }))).toBe(true);
  });

  it("hrefとlabelをpropsで差し替えられる", () => {
    render(<BackToTop href="/apps/" label="← 一覧に戻る" />);
    const link = screen.getByRole("link", { name: "← 一覧に戻る" });
    expect(link.getAttribute("href")).toBe("/apps/");
  });
});
