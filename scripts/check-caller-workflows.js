"use strict";

// 参照側に、reusable workflowを呼ぶ呼び出し側workflowがあるかを確認する（issue #2654）。
// schedule・workflow_run・pull_request_review等のトリガーは、呼び出し側の`on:`でしか
// 定義できないため、reusable側の既定値だけでは有効化できない仕掛けがある。
// 呼び出し側ファイルが無いと、無言で効かないままになるため、警告で担保する。
//
// - 警告にとどめ、終了コードは常に0（check-periodic-scansと同じ運用）
// - 意図的に導入しない場合は、`.github/caller-workflows-opt-out.json`に理由を書く
//     { "claude-pr-watch": "自動着手を使っていないため" }
//   理由が空のopt-outは、無効として警告する
// - cleanup-branchesをscheduleで呼ぶのにdry_runがfalseでない場合は、
//   削除されないまま放置されているとして警告する（dry_runの既定は、安全側のtrueのまま。
//   手動実行（workflow_dispatch）だけの呼び出しは、実行のたびに人が選ぶため警告しない）
// - periodic-scansは、scheduleで定期スキャン系reusableを呼ぶworkflowの有無を見る。
//   スキャンごとの導入漏れは、check-periodic-scans.jsが別に警告する
// - 判定は、workflowのテキストで行う（コメントを除く）
//
// 使い方: node check-caller-workflows.js   （参照側のリポジトリのルートで実行）

const fs = require("node:fs");
const path = require("node:path");

const OPT_OUT_FILE = ".github/caller-workflows-opt-out.json";
const PERIODIC_SCANS = [
  "dependency-full-scan",
  "dependency-deprecation-scan",
  "runtime-version-scan",
  "secret-full-scan",
  "lambda-runtime-eol-scan",
];

// trigger: 呼び出し側に必要なトリガー。nullは、トリガーを問わない
const TARGETS = [
  { name: "codeql", label: "CodeQL", reusable: "codeql", trigger: null },
  { name: "claude-pr-watch", label: "claude-pr-watch（自動着手PRの見届け）", reusable: "claude-pr-watch", trigger: "workflow_run" },
  { name: "merge-on-approval", label: "merge-on-approval（承認での自動マージ）", reusable: "merge-on-approval", trigger: "pull_request_review" },
  { name: "periodic-scans", label: "定期スキャン（periodic-scans）", reusable: null, trigger: "schedule" },
  { name: "cleanup-branches", label: "cleanup-branches（不要ブランチの削除）", reusable: "cleanup-branches", trigger: null },
];

function stripComments(text) {
  return text.split("\n").map((line) => line.replace(/(^|\s)#.*$/, "")).join("\n");
}

const hasReason = (reason) => typeof reason === "string" && reason.trim() !== "";
const calls = (body, reusable) => new RegExp(`uses:\\s*\\S*reusable-${reusable}\\.yml`).test(body);
const hasTrigger = (body, trigger) => body.split("\n").some((line) => line.trim().startsWith(`${trigger}:`));

function isIntroduced(bodies, target) {
  return bodies.some((body) => {
    if (target.trigger && !hasTrigger(body, target.trigger)) return false;
    if (target.name === "periodic-scans") return PERIODIC_SCANS.some((scan) => calls(body, scan));
    return calls(body, target.reusable);
  });
}

// scheduleでcleanup-branchesを呼ぶのに、dry_run: falseが無い状態を警告する
function cleanupDryRunFindings(bodies, optOut) {
  const scheduled = bodies.filter((body) => hasTrigger(body, "schedule") && calls(body, "cleanup-branches"));
  if (scheduled.length === 0) return [];
  const dryRunFalse = (body) => body.split("\n").some((line) => line.trim().replace(/["']/g, "") === "dry_run: false");
  if (scheduled.some(dryRunFalse)) return [];
  const reason = optOut["cleanup-branches-dry-run"];
  if (hasReason(reason)) return [];
  return [{
    name: "cleanup-branches-dry-run",
    label: "cleanup-branchesのdry_run",
    reason: reason === undefined
      ? `cleanup-branchesをscheduleで呼んでいますが、dry_runがfalseでないため、ブランチは削除されません。dry_run: falseにするか、${OPT_OUT_FILE}のcleanup-branches-dry-runに理由を書いてください`
      : `${OPT_OUT_FILE}のcleanup-branches-dry-runに、理由（空でない文字列）を書いてください`,
  }];
}

// workflows: [{ file, text }]。optOut: { [対象名]: 理由 }。戻り値: [{ name, label, reason }]
function evaluate(workflows, optOut) {
  const bodies = workflows.map(({ text }) => stripComments(text));
  const findings = [];
  for (const target of TARGETS) {
    const reason = optOut[target.name];
    if (hasReason(reason) || isIntroduced(bodies, target)) continue;
    const triggerNote = target.trigger ? `（${target.trigger}トリガーつき）` : "";
    findings.push({
      ...target,
      reason: reason === undefined
        ? `${target.label}を呼ぶworkflow${triggerNote}が見つかりません。導入するか、${OPT_OUT_FILE}の${target.name}に理由を書いてください`
        : `${OPT_OUT_FILE}の${target.name}に、理由（空でない文字列）を書いてください`,
    });
  }
  return [...findings, ...cleanupDryRunFindings(bodies, optOut)];
}

function readOptOut() {
  try {
    const parsed = JSON.parse(fs.readFileSync(OPT_OUT_FILE, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function main() {
  const dir = ".github/workflows";
  if (!fs.existsSync(dir)) return;
  const workflows = fs
    .readdirSync(dir)
    .filter((f) => /\.ya?ml$/.test(f))
    .map((f) => ({ file: path.posix.join(dir, f), text: fs.readFileSync(path.join(dir, f), "utf8") }));
  const findings = evaluate(workflows, readOptOut());
  if (findings.length === 0) {
    console.log("呼び出し側workflowは、導入済みか、理由つきで導入しないと明示されています。");
    return;
  }
  for (const f of findings) console.log(`::warning::呼び出し側workflow未導入: ${f.reason}`);
}

if (require.main === module) main();

module.exports = { evaluate, TARGETS, OPT_OUT_FILE };
