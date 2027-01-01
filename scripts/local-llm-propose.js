#!/usr/bin/env node
"use strict";

// シャドーモードの結果を、PRとイシューへ返す（#2492）。
//   成功した件: 軽量LLMのパッチを適用して、PRを出す（open-bot-pr.js と共通の処理）。
//   失敗した件: 引き継ぎデータをイシューへコメントし、ラベル ready-for-auto を付けて、Claudeへ渡す。
// 使い方: node scripts/local-llm-propose.js --results FILE --handoff-dir DIR [--repo OWNER/REPO]
// マージは、リポジトリの通常の仕組み（CI・承認）に任せる。ここではPRを出すだけである。

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { isSafeRelativePath } = require("./local-llm-cases.js");
const { openBotPr, runCommand, runUrlFromEnv } = require("./open-bot-pr.js");
const { LEDGER_ISSUE, normalizeBaseline, upsertLedger } = require("./local-llm-ledger.js");

const PR_LABEL = "local-llm-pr";
const HANDOFF_LABEL = "ready-for-auto";
// このラベルが付いたPRは、claude-pr-watch が、CIの完了まで見届ける。失敗すれば、Claudeが直す（#2531）。
// 軽量LLMのPRには、軽量LLMが先に直し（local-llm-ci-repair.yml）、直せなかったときだけ付ける
const WATCH_LABEL = "claude-watch";
const WATCH_LABEL_COLOR = "1d76db";
const WATCH_LABEL_DESCRIPTION = "Claudeが、CIの完了まで見届けて、失敗を直す（claude-pr-watch）";
const NO_HANDOFF_LABELS = ["needs-human"];
// コメントの上限（65536文字）に収める
const MAX_COMMENT = 60000;

function issueNumber(id) {
  const match = /^issue-(\d+)$/.exec(String(id ?? ""));
  return match ? Number(match[1]) : null;
}

// パッチが触るファイル。安全でないパスがあれば、null
function patchPaths(patch) {
  const files = [...String(patch).matchAll(/^diff --git a\/(\S+) b\/\S+$/gm)].map((match) => match[1]);
  return files.length > 0 && files.every(isSafeRelativePath) ? files : null;
}

// 結果1件ごとに、やることを決める。成功（patchあり）はPR、それ以外はClaudeへ渡す
function planFor(results) {
  return results.map((result, index) => {
    const number = issueNumber(result.id);
    if (number === null) return { index, number, action: "skip", result };
    const accepted = result.stage === "passed" && typeof result.patch === "string" && result.patch !== "";
    return { index, number, action: accepted ? "propose" : "escalate", result };
  });
}

// 見届けのラベルを、無ければ作る。.github/labels.json は報告だけで、ラベルは自動では作られない。
// 付けるのは、軽量LLMが直せなかったときだけである（local-llm-ci-repair.js の handoff）。
// 作れなくても、例外にしない（すでにある場合や、権限が無い場合がある）
function ensureWatchLabel(run, repo) {
  try {
    run("gh", ["api", "-X", "POST", `repos/${repo}/labels`, "-f", `name=${WATCH_LABEL}`, "-f", `color=${WATCH_LABEL_COLOR}`, "-f", `description=${WATCH_LABEL_DESCRIPTION}`]);
  } catch {
    // すでにある（422）か、作る権限が無い。付けるときに、結果が分かる
  }
}

function prBodyLines(number, result) {
  const seconds = Math.round((result.durationMs ?? 0) / 1000);
  return [
    `軽量LLMのシャドーモードが、イシュー #${number} から作った変更です。**内容は、人が読んで確かめていません。**`,
    "",
    "- 成功の判定は、検査が通ったことと、完了の目印が変更後のファイルに入っていることです。内容の正しさの保証ではありません",
    `- 生成から検査までの所要は、約${seconds}秒でした`,
    `- Closes #${number}（このイシューの完了条件は、完了の目印と確認コマンドだけのため、マージで閉じます）`,
    "- CIが通ると、承認を待たずにマージされることがあります。取り込みたくないときは、このPRを閉じてください",
  ];
}

