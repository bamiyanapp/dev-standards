"use strict";

// 参照側で、セキュリティ検査が有効になっているかを確認する（issue #1612・#2649・#2650）。
// 「既定で有効、外すなら理由つきopt-out」の方針を、警告で担保する。
//
// - 検査9件はreusable-ci.ymlの既定がtrueのため、書いていないだけでは警告しない。
//   明示的にfalseにしたのに理由が無い場合に警告する
// - npm_ignore_scriptsとenable_cdn_fonts_checkは既定falseのため、
//   trueと書いていない場合に警告する（ネイティブビルド等を壊す恐れがあるため、
//   まず警告対象にする。issue #2649）
// - email_scanはsecret_scanの有効・無効に連鎖させず、単独で警告する。
//   ただし実行はsecret-scan job内のため、secret_scanをfalseにすると動かないことも警告する
// - self_refが無いと、スクリプトを使う検査（IaC・IAM・ヘッダー・DynamoDB・
//   ESLint・AI設定・メール）が起動せず無言でスキップされるため、警告する
// - warnモードの検査7件は、failにするか、期限つきwarnの期限と理由を書く（issue #2650）
// - 警告にとどめ、終了コードは常に0。期限切れのwarnだけ、::error::で強く出す
// - 意図的に有効にしない場合は、enable_xxx: falseと、
//   `.github/security-checks-opt-out.json`への理由の両方を書く
//     { "enable_iam_actions_check": "IAMを定義するserverless.ymlが無い" }
//   理由が空のopt-outは、無効として警告する
// - 期限つきwarnは、同じファイルへモード名で書く
//     { "iac_check_mode": { "since": "2026-12-31", "until": "2027-01-31", "reason": "既存の指摘を是正中" } }
// - 対象条件（requires）を満たさない検査は、確認しない
// - CODEOWNERSの有無も警告する（issue #1761）。ルールセットの「コードオーナー必須」は
//   APIの権限に依存して読めないことがあるため、ここでは見ない
// - 判定は、workflowのテキストで行う（コメントを除き、入力の値を見る）
//
// 使い方: node check-security-checks.js   （参照側のリポジトリのルートで実行）

const fs = require("node:fs");
const path = require("node:path");
const { collectDeclarations } = require("./lambda-runtime-eol.js");

// defaultOn: reusable-ci.ymlの既定がtrueの検査。falseのものは、明示的なtrueを求める
const CHECKS = [
  { name: "enable_secret_scan", label: "シークレット検知", defaultOn: true },
  { name: "enable_email_scan", label: "メールアドレス検知", defaultOn: true },
  { name: "enable_workflow_security_check", label: "workflowの脆弱性検査", defaultOn: true },
  { name: "enable_eslint_rules_check", label: "ESLintルールの検査", defaultOn: true },
  { name: "enable_agent_config_check", label: "AI設定ファイルの変更の検知", defaultOn: true },
  // serverless*.ymlがあるリポジトリだけが対象
  { name: "enable_security_headers_check", label: "セキュリティヘッダーの検査", requires: "serverless", defaultOn: true },
  { name: "enable_iac_check", label: "IaCの静的検査", requires: "serverless", defaultOn: true },
  { name: "enable_iam_actions_check", label: "IAM権限の検査", requires: "serverless", defaultOn: true },
  { name: "enable_dynamodb_protection_check", label: "DynamoDB保護設定の検査", requires: "serverless", defaultOn: true },
  // 既定falseのまま、警告対象にするもの（issue #2649）
  { name: "enable_cdn_fonts_check", label: "Google Fonts CDN読み込みの検査", defaultOn: false },
  { name: "npm_ignore_scripts", label: "npmインストールスクリプトの無効化", defaultOn: false },
];

