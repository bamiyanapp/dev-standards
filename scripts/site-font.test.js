"use strict";

// 共通フォント（かるたと同じM PLUS Rounded 1c）のセルフホストを固定する。
// site-generate.test.jsが実効行数上限を超えるため、フォント分を分けた。

const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");

const { FONT_STYLESHEET, copyFontAssets, renderRedirectHtml } = require("../site/scripts/generate.js");

const app = { id: "example", name: "例", url: "https://example.com/app/" };

test("共通フォントは@fontsourceからwoff2だけをコピーしてセルフホストする", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "site-font-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const packageDir = path.join(root, "package");
  fs.mkdirSync(path.join(packageDir, "files"), { recursive: true });
  for (const weight of [400, 700]) {
    fs.writeFileSync(path.join(packageDir, "files", `font-${weight}.woff2`), "woff2");
    fs.writeFileSync(
      path.join(packageDir, `${weight}.css`),
      `@font-face { font-family: 'M PLUS Rounded 1c'; font-weight: ${weight}; ` +
        `src: url(./files/font-${weight}.woff2) format('woff2'), ` +
        `url(./files/font-${weight}.woff) format('woff'); }`
    );
  }
  const distDir = path.join(root, "dist");
  copyFontAssets(distDir, packageDir);
  const css = fs.readFileSync(path.join(distDir, FONT_STYLESHEET), "utf-8");
  assert.ok(css.includes("font-weight: 400") && css.includes("font-weight: 700"));
  assert.ok(!css.includes(".woff)"));
  assert.ok(fs.existsSync(path.join(distDir, "fonts", "files", "font-400.woff2")));
  assert.ok(fs.existsSync(path.join(distDir, "fonts", "files", "font-700.woff2")));
  // リダイレクトページも同じフォントで出す
  assert.ok(renderRedirectHtml(app).includes(`href="../../${FONT_STYLESHEET}"`));
});