function fence(text) {
  return ["```", String(text).trimEnd().replace(/```/g, "'''"), "```"].join("\n");
}

// 失敗した件の、イシューへのコメント。イシュー本文は、すでにイシューにあるため、書かない
function handoffComment(handoff, runUrl) {
  const lines = [
    `## 軽量LLMで失敗したため、Claudeへ渡します（${handoff.stage}）`,
    "",
    ...(handoff.reasons ?? []).map((reason) => `- ${reason}`),
    "",
    handoff.guidance ?? "",
    "",
    `対象ファイル: ${(handoff.files ?? []).join(", ")}`,
  ];
  if (handoff.failedPatch) lines.push("", "### 失敗したパッチ", "```diff", String(handoff.failedPatch).trimEnd(), "```");
  if (handoff.testOutputTail) lines.push("", "### テストの出力（末尾）", fence(handoff.testOutputTail));
  if (runUrl) lines.push("", `実行: ${runUrl}`);
  const text = lines.join("\n");
  return text.length > MAX_COMMENT ? `${text.slice(0, MAX_COMMENT)}\n\n（長いため、ここで切りました）` : text;
}

function apply(patch, run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "local-llm-propose-"));
  const file = path.join(dir, "patch.diff");
  try {
    fs.writeFileSync(file, patch);
    run("git", ["apply", file]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function proposeOne({ number, result }, { run, runUrl, repo, baseRef }) {
  const paths = patchPaths(result.patch);
  if (!paths) throw new Error("パッチのパスが安全ではない、または読めない");
  const title = run("gh", ["api", `repos/${repo}/issues/${number}`, "--jq", ".title"]);
  try {
    apply(result.patch, run);
    const url = openBotPr({
      paths,
      branch: `local-llm/issue-${number}`,
      title,
      bodyLines: prBodyLines(number, result),
      runLabel: "実行",
      run,
      runUrl,
    });
    if (!url) return { line: `#${number}: 変更が無いため、PRを作りませんでした`, outcome: "no-change" };
    run("gh", ["pr", "edit", url, "--add-label", PR_LABEL]);
    // イシューにも同じラベルを付け、「PR済み」を一覧で見分けられるようにする（#2501）
    run("gh", ["api", "-X", "POST", `repos/${repo}/issues/${number}/labels`, "-f", `labels[]=${PR_LABEL}`]);
    return { line: `#${number}: PR ${url}`, outcome: "pr", url };
  } finally {
    // 次の件のために、基準のコミットへ戻す
    run("git", ["checkout", "-q", "--force", "--detach", baseRef]);
  }
}

function escalateOne({ index, number }, { run, runUrl, repo, handoffDir }) {
  const labels = JSON.parse(run("gh", ["api", `repos/${repo}/issues/${number}`, "--jq", "[.labels[].name]"]));
  const blocker = labels.find((label) => NO_HANDOFF_LABELS.includes(label));
  if (blocker) return { line: `#${number}: ${blocker} が付いているため、Claudeへ渡しません`, outcome: "blocked" };
  const file = path.join(handoffDir, `case-${index}.json`);
  if (!fs.existsSync(file)) return { line: `#${number}: 引き継ぎデータが見つからないため、Claudeへ渡せません（${file}）`, outcome: "no-data" };
  const body = handoffComment(JSON.parse(fs.readFileSync(file, "utf8")), runUrl);
  run("gh", ["api", "-X", "POST", `repos/${repo}/issues/${number}/comments`, "-f", `body=${body}`]);
  if (labels.includes(HANDOFF_LABEL)) return { line: `#${number}: 引き継ぎをコメントした（${HANDOFF_LABEL} は、すでに付いている）`, outcome: "handoff" };
  run("gh", ["api", "-X", "POST", `repos/${repo}/issues/${number}/labels`, "-f", `labels[]=${HANDOFF_LABEL}`]);
  return { line: `#${number}: 引き継ぎをコメントし、${HANDOFF_LABEL} を付けた`, outcome: "handoff" };
}

// 全件を処理する。1件の失敗で、ほかの件を止めない。戻り値: { lines, failed, outcomes }
function proposeAll({ results, handoffDir, repo, run = runCommand, runUrl = "", baseRef }) {
  const lines = [];
  const outcomes = [];
  let failed = 0;
  for (const item of planFor(results)) {
    if (item.action === "skip") continue;
    try {
      const context = { run, runUrl, repo, baseRef, handoffDir };
      const done = item.action === "propose" ? proposeOne(item, context) : escalateOne(item, context);
      lines.push(done.line);
      // 台帳へ、結果段階・所要時間・種別と、取れる範囲の実測（引き継ぎ先Claude・精緻化）を渡す（#2681）
      outcomes.push({
        number: item.number,
        outcome: done.outcome,
        url: done.url,
        stage: item.result.stage,
        durationMs: item.result.durationMs,
        kind: item.result.kind,
        claudeUsage: item.result.claudeUsage,
        refinementTokens: item.result.refinementTokens,
      });
    } catch (error) {
      failed += 1;
      lines.push(`#${item.number}: 失敗しました: ${String(error.message).split("\n")[0]}`);
      outcomes.push({ number: item.number, outcome: "error", stage: item.result.stage, durationMs: item.result.durationMs, kind: item.result.kind });
    }
  }
  return { lines, failed, outcomes };
}

function option(args, name, fallback = "") {
  const at = args.indexOf(name);
  return at >= 0 && args[at + 1] ? args[at + 1] : fallback;
}

function main(args) {
  const resultsFile = option(args, "--results");
  const handoffDir = option(args, "--handoff-dir");
  if (!resultsFile || !handoffDir) {
    console.error("使い方: node scripts/local-llm-propose.js --results FILE --handoff-dir DIR [--repo OWNER/REPO] [--claude-baseline FILE]");
    return 1;
  }
  const repo = option(args, "--repo", process.env.GITHUB_REPOSITORY || "");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    console.error("リポジトリ名（--repo または GITHUB_REPOSITORY）が読めません");
    return 1;
  }
  const results = JSON.parse(fs.readFileSync(resultsFile, "utf8"));
  const baseRef = runCommand("git", ["rev-parse", "HEAD"]);
  const runUrl = runUrlFromEnv();
  const { lines, failed, outcomes } = proposeAll({ results, handoffDir, repo, runUrl, baseRef });
  console.log(lines.length > 0 ? lines.join("\n") : "処理する件が、ありませんでした");
  // 台帳の更新に失敗しても、PRと引き継ぎの結果は、変えない（警告だけ出す）
  try {
    const ledgerIssue = Number(option(args, "--ledger-issue", String(LEDGER_ISSUE)));
    // 基準分布（同じ種別のClaude着手の実測費）。#2397 の claude-usage 集計JSONの配列でもよい
    const baselineFile = option(args, "--claude-baseline");
    const baseline = baselineFile ? normalizeBaseline(JSON.parse(fs.readFileSync(baselineFile, "utf8"))) : null;
    const rows = upsertLedger({ repo, issue: ledgerIssue, outcomes, runUrl, run: runCommand, baseline });
    if (rows > 0) console.log(`台帳（#${ledgerIssue}）を更新しました（${rows}行）`);
  } catch (error) {
    console.warn(`台帳の更新に失敗しました: ${String(error.message).split("\n")[0]}`);
  }
  return failed > 0 ? 1 : 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { ensureWatchLabel, handoffComment, issueNumber, patchPaths, planFor, prBodyLines, proposeAll };