// warn止まりの検査7件（issue #2650）。enableが既定falseのcdn_fontsは、
// 明示的に有効にしたときだけ、warn放置を確認する
const WARN_MODES = [
  { mode: "workflow_security_check_mode", enable: "enable_workflow_security_check", label: "workflowの脆弱性検査" },
  { mode: "iac_check_mode", enable: "enable_iac_check", label: "IaCの静的検査", requires: "serverless" },
  { mode: "dynamodb_protection_mode", enable: "enable_dynamodb_protection_check", label: "DynamoDB保護設定の検査", requires: "serverless" },
  { mode: "iam_actions_mode", enable: "enable_iam_actions_check", label: "IAM権限の検査", requires: "serverless" },
  { mode: "security_headers_mode", enable: "enable_security_headers_check", label: "セキュリティヘッダーの検査", requires: "serverless" },
  { mode: "cdn_fonts_mode", enable: "enable_cdn_fonts_check", label: "Google Fonts CDN読み込みの検査", enableDefaultOn: false },
  { mode: "eslint_rules_check_mode", enable: "enable_eslint_rules_check", label: "ESLintルールの検査" },
];
const OPT_OUT_FILE = ".github/security-checks-opt-out.json";

function stripComments(text) {
  return text.split("\n").map((line) => line.replace(/(^|\s)#.*$/, "")).join("\n");
}

const hasReason = (reason) => typeof reason === "string" && reason.trim() !== "";

// workflow本文から、入力の値（引用符を外した文字列）を取る。無ければundefined
function inputValue(bodies, name) {
  const re = new RegExp(`^\\s*${name}:\\s*(.+?)\\s*$`, "m");
  for (const body of bodies) {
    const match = re.exec(body);
    if (match) return match[1].replace(/^["']|["']$/g, "");
  }
  return undefined;
}

// CODEOWNERSが無く、理由つきのopt-outも無ければ、警告を返す
function codeownersFindings(optOut, facts) {
  const reason = optOut.codeowners;
  if (facts.hasCodeowners !== false || hasReason(reason)) return [];
  return [{
    name: "codeowners",
    label: "CODEOWNERS",
    reason: reason === undefined
      ? `CODEOWNERSがありません。templates/CODEOWNERSを.github/CODEOWNERSへ置くか、${OPT_OUT_FILE}のcodeownersに理由を書いてください（docs/ci-cd/cicd-security/repository-security-settings/README.md）`
      : `${OPT_OUT_FILE}のcodeownersに、理由（空でない文字列）を書いてください`,
  }];
}

function checkFindings(bodies, optOut, facts) {
  const findings = [];
  for (const check of CHECKS) {
    if (check.requires === "serverless" && !facts.hasServerless) continue;
    const value = inputValue(bodies, check.name);
    const reason = optOut[check.name];
    if (hasReason(reason)) continue;
    // 既定で有効な検査は、明示的なfalseだけが未有効。既定で無効なものは、trueが無ければ未有効
    const disabled = check.defaultOn ? value === "false" : value !== "true";
    if (!disabled) continue;
    findings.push({
      ...check,
      reason: reason === undefined
        ? `${check.label}（${check.name}）が有効ではありません。有効にするか、${check.name}: falseと${OPT_OUT_FILE}への理由を書いてください`
        : `${OPT_OUT_FILE}の${check.name}に、理由（空でない文字列）を書いてください`,
    });
  }
  // email_scanはsecret-scan job内で動くため、secret_scanを切ると単独では動かない（issue #2649）
  const emailReason = optOut.enable_email_scan;
  if (!hasReason(emailReason)
    && inputValue(bodies, "enable_secret_scan") === "false"
    && inputValue(bodies, "enable_email_scan") !== "false"
    && !findings.some((f) => f.name === "enable_email_scan")) {
    findings.push({
      name: "enable_email_scan",
      label: "メールアドレス検知",
      reason: "メールアドレス検知（enable_email_scan）はsecret-scan job内で動くため、enable_secret_scan: falseのままでは実行されません。secret_scanを有効にするか、enable_email_scan: falseと理由を書いてください",
    });
  }
  return findings;
}

function selfRefFindings(bodies, optOut) {
  if (inputValue(bodies, "self_ref") !== undefined || hasReason(optOut.self_ref)) return [];
  return [{
    name: "self_ref",
    label: "self_ref",
    reason: `self_refが指定されていないため、スクリプトを使うセキュリティ検査（IaC・IAM・ヘッダー・DynamoDB・ESLint・AI設定・メール）が起動しません。uses:のタグと同じ値をself_refへ指定するか、${OPT_OUT_FILE}のself_refに理由を書いてください`,
  }];
}

// YYYY-MM-DDとして読める日付か。読めればその文字列を返す
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value;
}

function todayString(facts) {
  if (typeof facts.today === "string") return facts.today;
  const now = facts.today instanceof Date ? facts.today : new Date();
  return now.toISOString().slice(0, 10);
}

// warn放置を見る対象か。検査自体を理由つきで外している、明示的に切っている、
// 対象条件を満たさない場合は見ない。既定で無効な検査（cdn_fonts）は、有効にしたときだけ見る
function warnModeApplicable(bodies, optOut, facts, target) {
  if (target.requires === "serverless" && !facts.hasServerless) return false;
  if (hasReason(optOut[target.enable]) || inputValue(bodies, target.enable) === "false") return false;
  return target.enableDefaultOn !== false || inputValue(bodies, target.enable) === "true";
}

// 期限つきwarnの書き方と期限切れを判定する。問題が無ければnullを返す
function deadlineFinding(target, entry, today) {
  const base = { name: target.mode, label: `${target.label}のwarnモード` };
  if (entry === undefined) {
    return {
      ...base,
      reason: `${target.label}（${target.mode}）がwarnのままです。failへ切り替えるか、${OPT_OUT_FILE}の${target.mode}へ期限つきwarn（untilとreason）を書いてください`,
    };
  }
  const isObject = entry && typeof entry === "object";
  const until = isObject ? validDate(entry.until) : null;
  const since = isObject && entry.since !== undefined ? validDate(entry.since) : undefined;
  if (!until || since === null || (since && since > until) || !hasReason(entry?.reason)) {
    return {
      ...base,
      reason: `${OPT_OUT_FILE}の${target.mode}に、期限つきwarnのuntil（YYYY-MM-DD）とreason（空でない文字列）を書いてください。sinceを書く場合は、until以前の日付にしてください`,
    };
  }
  if (until >= today) return null;
  return {
    ...base,
    severity: "error",
    reason: `${target.label}（${target.mode}）の期限つきwarnが、${until}で期限切れです。failへ切り替えるか、理由を書いて期限を延長してください`,
  };
}

// warnモードの放置・期限切れを警告する（issue #2650）
function warnModeFindings(bodies, optOut, facts) {
  const findings = [];
  const today = todayString(facts);
  for (const target of WARN_MODES) {
    if (!warnModeApplicable(bodies, optOut, facts, target)) continue;
    const mode = inputValue(bodies, target.mode);
    if (mode === "fail") continue;
    if (mode !== undefined && mode !== "warn") {
      findings.push({
        name: target.mode,
        label: `${target.label}のwarnモード`,
        reason: `${target.mode}の値「${mode}」は、warnまたはfailで指定してください`,
      });
      continue;
    }
    const finding = deadlineFinding(target, optOut[target.mode], today);
    if (finding) findings.push(finding);
  }
  return findings;
}

// workflows: [{ file, text }]。optOut: { [検査名]: 理由 | { since, until, reason } }。
// facts: { hasServerless, hasCodeowners, today }。戻り値: [{ name, label, reason, severity? }]
function evaluate(workflows, optOut, facts = {}) {
  const bodies = workflows.map(({ text }) => stripComments(text));
  return [
    ...checkFindings(bodies, optOut, facts),
    ...selfRefFindings(bodies, optOut),
    ...warnModeFindings(bodies, optOut, facts),
    ...codeownersFindings(optOut, facts),
  ];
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
  const hasServerless = collectDeclarations(process.cwd()).length > 0;
  const hasCodeowners = [".github/CODEOWNERS", "CODEOWNERS", "docs/CODEOWNERS"].some((f) => fs.existsSync(f));
  const findings = evaluate(workflows, readOptOut(), { hasServerless, hasCodeowners });
  if (findings.length === 0) {
    console.log("セキュリティ検査は、有効か、理由つきで無効と明示されています。warnモードも、failか期限つきwarnになっています。");
    return;
  }
  for (const f of findings) {
    const level = f.severity === "error" ? "error" : "warning";
    console.log(`::${level}::セキュリティ検査が未有効・warn放置: ${f.reason}`);
  }
}

if (require.main === module) main();

module.exports = { evaluate, CHECKS, WARN_MODES, OPT_OUT_FILE };
