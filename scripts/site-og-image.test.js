// ハブページの共有用の情報（OGP）と画像のテスト（issue #2588）。
// Facebookは、ページのJavaScriptを動かさないため、HTMLに直接書かれていること、
// og:imageが絶対URLで、実ファイルの大きさと宣言が一致することを守る
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const generate = require("../site/scripts/generate.js");

const siteRoot = path.resolve(__dirname, "..", "site");
const imagePath = path.join(siteRoot, generate.OG_IMAGE_FILE);

function pngSize(file) {
  const data = fs.readFileSync(file);
  assert.deepEqual([...data.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "PNGではない");
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
}

test("ハブページのheadに、og・twitterのタグが、すべてある", () => {
  const html = generate.renderIndexHtml(generate.loadGroups(), generate.loadTechGroups());
  for (const property of ["og:type", "og:site_name", "og:title", "og:description", "og:url", "og:image", "og:image:width", "og:image:height"]) {
    assert.match(html, new RegExp(`<meta property="${property}" content="[^"]+">`), `${property}がない`);
  }
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
});

test("og:imageとog:urlは、https://で始まる絶対URLである", () => {
  const meta = generate.renderOgpMeta();
  assert.match(meta, /property="og:url" content="https:\/\/[^"]+"/);
  assert.match(meta, /property="og:image" content="https:\/\/[^"]+\/og-image\.png"/);
  assert.ok(generate.HUB_URL.startsWith("https://") && generate.HUB_URL.endsWith("/"));
});

test("宣言した大きさは、1200×630（1.91:1）である", () => {
  assert.equal(generate.OG_IMAGE_WIDTH, 1200);
  assert.equal(generate.OG_IMAGE_HEIGHT, 630);
  const meta = generate.renderOgpMeta();
  assert.match(meta, /property="og:image:width" content="1200"/);
  assert.match(meta, /property="og:image:height" content="630"/);
});

test("コミットされた共有用の画像は、宣言した大きさと一致する", () => {
  assert.ok(fs.existsSync(imagePath), "site/og-image.png がない。node scripts/generate-og-image.js で作る");
  assert.deepEqual(pngSize(imagePath), { width: generate.OG_IMAGE_WIDTH, height: generate.OG_IMAGE_HEIGHT });
});

test("共有用の画像は、公開物（dist）へコピーされる。無いときは、何もしない", () => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), "og-dist-"));
  try {
    assert.equal(generate.copyOgImage(dist), true);
    assert.ok(fs.existsSync(path.join(dist, generate.OG_IMAGE_FILE)));
    const emptySite = fs.mkdtempSync(path.join(os.tmpdir(), "og-site-"));
    const emptyDist = fs.mkdtempSync(path.join(os.tmpdir(), "og-dist2-"));
    assert.equal(generate.copyOgImage(emptyDist, emptySite), false);
    assert.equal(fs.existsSync(path.join(emptyDist, generate.OG_IMAGE_FILE)), false);
  } finally {
    fs.rmSync(dist, { recursive: true, force: true });
  }
});
