#!/usr/bin/env node
"use strict";

// モダナイズ観点（docs/ai/ai-driven-app-phase4-modernize.md「モダナイズ観点リストと達成条件」）の達成状況を、
// リポジトリのファイルから機械的に判定して表にする（issue #1463）。
// 観点ごとにissueを起票して手作業で突き合わせると、確認だけでセッションの大半を使い、見落としも出る。
// 達成済みの観点は索引issueの表へ根拠とともに記録し、未達の観点だけをissueにする運用を支える。
//
// 使い方: node dev-standards/scripts/modernization-audit.js [リポジトリのルート] [--format=markdown|text]
//          [--run=<CIのrun_id> --repo=owner/name]
// 判定のみで、参照側への変更はしない。標準モジュールだけで動く。
// --runなしでは、実行結果の確認が必要な観点を「要確認」とし、確認方法を根拠に書く。
// --run（issue #1503）を付けると、GitHub APIでCIのジョブのステップの結果を取得し、
// 「要確認」の観点を「達成」または「未達」へ変える。
//   認証: 環境変数GITHUB_TOKENで受ける。未指定なら、--runは使えない（エラーで終わる）。
//   レート制限: 呼び出しは、ジョブ一覧の取得（1ページ100件、最大3ページ）だけである。
//   トークンはログへ出さない。

const fs = require("fs");
const path = require("path");
const { stripComment } = require("./check-dev-standards-refs.js");

const STATUS = { ACHIEVED: "達成", MISSING: "未達", NA: "対象外", CHECK: "要確認" };

function readIfExists(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

/** YAMLのコメントを除いた本文。コメント内の記述で誤判定しない */
function readYaml(file) {
  const content = readIfExists(file);
  return content === null ? null : content.split("\n").map(stripComment).join("\n");
}

function listFilesRecursive(dir, { exts, skip = new Set(["node_modules", ".git", "dist", "coverage"]) }) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return skip.has(entry.name) ? [] : listFilesRecursive(full, { exts, skip });
    return exts.some((ext) => entry.name.endsWith(ext)) ? [full] : [];
  });
}

const SOURCE_EXTS = [".js", ".jsx", ".ts", ".tsx"];

const result = (perspective, status, evidence) => ({ perspective, status, evidence });

/** `with:`のキーがtrueか（`enable_x: true`） */
const isEnabled = (yaml, key) => new RegExp(`^\\s*${key}:\\s*["']?true["']?\\s*$`, "m").test(yaml || "");

