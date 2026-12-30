// 共有用の画像（site/og-image.png）を作る（issue #2588）。
// ハブページをスマホ幅で開き、2か所の画面を撮って、横に並べた 1200×630（1.91:1）の画像にする。
//   左: 一覧の上の部分（アイコン・題名・最初のカテゴリのアプリ）
//   右: 2つ目のカテゴリの先頭（別のカテゴリのアプリが見える位置）
//
// 使い方（site/ で実行）: node scripts/generate-og-image.js
// 一覧（site/apps.json）が変わったら、作り直して、og-image.png をコミットする。
// 前提: Playwright と Chromium が使えること（このリポジトリの依存には入れていない。画像はコミットするため、
// 公開のworkflowでは動かさない）。
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { OG_IMAGE_FILE, OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT } = require("./generate.js");

const siteRoot = path.resolve(__dirname, "..");
const distDir = path.join(siteRoot, "dist");
const outputPath = path.join(siteRoot, OG_IMAGE_FILE);

// スマホ幅（css px）。左右の画面は、同じ幅・同じ高さで撮る
const PHONE_WIDTH = 390;
// 画像の中の1枚の大きさ（px）。1200×630 の中に、2枚と余白（左右40・上下30・間40）が収まる
const FRAME_WIDTH = 540;
const FRAME_HEIGHT = 570;
const FRAME_GAP = 40;
const BACKGROUND = "#e9eef8";

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

function loadPlaywright() {
  try {
    return require("playwright");
  } catch {
    throw new Error("Playwright が見つかりません。Playwright と Chromium を使える環境で実行してください。");
  }
}

// dist を、手元のHTTPで配信する（file:// だと、fetch や相対パスの動きが公開と変わるため）
function serveDist() {
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const relative = pathname.endsWith("/") ? `${pathname}index.html` : pathname;
    const filePath = path.join(distDir, path.normalize(relative));
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, { "Content-Type": CONTENT_TYPES[path.extname(filePath)] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(response);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function main() {
  // 公開と同じ内容で撮るため、まず dist を作る（README.md は、同期済みなら変わらない）
  execFileSync(process.execPath, [path.join(__dirname, "generate.js")], { cwd: siteRoot, stdio: "inherit" });

  const { chromium } = loadPlaywright();
  const server = await serveDist();
  const browser = await chromium.launch();
  try {
    const scale = FRAME_WIDTH / PHONE_WIDTH;
    const clipHeight = FRAME_HEIGHT / scale;
    const context = await browser.newContext({
      viewport: { width: PHONE_WIDTH, height: 844 },
      deviceScaleFactor: scale,
      colorScheme: "light",
    });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);

    // 右の画面は、2つ目のカテゴリの見出しの少し上から撮る
    const secondGroupTop = await page.evaluate(() => {
      const groups = document.querySelectorAll("[data-category-group]");
      return groups.length > 1 ? groups[1].getBoundingClientRect().top + window.scrollY : null;
    });
    const rightTop = secondGroupTop === null ? 600 : Math.max(0, Math.round(secondGroupTop) - 12);

    const shoot = (top) => page.screenshot({
      type: "png",
      fullPage: true,
      clip: { x: 0, y: top, width: PHONE_WIDTH, height: clipHeight },
    });
    const left = await shoot(0);
    const right = await shoot(rightTop);

    // 2枚を、背景の上に並べて、1200×630 で撮る
    const composePage = await (await browser.newContext({
      viewport: { width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT },
      deviceScaleFactor: 1,
    })).newPage();
    const frame = (buffer) => `<img src="data:image/png;base64,${buffer.toString("base64")}" width="${FRAME_WIDTH}" height="${FRAME_HEIGHT}">`;
    await composePage.setContent(`<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
      html, body { margin: 0; width: ${OG_IMAGE_WIDTH}px; height: ${OG_IMAGE_HEIGHT}px; overflow: hidden; background: ${BACKGROUND}; }
      body { display: flex; align-items: center; justify-content: center; gap: ${FRAME_GAP}px; }
      img { display: block; border-radius: 22px; box-shadow: 0 10px 28px rgba(30, 50, 90, 0.22); }
    </style></head><body>${frame(left)}${frame(right)}</body></html>`);
    const image = await composePage.screenshot({ type: "png", clip: { x: 0, y: 0, width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT } });
    fs.writeFileSync(outputPath, image);
    console.log(`${OG_IMAGE_FILE} を作りました（${OG_IMAGE_WIDTH}×${OG_IMAGE_HEIGHT}）`);
  } finally {
    await browser.close();
    server.close();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { PHONE_WIDTH, FRAME_WIDTH, FRAME_HEIGHT, FRAME_GAP };
