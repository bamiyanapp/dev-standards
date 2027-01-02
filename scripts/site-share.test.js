"use strict";

// ハブページの共有（#2594）: URLのコピーと、QRコードの表示を固定する。
// QRコードは、生成した内容を、読み取りの部品（jsQR）で読み戻して、共有したURLになることを確かめる。

const test = require("node:test");
const { afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const jsQR = require("jsqr");

const {
  groupApps,
  renderIndexHtml,
  copyQrLibrary,
  QR_SCRIPT_FILE,
} = require("../site/scripts/generate.js");

const QR_PACKAGE_DIR = path.dirname(path.dirname(require.resolve("qrcode-generator")));
const QR_SOURCE = fs.readFileSync(path.join(QR_PACKAGE_DIR, "dist", "qrcode.js"), "utf8");

const APPS = [
  { id: "open", category: "play", name: "公開アプリ", description: "説明", url: "https://example.com/open/", repoUrl: "https://github.com/example/open" },
  { id: "locked", category: "play", name: "ログイン必須アプリ", description: "説明", url: "https://example.com/locked/", repoUrl: "https://github.com/example/locked", loginRequired: true },
];
const html = renderIndexHtml(groupApps({ categories: [{ id: "play", name: "遊び" }], apps: APPS }));

// 開いたページは、テストごとに閉じる（閉じないと、タイマーが残って、テストが終わらない）
const opened = [];
afterEach(() => { for (const w of opened.splice(0)) w.close(); });

// HTMLを、スクリプトを動かせる形で開く。QRコードの部品は、本番と同じく、別ファイルで読み込む
function openPage({ clipboard, showModal = false, url = "https://hub.example.com/#c=play" } = {}) {
  const page = html.replace(`<script src="${QR_SCRIPT_FILE}" defer></script>`, () => `<script>${QR_SOURCE}</script>`);
  const dom = new JSDOM(page, { runScripts: "dangerously", url });
  const { window } = dom;
  opened.push(window);
  if (clipboard !== undefined) Object.defineProperty(window.navigator, "clipboard", { value: clipboard, configurable: true });
  if (!showModal) delete window.HTMLDialogElement.prototype.showModal; // showModal が無い環境（jsdom・旧い端末）の経路
  return window;
}

// 先頭のカードの共有ボタンと、そのURL（並びは、並べ替えの規則で決まるため、決め打ちしない）
const firstButton = (document) => document.querySelector(".app-card .app-share-btn");
const firstUrl = (document) => firstButton(document).getAttribute("data-share-url");

// QRコードの図（SVG）を、読み取りの部品が読める画像へ直す。
// 暗いマスは、path の「M<x>,<y>l<幅>,0 …」（正方形ごと）で描かれる。背景は白。
function decodeSvg(svg) {
  const size = Number(svg.getAttribute("viewBox").split(" ")[2]);
  const scale = 4;
  const side = size * scale;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  const d = svg.querySelector("path").getAttribute("d");
  let squares = 0;
  for (const [, x, y, w] of d.matchAll(/M(\d+),(\d+)l(\d+),0/g)) {
    squares++;
    for (let row = Number(y) * scale; row < (Number(y) + Number(w)) * scale; row++) {
      for (let col = Number(x) * scale; col < (Number(x) + Number(w)) * scale; col++) {
        const at = (row * side + col) * 4;
        data[at] = data[at + 1] = data[at + 2] = 0;
      }
    }
  }
  assert.ok(squares > 0, "暗いマスが描かれている");
  return jsQR(data, side, side);
}

test("各アプリのカードに、共有ボタンがある。非公開（ログイン必須）のアプリにも、同じ形である", () => {
  const { document } = openPage().document.defaultView;
  const buttons = [...document.querySelectorAll(".app-card .app-share-btn")];
  assert.equal(buttons.length, APPS.length);
  assert.deepEqual(buttons.map((b) => b.getAttribute("data-share-url")).sort(), APPS.map((a) => a.url).sort());
  // ショートカット（go/<id>/）ではなく、アプリの公開URLを共有する
  assert.ok(buttons.every((b) => !b.getAttribute("data-share-url").includes("/go/")));
  assert.ok(buttons.every((b) => b.getAttribute("aria-label").endsWith("を共有")));
});

test("JavaScriptが使えないときは、共有ボタンは見えない。使えるときだけ、出る", () => {
  const rawWindow = new JSDOM(html).window; // スクリプトを動かさない
  opened.push(rawWindow);
  const raw = rawWindow.document;
  assert.ok([...raw.querySelectorAll(".app-share-btn")].every((b) => b.hidden));
  assert.equal(raw.querySelector(".share-bar").hidden, true);
  const { document } = openPage();
  assert.ok([...document.querySelectorAll(".app-share-btn")].every((b) => !b.hidden));
  assert.equal(document.querySelector(".share-bar").hidden, false);
});

test("「このページを共有」は、いまの絞り込みのURLを、QRコードとコピーの対象にする", () => {
  const window = openPage({ url: "https://hub.example.com/#c=play" });
  const { document } = window;
  document.getElementById("share-page").click();
  assert.equal(document.getElementById("share-url").value, "https://hub.example.com/#c=play");
  assert.ok(document.getElementById("share-dialog").hasAttribute("open"));
});

test("QRコードを読み取ると、共有したURLが得られる（アプリのURLも、絞り込みのURLも）", () => {
  for (const label of ["app", "filter"]) {
    const window = openPage({ url: "https://hub.example.com/#c=play" });
    const { document } = window;
    const url = label === "app" ? firstUrl(document) : "https://hub.example.com/#c=play";
    if (label === "app") firstButton(document).click();
    else document.getElementById("share-page").click();
    const svg = document.querySelector("#share-qr svg");
    assert.ok(svg, `${label}: QRコードの図が出る`);
    const read = decodeSvg(svg);
    assert.ok(read, `${label}: 読み取れる`);
    assert.equal(read.data, url);
  }
});

test("コピー: navigator.clipboard があれば、書き込む。書き込めたら「コピーしました」と出る", async () => {
  const written = [];
  const window = openPage({ clipboard: { writeText: (text) => { written.push(text); return Promise.resolve(); } } });
  const { document } = window;
  firstButton(document).click();
  document.getElementById("share-copy").click();
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  assert.deepEqual(written, [firstUrl(document)]);
  assert.equal(document.getElementById("share-message").textContent, "コピーしました");
});

test("コピー: navigator.clipboard が無い環境（iOS Safari など）でも、例外を投げず、URLを選べる状態で出す", () => {
  const window = openPage({ clipboard: undefined });
  const { document } = window;
  assert.equal(typeof window.navigator.clipboard, "undefined"); // 前提: コピーのAPIが無い
  firstButton(document).click();
  assert.doesNotThrow(() => document.getElementById("share-copy").click());
  const input = document.getElementById("share-url");
  assert.equal(input.value, firstUrl(document));
  assert.equal(input.selectionStart, 0);
  assert.equal(input.selectionEnd, firstUrl(document).length); // URLが、選択された状態になる
  assert.match(document.getElementById("share-message").textContent, /長押しして、コピーしてください/);
});

test("コピー: 書き込みが断られたときも、例外を投げず、URLを選べる状態にする", async () => {
  const window = openPage({ clipboard: { writeText: () => Promise.reject(new Error("denied")) } });
  const { document } = window;
  firstButton(document).click();
  document.getElementById("share-copy").click();
  await new Promise((resolve) => window.setTimeout(resolve, 0));
  assert.match(document.getElementById("share-message").textContent, /コピーできませんでした/);
  assert.equal(document.getElementById("share-url").selectionEnd, firstUrl(document).length);
});

test("ダイアログは、閉じるボタン・背景のタップ・Escapeで閉じる。中身のタップでは、閉じない", () => {
  const window = openPage();
  const { document } = window;
  const dialog = document.getElementById("share-dialog");
  const openIt = () => firstButton(document).click();
  openIt();
  document.querySelector(".share-body").dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assert.ok(dialog.hasAttribute("open"), "中身のタップでは、閉じない");
  document.getElementById("share-close").click();
  assert.ok(!dialog.hasAttribute("open"), "閉じるボタン");
  openIt();
  dialog.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assert.ok(!dialog.hasAttribute("open"), "背景のタップ（ダイアログ自身へのクリック）");
  openIt();
  dialog.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.ok(!dialog.hasAttribute("open"), "Escape");
});

test("QRコードの部品が読み込めていなくても、例外を投げず、URLのコピーはできる", () => {
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://hub.example.com/" });
  opened.push(dom.window);
  const { document } = dom.window;
  assert.doesNotThrow(() => firstButton(document).click());
  assert.equal(document.querySelector("#share-qr svg"), null);
  assert.equal(document.getElementById("share-url").value, firstUrl(document));
});

test("QRコードの部品は、外部の配信（CDN）でなく、同じサイトのファイルとして置く", () => {
  assert.match(html, new RegExp(`<script src="${QR_SCRIPT_FILE}" defer></script>`));
  assert.ok(!/<script[^>]+src="https?:\/\//.test(html), "外部のスクリプトを読み込まない");
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), "hub-qr-"));
  try {
    copyQrLibrary(dist, QR_PACKAGE_DIR);
    assert.equal(fs.readFileSync(path.join(dist, QR_SCRIPT_FILE), "utf8"), QR_SOURCE);
  } finally {
    fs.rmSync(dist, { recursive: true, force: true });
  }
});
