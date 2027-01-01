"use strict";

// AI駆動開発ガイドのプロンプトと、文書への導線が切れていないかを確認する。
// 手順の正本はフェーズ文書であり、プロンプトは正本を読ませる入口である。
// プロンプトが正本を名指ししなくなると、ノウハウが取り込まれなくなる。
// そのため、次の4点を機械的に確かめる。
//
// - フェーズ2〜6のプロンプトが、自フェーズ文書とCLAUDE.mdを名指しする
// - フェーズ1のプロンプトが、条件つきの読み込みの指示を持つ
//   （リポジトリを開いているならCLAUDE.mdを読む。リポジトリがまだ無いなら読まなくてよい）
// - フェーズ1〜6のプロンプトが、書き換えずに貼る対話型であること
// - CLAUDE.mdのルーティング表のリンク先が実在する
// - docs/配下の文書が、同ディレクトリの索引（README.md）か
//   CLAUDE.mdのどちらかから辿れる
//
// 使い方: node scripts/check-ai-guide-coverage.js
// validate.jsからも呼ばれる。

const fs = require("node:fs");
const path = require("node:path");

const PHASE_DOCS = {
  2: "ai/ai-driven-app-phase2-minimum-app.md",
  3: "ai/ai-driven-app-phase3-refactoring.md",
  4: "ai/ai-driven-app-phase4-modernize.md",
  5: "ai/ai-driven-app-inventory-phase.md",
  6: "ai/ai-driven-app-phase6-auto-pickup.md",
};

// フェーズ1は、リポジトリ作成前にも使う。
// リポジトリがあるときだけCLAUDE.mdを読ませるため、条件つきの指示を確かめる。
const PHASE1_CONDITIONAL_PHRASES = ["リポジトリを開いているなら", "読まなくてよい"];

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

// フェーズ1のプロンプトが、条件つきの読み込みの指示を持つかを確認する。
function checkPhase1Prompt(prompt) {
  if (!prompt) {
    return ["フェーズ1のプロンプトが見つかりません"];
  }
  const problems = [];
  if (!prompt.includes("CLAUDE.md")) {
    problems.push(
      "フェーズ1のプロンプトに、条件つきの読み込みの指示（CLAUDE.md）がありません"
    );
  }
  for (const phrase of PHASE1_CONDITIONAL_PHRASES) {
    if (!prompt.includes(phrase)) {
      problems.push(
        `フェーズ1のプロンプトに、条件つきの読み込みの指示がありません: ${phrase}`
      );
    }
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
// indexes: docs/配下のディレクトリ（docs/からの相対パス、直下は空文字）
//   ごとの索引README.md本文。docPaths: docs/配下のMarkdown文書の
//   相対パス一覧（索引README.mdを除く）。
// exists: リンク先の実在を確かめる関数（相対パスを受け取る）。
// 戻り値: 問題の説明の配列（空なら問題なし）。
function evaluate({ curriculum, claudeMd, indexes, docPaths, exists }) {
  const problems = [];
  const prompts = extractPrompts(curriculum);

  for (const [phase, doc] of Object.entries(PHASE_DOCS)) {
    problems.push(...checkPrompt(phase, doc, prompts[phase]));
  }
  problems.push(...checkPhase1Prompt(prompts[1]));
  for (const phase of DIALOGUE_PHASES) {
    problems.push(...checkDialoguePrompt(phase, prompts[phase]));
  }

  // CLAUDE.md内のdocs/リンクは、すべて実在すること。
  const linkPattern = /\]\((docs\/[a-zA-Z0-9-/]+\.md)\)/g;
  for (const match of claudeMd.matchAll(linkPattern)) {
    if (!exists(match[1])) {
      problems.push(`CLAUDE.mdのリンク先が実在しません: ${match[1]}`);
    }
  }

  // docs/配下の文書は、同ディレクトリの索引かCLAUDE.mdから辿れること。
  for (const docPath of docPaths) {
    const dir = path.posix.dirname(docPath);
    const index = indexes[dir === "." ? "" : dir] ?? "";
    const name = path.posix.basename(docPath);
    if (!index.includes(name) && !claudeMd.includes(`docs/${docPath}`)) {
      problems.push(
        `docs/${docPath}が同ディレクトリの索引にもCLAUDE.mdにも無く、辿れません`
      );
    }
  }

  return problems;
}

// docs/配下を辿り、索引README.md本文と文書の相対パス一覧を集める。
// 生成物（docs/generated/）は文書ではないため除く。
function collectDocIndex(repoRoot) {
  const indexes = {};
  const docPaths = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(path.join(repoRoot, "docs", dir), {
      withFileTypes: true,
    })) {
      const relative = dir ? `${dir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (relative !== "generated") walk(relative);
      } else if (entry.name === "README.md") {
        indexes[dir] = fs.readFileSync(
          path.join(repoRoot, "docs", relative),
          "utf-8"
        );
      } else if (entry.name.endsWith(".md")) {
        docPaths.push(relative);
      }
    }
  };
  walk("");
  return { indexes, docPaths };
}

function main() {
  const repoRoot = path.resolve(__dirname, "..");
  const read = (relative) => fs.readFileSync(path.join(repoRoot, relative), "utf-8");
  const problems = evaluate({
    curriculum: read("docs/ai/ai-driven-app-curriculum.md"),
    claudeMd: read("CLAUDE.md"),
    ...collectDocIndex(repoRoot),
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

module.exports = { evaluate, extractPrompts, collectDocIndex, PHASE_DOCS };