/** 直下にある、YAML・JSONのファイルの相対パス。ディレクトリが無ければ、空 */
function listTemplates(root, dir) {
  try {
    return fs
      .readdirSync(path.join(root, dir), { withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.(?:ya?ml|json)$/.test(entry.name))
      .map((entry) => (dir === "." ? entry.name : `${dir}/${entry.name}`));
  } catch {
    return [];
  }
}

/**
 * backend/ 以外の構成のバックエンドを、手がかりから探す（#1934）。
 * Lambda の定義（CloudFormation・SAM）か、serverless.yml があれば、その相対パスを返す。無ければ null。
 * 判定できないときに「対象外」と言い切らず、人が確認する観点（要確認）にするための手がかり
 */
function findOtherBackendHint(root) {
  const lambdaPattern = /AWS::(?:Lambda::Function|Serverless::Function)/;
  for (const name of ["serverless.yml", "serverless.yaml"]) {
    if (fs.existsSync(path.join(root, name))) return name;
  }
  for (const dir of ["infra", "cdk", "cloudformation", "iac", "deploy", "."]) {
    const hit = listTemplates(root, dir).find((rel) => lambdaPattern.test(readIfExists(path.join(root, rel)) || ""));
    if (hit) return hit;
  }
  return null;
}

/** renovate.json の extends に、共有プリセット（固定版 #vX.Y.Z 付き・プリセット名付きを含む）があるか */
function extendsSharedPreset(renovate) {
  const list = Array.isArray(renovate.extends) ? renovate.extends : [renovate.extends];
  return list.some((e) => typeof e === "string" && /^github>bamiyanapp\/dev-standards(?:[#:].*)?$/.test(e));
}

function auditCd(cd) {
  return cd !== null && /reusable-cd\.yml/.test(cd)
    ? result("CD有効化", STATUS.ACHIEVED, ".github/workflows/cd.yml が reusable-cd.yml を呼び出している")
    : result("CD有効化", STATUS.MISSING, ".github/workflows/cd.yml が無い、または reusable-cd.yml を呼び出していない");
}

/** フロントエンド単体テスト（実行結果の確認が要る） */
function auditFrontendTest(ci) {
  const perspective = "フロントエンド単体テスト";
  if (!/coverage_threshold["']?\s*[:=]\s*["']?[1-9]/.test(ci)) return result(perspective, STATUS.MISSING, "ci.yml に 0 より大きい coverage_threshold が無い");
  if (!/^[ \t]*self_ref:\s*\S/m.test(ci)) {
    return result(perspective, STATUS.MISSING, "coverage_threshold はあるが、self_ref が未指定のため、閾値の判定はスキップされる（dev-standards#1460）");
  }
  return result(perspective, STATUS.CHECK, "ci.yml に coverage_threshold と self_ref がある。CIの「カバレッジ閾値を確認する」ステップが skipped でないかを、実行ログで確認する");
}

function auditCoverageScope(viteConfig) {
  const perspective = "カバレッジの計測対象";
  if (viteConfig === undefined) return result(perspective, STATUS.CHECK, "vite.config / vitest.config が見つからない");
  return /coverage\s*:\s*\{[^}]*include\s*:/s.test(viteConfig)
    ? result(perspective, STATUS.ACHIEVED, "vite.config の test.coverage に include がある")
    : result(perspective, STATUS.MISSING, "vite.config の test.coverage.include が無い（テストの無いファイルが集計から消える）");
}

/** バックエンドの有無で決まる観点。whenBackend・whenOther: 確認してほしいことの文 */
function auditBackend(perspective, { hasBackend, otherBackendHint }, { whenBackend, whenOther }) {
  if (hasBackend) return result(perspective, STATUS.CHECK, `backend/ がある。${whenBackend}`);
  if (otherBackendHint) {
    return result(perspective, STATUS.CHECK, `backend/ は無いが、${otherBackendHint} に Lambda の定義がある（backend/ 以外の構成）。${whenOther}`);
  }
  return result(perspective, STATUS.NA, "backend/ も、Lambda の定義も無い");
}

function auditArchitecture(ci, hasBackend) {
  const perspective = "アーキテクチャ境界チェック";
  if (!hasBackend) return result(perspective, STATUS.NA, "backend/ が無く、複数パッケージ構成ではない");
  return isEnabled(ci, "enable_architecture_check")
    ? result(perspective, STATUS.ACHIEVED, "ci.yml で enable_architecture_check が true")
    : result(perspective, STATUS.MISSING, "ci.yml で enable_architecture_check が有効でない");
}

/** 単純なフラグの観点 */
function auditFlags(ci) {
  const flags = [
    ["E2Eテスト", "enable_e2e_test"],
    ["コード重複検知", "enable_duplication_check"],
    ["ドキュメント運用", "enable_text_lint"],
    ["依存更新の運用・SBOM", "enable_dependency_risk_summary"],
  ];
  return flags.map(([perspective, key]) =>
    isEnabled(ci, key)
      ? result(perspective, STATUS.ACHIEVED, `ci.yml で ${key} が true`)
      : result(perspective, STATUS.MISSING, `ci.yml で ${key} が有効でない`)
  );
}

function auditLint(eslintConfigs, eslintText) {
  if (eslintConfigs.length === 0) return result("lintルール整備", STATUS.MISSING, "eslint.config.* が見つからない");
  const missing = ["complexity", "sonarjs"].filter((rule) => !eslintText.includes(rule));
  return missing.length === 0
    ? result("lintルール整備", STATUS.ACHIEVED, `${eslintConfigs[0].rel} に complexity・sonarjs がある（エラー0件かはCIで確認）`)
    : result("lintルール整備", STATUS.MISSING, `${eslintConfigs[0].rel} に ${missing.join("・")} が無い`);
}

function auditA11y(sources, eslintText) {
  if (!sources.some((file) => /\.(jsx|tsx)$/.test(file))) return result("アクセシビリティ", STATUS.NA, "JSX/TSX のファイルが無い");
  return eslintText.includes("jsx-a11y")
    ? result("アクセシビリティ", STATUS.ACHIEVED, "eslint設定に jsx-a11y がある（エラー0件かはCIで確認）")
    : result("アクセシビリティ", STATUS.MISSING, "eslint設定に jsx-a11y が無い");
}

function auditCodeql(codeql) {
  const perspective = "セキュリティスキャン（CodeQL）";
  if (codeql === null || !/reusable-codeql\.yml/.test(codeql)) {
    return result(perspective, STATUS.MISSING, ".github/workflows/codeql.yml が無い、または reusable-codeql.yml を呼び出していない");
  }
  return /security-events:\s*write/.test(codeql)
    ? result(perspective, STATUS.ACHIEVED, "codeql.yml が reusable-codeql.yml を呼び、security-events: write がある")
    : result(perspective, STATUS.MISSING, "codeql.yml の permissions に security-events: write が無い（startup_failureになる）");
}

function parseJsonOrNull(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function auditRenovate(renovateText) {
  const perspective = "依存更新の自動化（Renovate）";
  if (renovateText === null) return result(perspective, STATUS.MISSING, "renovate.json が無い");
  const renovate = parseJsonOrNull(renovateText);
  if (renovate === null) return result(perspective, STATUS.MISSING, "renovate.json がJSONとして読めない");
  // 共有プリセット（default.json）に、git-submodules・customManagers・packageRules が入っている。直下に無くても、達成と判定する
  if (extendsSharedPreset(renovate)) return result(perspective, STATUS.ACHIEVED, "共有プリセット（github>bamiyanapp/dev-standards）を継承している");
  const isEmpty = (list) => !Array.isArray(list) || list.length === 0;
  const lacking = [];
  if (renovate["git-submodules"]?.enabled !== true) lacking.push("git-submodules の有効化");
  if (isEmpty(renovate.customManagers)) lacking.push("customManagers（self_ref の追従）");
  if (isEmpty(renovate.packageRules)) lacking.push("packageRules");
  return lacking.length === 0
    ? result(perspective, STATUS.ACHIEVED, "renovate.json に git-submodules・customManagers・packageRules がある")
    : result(perspective, STATUS.MISSING, `renovate.json に ${lacking.join("・")} が無い`);
}

function auditUiConvention(sources) {
  const usesVersion = sources.some((file) => (readIfExists(file) || "").includes("__APP_VERSION__") || /AppVersionInfo/.test(path.basename(file)));
  return usesVersion
    ? result("UI規約", STATUS.ACHIEVED, "バージョン表示（__APP_VERSION__ または AppVersionInfo）がある")
    : result("UI規約", STATUS.MISSING, "バージョン表示（__APP_VERSION__・AppVersionInfo）が見つからない");
}

function auditOffline(indexHtml) {
  if (indexHtml === null) return result("オフライン動作", STATUS.CHECK, "index.html が見つからない");
  const cdnRefs = [...indexHtml.matchAll(/<(?:link|script)[^>]*(?:href|src)="(https:\/\/(?:cdn|unpkg)[^"]*)"/g)].map((m) => m[1]);
  return cdnRefs.length > 0
    ? result("オフライン動作", STATUS.MISSING, `index.html が CDN から読み込んでいる: ${cdnRefs.join(", ")}`)
    : result("オフライン動作", STATUS.ACHIEVED, "index.html が CDN を参照していない（オフラインの実動作は別途確認）");
}

function auditProductDocs(root) {
  const dir = path.join(root, "docs");
  const docs = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith(".md")) : [];
  const lacking = [];
  if (!docs.some((name) => /specification|spec/i.test(name) && !/cicd|pipeline/i.test(name))) lacking.push("仕様");
  if (!docs.some((name) => /architecture/i.test(name))) lacking.push("構成（architecture）");
  return lacking.length === 0
    ? result("プロダクトのドキュメント", STATUS.ACHIEVED, "docs/ に仕様と構成（architecture）の文書がある")
    : result("プロダクトのドキュメント", STATUS.MISSING, `docs/ に ${lacking.join("・")} の文書が見つからない`);
}

/** Claudeの自動着手（ラベルを付けたIssueへ、Claudeが着手してPRまで作る。利用量を使うため、採用する場合） */
function auditClaudePickup(pickup, repick) {
  if (pickup === null || !/reusable-claude-pickup\.yml/.test(pickup)) {
    return result("Claudeの自動着手", STATUS.MISSING, ".github/workflows/claude-pickup.yml が無い、または reusable-claude-pickup.yml を呼び出していない");
  }
  if (repick === null || !/reusable-claude-repick\.yml/.test(repick)) {
    return result("Claudeの自動着手", STATUS.CHECK, "claude-pickup.yml はある。claude-repick.yml が無いため、上限で待機した分は、自動では再開されない");
  }
  return result("Claudeの自動着手", STATUS.ACHIEVED, "claude-pickup.yml と claude-repick.yml が、共通のworkflowを呼び出している");
}

/** 他のアプリもどうぞ（ハブページへのリンク #1977） */
function auditOtherApps(root, frontendDir) {
  const perspective = "他のアプリもどうぞ（ハブページへのリンク）";
  const usesOtherApps = [path.join(root, frontendDir, "src"), path.join(root, "src")].some((dir) =>
    listFilesRecursive(dir, { exts: SOURCE_EXTS }).some((file) => /\bOtherApps\b/.test(readIfExists(file) || ""))
  );
  if (usesOtherApps) return result(perspective, STATUS.ACHIEVED, "frontend/src（または src）が OtherApps を使っている");
  return /bamiyanapp\.github\.io\/dev-standards/.test(readIfExists(path.join(root, "README.md")) || "")
    ? result(perspective, STATUS.ACHIEVED, "README にハブページのURLがある")
    : result(perspective, STATUS.MISSING, "OtherApps の利用も、README のハブページURLも見つからない");
}

function audit(root) {
  const read = (rel) => readIfExists(path.join(root, rel));
  const workflow = (name) => readYaml(path.join(root, ".github/workflows", name));
  const exists = (rel) => fs.existsSync(path.join(root, rel));
  const ci = workflow("ci.yml") || "";
  const hasBackend = exists("backend");
  const backend = { hasBackend, otherBackendHint: hasBackend ? null : findOtherBackendHint(root) };
  const frontendDir = exists("frontend") ? "frontend" : ".";
  const eslintConfigs = ["eslint.config.js", "eslint.config.mjs", "eslint.config.cjs", "eslint.config.ts"]
    .flatMap((name) => [path.join(frontendDir, name), name])
    .map((rel) => ({ rel, content: read(rel) }))
    .filter((c) => c.content !== null);
  const eslintText = eslintConfigs.map((c) => c.content).join("\n");
  const sources = listFilesRecursive(path.join(root, frontendDir, "src"), { exts: SOURCE_EXTS });
  const viteConfig = ["vite.config.ts", "vite.config.js", "vitest.config.ts", "vitest.config.js"]
    .map((name) => read(path.join(frontendDir, name)))
    .find((c) => c !== null);
  // 機械的に判定できない観点
  const manual = ["個人情報の扱い", "GitHub Actions内の秘密情報の露出防止", "ブルーグリーン（canary）デプロイ"];

  return [
    auditCd(workflow("cd.yml")),
    auditFrontendTest(ci),
    auditCoverageScope(viteConfig),
    auditBackend("バックエンドAPIを持つ場合のテスト", backend, { whenBackend: "CIのバックエンドのカバレッジ閾値の設定と実行を確認する", whenOther: "バックエンドのテストと、CIのカバレッジ閾値を確認する" }),
    auditArchitecture(ci, hasBackend),
    ...auditFlags(ci),
    auditLint(eslintConfigs, eslintText),
    auditA11y(sources, eslintText),
    auditCodeql(workflow("codeql.yml")),
    auditRenovate(read("renovate.json")),
    auditUiConvention(sources),
    auditOffline(read(path.join(frontendDir, "index.html"))),
    auditProductDocs(root),
    auditClaudePickup(workflow("claude-pickup.yml"), workflow("claude-repick.yml")),
    auditOtherApps(root, frontendDir),
    ...manual.map((perspective) => result(perspective, STATUS.CHECK, "ファイルだけでは判定できない。設計・運用を人が確認する")),
    auditBackend("運用監視", backend, { whenBackend: "CloudWatch Alarm等の通知の仕組みを確認する", whenOther: "CloudWatch Alarm等の通知の仕組みを確認する" }),
  ];
}

// --run（issue #1503）: CIのジョブのステップの結果で、「要確認」の観点を判定する。
// jobsは、GitHub APIのジョブ一覧（{ name, steps: [{ name, conclusion }] }の配列）
const RUN_CHECKS = [
  // 単一構成は「単体 フロントエンド」、packages指定の複数パッケージ構成は「単体 (frontend)」のように、ジョブ名が変わる
  { perspective: "フロントエンド単体テスト", jobNames: ["単体 フロントエンド", "単体 (frontend"], stepPrefix: "カバレッジ閾値を確認する" },
  { perspective: "バックエンドAPIを持つ場合のテスト", jobNames: ["単体 バックエンド", "単体 (backend"], stepPrefix: "カバレッジ閾値を確認する" },
];

function judgeStep(step, jobName) {
  const seen = `${jobName}「${step.name}」: ${step.conclusion}`;
  if (step.conclusion === "success") return { status: STATUS.ACHIEVED, evidence: `CIの実行結果で、閾値の判定が実行され成功した（${seen}）` };
  if (step.conclusion === "skipped") return { status: STATUS.MISSING, evidence: `CIの実行結果で、閾値の判定がスキップされた（${seen}）` };
  if (step.conclusion === "failure") return { status: STATUS.MISSING, evidence: `CIの実行結果で、閾値の判定が失敗した（${seen}）` };
  return null;
}

function applyRunResults(results, jobs) {
  return results.map((r) => {
    const check = RUN_CHECKS.find((c) => c.perspective === r.perspective);
    if (!check || r.status !== STATUS.CHECK) return r;
    const job = jobs.find((j) => check.jobNames.some((n) => String(j.name).includes(n)));
    const step = job && (job.steps || []).find((st) => String(st.name).startsWith(check.stepPrefix));
    if (!step) return { ...r, evidence: `${r.evidence}（指定したrunに、${check.jobNames.join("または")}の「${check.stepPrefix}」ステップが見つからない）` };
    const judged = judgeStep(step, job.name);
    return judged ? result(r.perspective, judged.status, judged.evidence) : r;
  });
}

const MAX_JOB_PAGES = 3;

async function fetchRunJobs({ repo, runId, token, fetchImpl = fetch }) {
  const jobs = [];
  for (let page = 1; page <= MAX_JOB_PAGES; page += 1) {
    const url = `https://api.github.com/repos/${repo}/actions/runs/${runId}/jobs?per_page=100&page=${page}`;
    const res = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (!res.ok) {
      const hint = res.status === 403 || res.status === 429 ? "（レート制限、または権限不足の可能性がある）" : "";
      throw new Error(`GitHub APIの呼び出しに失敗した: HTTP ${res.status}${hint}`);
    }
    const body = await res.json();
    jobs.push(...(body.jobs || []));
    if ((body.jobs || []).length < 100) break;
  }
  return jobs;
}

const ESCAPE_PIPE = (text) => String(text).replace(/\|/g, "\\|");

function formatMarkdown(results) {
  const rows = results.map((r) => `| ${r.perspective} | ${r.status} | ${ESCAPE_PIPE(r.evidence)} |`).join("\n");
  const count = (status) => results.filter((r) => r.status === status).length;
  const summary = Object.values(STATUS).map((s) => `${s} ${count(s)}件`).join("・");
  return `| 観点 | 判定 | 根拠 |\n|---|---|---|\n${rows}\n\n${summary}\n`;
}

function formatText(results) {
  return results.map((r) => `[${r.status}] ${r.perspective}: ${r.evidence}`).join("\n") + "\n";
}

async function main() {
  const args = process.argv.slice(2);
  const format = (args.find((a) => a.startsWith("--format=")) || "--format=text").split("=")[1];
  const root = path.resolve(args.find((a) => !a.startsWith("--")) || process.cwd());
  let results = audit(root);
  const runArg = args.find((a) => a.startsWith("--run="));
  if (runArg) {
    const repoArg = args.find((a) => a.startsWith("--repo="));
    const token = process.env.GITHUB_TOKEN;
    if (!repoArg || !token) {
      process.stderr.write("--runには、--repo=owner/name と、環境変数GITHUB_TOKENが要る\n");
      process.exit(1);
    }
    const jobs = await fetchRunJobs({ repo: repoArg.split("=")[1], runId: runArg.split("=")[1], token });
    results = applyRunResults(results, jobs);
  }
  process.stdout.write(format === "markdown" ? formatMarkdown(results) : formatText(results));
}

module.exports = { audit, formatMarkdown, formatText, STATUS, applyRunResults, fetchRunJobs };

if (require.main === module) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  });
}
