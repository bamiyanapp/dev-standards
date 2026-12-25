"use strict";

// site/scripts/generate.js のAI駆動開発LP（issue #2293）の生成物を固定する。
// ハブページ側のテスト（site-generate.test.js）が行数上限を超えるため分けた。

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  groupApps,
  renderIndexHtml,
  renderAiLandingHtml,
  AI_PHASES,
} = require("../site/scripts/generate.js");

const groups = groupApps({
  categories: [{ id: "life", name: "暮らし" }],
  apps: [{
    id: "example",
    category: "life",
    name: "例アプリ",
    description: "説明",
    url: "https://example.com/app/",
    repoUrl: "https://github.com/example/example",
  }],
});

test("AI駆動開発LPは、フェーズ0〜6の要約・プロンプト例・ガイド詳細リンクを持ち、ハブと相互リンクする", () => {
  const html = renderAiLandingHtml();
  assert.equal(AI_PHASES.length, 7);
  for (let phase = 0; phase <= 6; phase += 1) {
    assert.ok(html.includes(`フェーズ${phase}：`), `フェーズ${phase}`);
  }
  assert.ok(html.includes("あなたもAI駆動開発しよう"));
  assert.ok(html.includes("docs/ai-driven-app-curriculum.md"));
  assert.ok(html.includes("ai-driven-app-phase6-auto-pickup.md"));
  assert.ok(html.includes("ready-for-auto"));
  // ハブへ戻るリンクと、ハブからLPへのリンク
  assert.ok(html.includes('href="../"'));
  assert.ok(renderIndexHtml(groups).includes('href="ai/"'));
});

test("AI駆動開発LPは、スマホ幅で横スクロールしない形（viewport・折り返し・外部scriptなし）", () => {
  const html = renderAiLandingHtml();
  assert.ok(html.includes('name="viewport" content="width=device-width, initial-scale=1"'));
  assert.ok(html.includes("max-width: 640px"));
  assert.ok(html.includes("white-space: pre-wrap"));
  assert.ok(html.includes("overflow-wrap: anywhere"));
  assert.ok(!/<script[^>]* src=/.test(html) && !/<link[^>]*stylesheet/.test(html));
});
