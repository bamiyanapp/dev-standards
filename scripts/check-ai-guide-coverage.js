"use strict";

// AI駆動開発ガイドのプロンプトと、文書への導線が切れていないかを確認する。
// 手順の正本はフェーズ文書であり、プロンプトは正本を読ませる入口である。
// プロンプトが正本を名指ししなくなると、ノウハウが取り込まれなくなる。
// そのため、次の4点を機械的に確かめる。
//
// - フェーズ2〜6のプロンプトが、自フェーズ文書とCLAUDE.mdを名指しする
//   （フェーズ1はリポジトリ作成前の対話であり、この確認だけ対象外）
// - フェーズ1〜6のプロンプトが、書き換えずに貼る対話型であること
// - CLAUDE.mdのルーティング表のリンク先が実在する
// - docs/直下の文書が、READMEの索引かCLAUDE.mdのどちらかから辿れる
//
// 使い方: node scripts/check-ai-guide-coverage.js
// validate.jsからも呼ばれる。

const fs = require("node:fs");
const path = require("node:path");

const PHASE_DOCS = {
  2: "ai-driven-app-phase2-minimum-app.md",
  3: "ai-driven-app-phase3-refactoring.md",
  4: "ai-driven-app-phase4-modernize.md",
  5: "ai-driven-app-inventory-phase.md",
  6: "ai-driven-app-phase6-auto-pickup.md",
};

// プロンプトは書き換えずに貼り、不足情報はAIが質問して集める。
// 虫食いの記号が戻ると、利用者が事前に埋める前提へ逆戻りする。
const DIALOGUE_PHASES = [1, 2, 3, 4, 5, 6];
const DIALOGUE_PHRASES = [
  "不足している情報は推測で埋めず、私に質問してほしい",
  "進める中で疑問があれば、その都度私に確認してほしい",
];

// プロンプト集から、フェーズごとのコードブロックを取り出す。
function extractPrompts(curriculum) {
  const prompts = {};
  const pattern = /### フェーズ(\d)のプロンプト[\s\S]*?^```\n([\s\S]*?)^```/gm;
  for (const match of curriculum.matchAll(pattern)) {
    prompts[Number(match[1])] = match[2];
  }
  return prompts;
}

// 1フェーズ分のプロンプトが、正本を名指ししているかを確認する。
function checkPrompt(phase, doc, prompt) {
  if (!prompt) {
    return [`フェーズ${phase}のプロンプトが見つかりません`];
  }
  const problems = [];
  if (!prompt.includes(doc)) {
    problems.push(
      `フェーズ${phase}のプロンプトが自フェーズ文書（${doc}）を名指ししていません`
    );
  }
  if (!prompt.includes("CLAUDE.md")) {
    problems.push(`フェーズ${phase}のプロンプトがCLAUDE.mdを名指ししていません`);
  }
  if (!prompt.includes("読んだ文書名")) {
    problems.push(
      `フェーズ${phase}のプロンプトに、読んだ文書名の報告指示がありません`
    );
  }
  return problems;
}

// 1フェーズ分のプロンプトが、対話型の約束を持つかを確認する。
function checkDialoguePrompt(phase, prompt) {
  if (!prompt) {
    return [`フェーズ${phase}のプロンプトが見つかりません`];
  }
  const problems = [];
  if (/[〈〉]/.test(prompt)) {
    problems.push(
      `フェーズ${phase}のプロンプトに、利用者が埋める虫食いが残っています`
    );
  }
  for (const phrase of DIALOGUE_PHRASES) {
    if (!prompt.includes(phrase)) {
      problems.push(
        `フェーズ${phase}のプロンプトに、対話で確認する指示がありません: ${phrase}`
      );
    }
  }
  return problems;
}

// curriculum: カリキュラム本文。claudeMd: CLAUDE.md本文。
// readme: README本文。docNames: docs/直下のMarkdownファイル名一覧。
// exists: リンク先の実在を確かめる関数（相対パスを受け取る）。
// 戻り値: 問題の説明の配列（空なら問題なし）。
function evaluate({ curriculum, claudeMd, readme, docNames, exists }) {
  const problems = [];
  const prompts = extractPrompts(curriculum);

  for (const [phase, doc] of Object.entries(PHASE_DOCS)) {
    problems.push(...checkPrompt(phase, doc, prompts[phase]));
  }
  for (const phase of DIALOGUE_PHASES) {
    problems.push(...checkDialoguePrompt(phase, prompts[phase]));
  }

  // CLAUDE.md内のdocs/リンクは、すべて実在すること。
  const linkPattern = /\]\((docs\/[a-z0-9-]+\.md)\)/g;
  for (const match of claudeMd.matchAll(linkPattern)) {
    if (!exists(match[1])) {
      problems.push(`CLAUDE.mdのリンク先が実在しません: ${match[1]}`);
    }
  }

  // docs/直下の文書は、README索引かCLAUDE.mdのどちらかから辿れること。
  for (const name of docNames) {
    if (!readme.includes(name) && !claudeMd.includes(name)) {
      problems.push(
        `docs/${name}がREADMEの索引にもCLAUDE.mdにも無く、辿れません`
      );
    }
  }

  return problems;
}

function main() {
  const repoRoot = path.resolve(__dirname, "..");
  const read = (relative) => fs.readFileSync(path.join(repoRoot, relative), "utf-8");
  const docNames = fs
    .readdirSync(path.join(repoRoot, "docs"))
    .filter((name) => name.endsWith(".md"));
  const problems = evaluate({
    curriculum: read("docs/ai-driven-app-curriculum.md"),
    claudeMd: read("CLAUDE.md"),
    readme: read("README.md"),
    docNames,
    exists: (relative) => fs.existsSync(path.join(repoRoot, relative)),
  });
  if (problems.length > 0) {
    console.error("AI駆動開発ガイドの導線に問題があります:");
    for (const problem of problems) {
      console.error(`  - ${problem}`);
    }
    process.exit(1);
  }
  console.log("AI駆動開発ガイドのプロンプトと文書導線を確認しました");
}

if (require.main === module) main();

module.exports = { evaluate, extractPrompts, PHASE_DOCS };
