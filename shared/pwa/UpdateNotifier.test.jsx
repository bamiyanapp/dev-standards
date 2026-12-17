import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import UpdateNotifier, { extractScriptSrcs, hasNewVersion, normalizeScriptSrc } from "./UpdateNotifier.jsx";

function installSW(controller) {
  const target = new EventTarget();
  target.controller = controller;
  Object.defineProperty(navigator, "serviceWorker", { value: target, configurable: true });
  return target;
}

beforeEach(() => installSW({}));
afterEach(() => {
  cleanup();
  delete navigator.serviceWorker;
});

describe("UpdateNotifier", () => {
  it("既存の制御下で切り替わったら更新バナーを表示する", () => {
    const sw = installSW({});
    render(<UpdateNotifier />);
    expect(screen.queryByRole("alert")).toBeNull();
    act(() => void sw.dispatchEvent(new Event("controllerchange")));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: "更新する" })).toBeTruthy();
  });

  it("初回インストール（制御なし）では表示しない", () => {
    const sw = installSW(null);
    render(<UpdateNotifier />);
    act(() => void sw.dispatchEvent(new Event("controllerchange")));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("serviceWorker未対応でも例外にならない", () => {
    delete navigator.serviceWorker;
    expect(() => render(<UpdateNotifier />)).not.toThrow();
  });

  it("アンマウントでリスナーを外す", () => {
    const sw = installSW({});
    const { unmount } = render(<UpdateNotifier />);
    unmount();
    expect(() => sw.dispatchEvent(new Event("controllerchange"))).not.toThrow();
  });
});

describe("hasNewVersion（#1709）", () => {
  it("スクリプト名が変われば新バージョンとみなす", () => {
    expect(extractScriptSrcs('<script src="/assets/index-abc.js"></script>')).toEqual(["/assets/index-abc.js"]);
    expect(hasNewVersion(["/assets/index-abc.js"], '<script src="/assets/index-def.js"></script>')).toBe(true);
    expect(hasNewVersion(["/assets/index-abc.js"], '<script src="/assets/index-abc.js"></script>')).toBe(false);
    expect(hasNewVersion(["/assets/index-abc.js"], "<html></html>")).toBe(false);
  });

  it("相対パスと絶対パスの表記違いでは誤検知しない", () => {
    expect(normalizeScriptSrc("assets/index-abc.js")).toBe("/assets/index-abc.js");
    expect(hasNewVersion(["assets/index-abc.js"], '<script src="/assets/index-abc.js"></script>')).toBe(false);
    expect(hasNewVersion(["assets/index-abc.js"], '<script src="/assets/index-def.js"></script>')).toBe(true);
  });

  it("単一引用符のsrcも取り出す", () => {
    expect(extractScriptSrcs("<script type='module' src='/assets/index-abc.js'></script>")).toEqual([
      "/assets/index-abc.js",
    ]);
  });
});
