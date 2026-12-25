"use strict";

// site/scripts/generate.js のかんたんAI駆動開発ガイド（issue #2293）の生成物を固定する。
// ハブページ側のテスト（site-generate.test.js）が行数上限を超えるため分けた。

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  groupApps,
  renderIndexHtml,
  renderAiLandingHtml,
  renderAiGuideHtml,
  renderAiPhaseHtml,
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

test("ガイドは、タイトルと冒頭文、フェーズ0〜6、プロンプト全文とコピーボタンを持ち、GitHubへ飛ばない", () => {
  const html = renderAiLandingHtml();
  assert.equal(AI_PHASES.length, 7);
  assert.ok(html.includes("<title>かんたんAI駆動開発ガイド"));
  assert.ok(html.includes("<h1>かんたんAI駆動開発ガイド</h1>"));
  assert.ok(html.includes("スマホだけで開発してきました"));
  assert.ok(html.includes("寝ている間でも開発が進んでいきます"));
  for (let phase = 0; phase <= 6; phase += 1) {
    assert.ok(html.includes(`フェーズ${phase}：`), `フェーズ${phase}`);
    assert.ok(html.includes(`href="phase${phase}/"`), `phase${phase}リンク`);
  }
  // フェーズ詳細へのリンクはタイトル自体に付け、「詳細を読む」の記述は出さない
  assert.equal((html.match(/<h2><a href="phase\d\/">フェーズ\d：/g) || []).length, 7);
  assert.ok(!html.includes("このフェーズの詳細を読む"));
  // プロンプトは畳み込みで数行だけ見せ、全文はdetails内に置いて
  // コピーボタンで全文をコピーできる
  assert.ok(html.includes("まず簡単な実装方針を示してから、実装してほしい。"));
  assert.ok(html.includes("ready-for-auto"));
  assert.equal((html.match(/class="btn copy-btn"/g) || []).length, 6);
  // コピーボタンは「コピー」に短縮し、テキストボックス右上に置く
  assert.equal((html.match(/class="btn copy-btn" data-copy="copy-\d+">コピー<\/button>/g) || []).length, 6);
  assert.ok(!html.includes(">プロンプトをコピー</button>"));
  assert.ok(html.includes('<div class="prompt-box">'));
  assert.ok(html.includes(".prompt-box { position: relative;"));
  assert.ok(html.includes(".copy-btn { position: absolute; top: 0.35rem; right: 0.35rem;"));
  assert.equal((html.match(/class="prompt-preview"/g) || []).length, 6);
  assert.equal((html.match(/<details class="prompt-details">/g) || []).length, 6);
  assert.ok(html.includes("-webkit-line-clamp: 3"));
  // 「プロンプト（コピーで全文）」のタイトルは出さない
  assert.ok(!html.includes("プロンプト（コピーで全文）"));
  // プロンプト集の説明は、冒頭文の「まとめました。」の後の💡だけからモーダルで出す
  assert.ok(html.includes(
    "フェーズ0から6まで順にまとめました。"
    + '<button type="button" class="hint-btn hint-icon" data-dialog-target="prompt-help"'
    + ' aria-label="プロンプトの使い方" title="プロンプトの使い方">💡</button>',
  ));
  assert.ok(!html.includes(">💡 プロンプトの使い方</button>"));
  assert.ok(html.includes('<dialog class="prompt-help" id="prompt-help"'));
  assert.ok(html.includes("Claude Code on the webへ貼って使います"));
  // プロンプトは書き換えずに貼り、不足情報はAIが質問して集める
  assert.ok(html.includes("書き換えずにコピーして"));
  assert.ok(html.includes("不足している情報は推測で埋めず、私に質問してほしい"));
  assert.ok(html.includes("進める中で疑問があれば、その都度私に確認してほしい"));
  assert.ok(!html.includes("〈"));
  assert.ok(!html.includes("書き換えてください"));
  assert.ok(html.includes("showModal()"));
  // フェーズごとの元の説明（使う場面・要点）も、「全文を見る」の隣の💡だけからモーダルで出す
  assert.equal(
    (html.match(/<summary>プロンプト全文を見る<\/summary><\/details><button type="button" class="hint-btn hint-icon" data-dialog-target="prompt-help-phase\d" aria-label="このプロンプトの説明" title="このプロンプトの説明">💡<\/button>/g) || []).length,
    6,
  );
  assert.ok(!html.includes(">💡 このプロンプトの説明</button>"));
  assert.equal((html.match(/<dialog class="prompt-help" id="prompt-help-phase/g) || []).length, 6);
  assert.ok(html.includes("アイデアが決まっていないとき、アイデア出しの対話に使う"));
  assert.ok(html.includes("候補を見て1つに絞ったら"));
  assert.ok(html.includes("取り込みと検証を実装より先に固定すること"));
  assert.ok(html.includes("判断表を出してから実装に入ること"));
  assert.ok(html.includes("モダナイズを進めるときに使う"));
  assert.ok(html.includes("設計判断を要するissueに"));
  assert.ok(html.includes("構築前の初期設定だけに絞ること"));
  // 説明内のフェーズへのリンクもサイト内ページへ置き換える
  assert.ok(html.includes('<a href="phase1/">フェーズ1</a>で'));
  // 「全文を見る」はプレビューより上にあり、開くとプレビューが消えて全文に差し替わる
  assert.ok(html.indexOf("プロンプト全文を見る") < html.indexOf('class="prompt-preview"'));
  assert.ok(html.includes(".prompt:has(.prompt-details[open]) .prompt-preview { display: none; }"));
  assert.ok(html.includes(".prompt:has(.prompt-details[open]) .prompt-full { display: block; }"));
  // 表の項目列が縦に潰れないよう、最初の列に幅を確保する
  assert.ok(html.includes("th:first-child, td:first-child { width: 34%; min-width: 7em; }"));
  // Bootstrap本体や外部CSSは読み込まず、共通テーマの配色を取り込む
  assert.ok(html.includes("--app-fg: #213547"));
  assert.ok(!html.includes("cdn.jsdelivr.net"));
  assert.ok(html.includes("navigator.clipboard.writeText"));
  // リンク先は全てWebで再構成し、GitHubへ飛ばない
  assert.ok(!html.includes("github.com"));
  assert.ok(html.includes('href="guide/"'));
  // ハブへ戻るリンクと、ハブからガイドへのリンク
  assert.ok(html.includes('href="../"'));
  assert.ok(renderIndexHtml(groups).includes('href="ai/"'));
  assert.ok(renderIndexHtml(groups).includes("かんたんAI駆動開発ガイド"));
});

test("ガイド本文とフェーズ詳細もWebページとして再構成され、GitHubへ飛ばない", () => {
  const guide = renderAiGuideHtml();
  assert.ok(guide.includes("かんたんAI駆動開発ガイド"));
  assert.ok(guide.includes('href="../phase0/"'));
  assert.ok(!guide.includes("github.com"));
  // ガイド本文にはプロンプトを重複して載せず、トップへの案内だけ残す
  assert.ok(!guide.includes("まず簡単な実装方針を示してから、実装してほしい。"));
  assert.ok(!guide.includes('class="btn copy-btn"'));
  // ガイド本文からはプロンプト集（説明と見出し）を削除する
  assert.ok(!guide.includes("プロンプト集"));
  assert.ok(!guide.includes("各フェーズのプロンプトを、ここへ集めた"));
  assert.ok(!guide.includes("ガイドのトップ</a>の各フェーズからコピーできます"));
  assert.ok(guide.includes("関連ドキュメント"));
  // 関連ドキュメントはリンクできるものだけ残し、ファイル名ではなく
  // 適切なタイトルで表示する。リンクできないものは削除する
  assert.ok(guide.includes('<a href="../phase5/">フェーズ5：品質課題の棚卸し</a>'));
  assert.ok(guide.includes('<a href="../phase6/">フェーズ6：イシューの自動消化</a>'));
  const related = guide.slice(guide.indexOf("関連ドキュメント"));
  for (const name of [
    "standard-tech-stack.md",
    "cicd-pipeline-specification.md",
    "code-quality-conventions.md",
    "ai-driven-app-inventory-phase.md",
    "ai-driven-app-phase6-auto-pickup.md",
    "claude-auto-pickup.md",
    "serverless-api-hardening-checklist.md",
    "serverless-api-integrity-checklist.md",
  ]) {
    assert.ok(!related.includes(name), name);
  }
  // フェーズ一覧表のプロンプト列は、飛べないリンクのため列ごと外す
  assert.ok(!guide.includes("<th>プロンプト</th>"));
  assert.ok(!guide.includes("（プロンプトなし）"));
  for (const phase of AI_PHASES) {
    const html = renderAiPhaseHtml(phase);
    assert.ok(html.includes(phase.title), phase.slug);
    assert.ok(html.includes('href="../"'), phase.slug);
    assert.ok(!html.includes("github.com"), phase.slug);
  }
});

test("ガイドは、スマホ幅で横スクロールしない形（viewport・折り返し・外部scriptなし）", () => {
  const html = renderAiLandingHtml();
  assert.ok(html.includes('name="viewport" content="width=device-width, initial-scale=1"'));
  assert.ok(html.includes("max-width: 640px"));
  assert.ok(html.includes("white-space: pre-wrap"));
  assert.ok(html.includes("overflow-wrap: anywhere"));
  assert.ok(!/<script[^>]* src=/.test(html));
  // 共通フォントだけはセルフホストしたCSSを読む（外部CSSは読まない）
  assert.ok(html.includes('<link rel="stylesheet" href="../fonts/m-plus-rounded-1c.css">'));
  assert.ok(!/<link[^>]*stylesheet[^>]*href="https?:/.test(html));
});
