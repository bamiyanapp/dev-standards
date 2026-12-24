import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import OtherApps, { OTHER_APPS_HUB_URL } from "./OtherApps.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;
beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const APPS = [
  { id: "karuta", name: "karuta", description: "カルタ読み上げアプリ", url: "https://example.com/karuta/", loginRequired: false },
  { id: "camp-stock", name: "Camp-Stock", description: "キャンプ道具管理アプリ", url: "https://example.com/camp/", loginRequired: true },
];

describe("OtherApps", () => {
  it("自分自身を除いたアプリ一覧とハブページへのリンクを出す", () => {
    act(() => root.render(<OtherApps apps={APPS} currentAppId="karuta" />));
    const links = [...container.querySelectorAll("a")].map((a) => [a.textContent, a.href]);
    expect(links).toContainEqual(["🔒 Camp-Stock", "https://example.com/camp/"]);
    expect(links.some(([text]) => text.includes("karuta"))).toBe(false);
    expect(links.at(-1)).toEqual(["アプリ一覧を見る →", OTHER_APPS_HUB_URL]);
    expect(container.textContent).toContain("他のアプリもどうぞ");
    expect(container.textContent).toContain("キャンプ道具管理アプリ");
  });

  it("appsが無い場合はハブページへのリンクだけを出す", () => {
    act(() => root.render(<OtherApps />));
    const links = [...container.querySelectorAll("a")];
    expect(links).toHaveLength(1);
    expect(links[0].href).toBe(OTHER_APPS_HUB_URL);
  });
});
