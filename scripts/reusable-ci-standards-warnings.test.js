"use strict";

// reusable-ci.ymlの、未有効警告の既定有効化（dev-standards#2648）と、
// セキュリティ検査の既定有効化（#2649）を固定する。

const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const ci = yaml.load(fs.readFileSync(path.join(root, ".github", "workflows", "reusable-ci.yml"), "utf8"));
const inputs = ci.on.workflow_call.inputs;
const warnings = ci.jobs["standards-warnings"];
const standardsCheck = ci.jobs["standards-check"];

test("警告ジョブは既定で有効、自動修復（standards-check）はopt-inのまま（#2648）", () => {
  assert.equal(inputs.enable_standards_warnings.default, true);
  assert.equal(inputs.enable_standards_check.default, false);
  assert.equal(inputs.standards_warnings_opt_out_reason.default, "");
});

test("セキュリティ検査9件は既定で有効、npm_ignore_scriptsとcdn_fontsは警告対象のまま（#2649）", () => {
  for (const name of [
    "enable_secret_scan", "enable_email_scan", "enable_workflow_security_check",
    "enable_eslint_rules_check", "enable_agent_config_check", "enable_security_headers_check",
    "enable_iac_check", "enable_iam_actions_check", "enable_dynamodb_protection_check",
  ]) {
    assert.equal(inputs[name].default, true, name);
  }
  assert.equal(inputs.npm_ignore_scripts.default, false);
  assert.equal(inputs.enable_cdn_fonts_check.default, false);
});

test("警告ジョブは読み取り専用で、enable_standards_checkに依存しない（#2648）", () => {
  assert.deepEqual(warnings.permissions, { contents: "read" });
  assert.doesNotMatch(warnings.if, /enable_standards_check/);
  assert.match(warnings.if, /run_shared_checks/);
  // 自動修復側は、pushのため書き込み権限を持つ
  assert.deepEqual(standardsCheck.permissions, { contents: "write" });
});

test("警告ステップはstandards-warnings側にあり、standards-check側では二重に出さない", () => {
  const warningRuns = warnings.steps.map((s) => s.run || "").join("\n");
  for (const script of ["check-security-checks.js", "check-caller-workflows.js", "check-periodic-scans.js",
    "check-renovate-preset.js", "check-tmp-workflows.js", "lambda-runtime-eol.js", "check-cdn-libs.js"]) {
    assert.match(warningRuns, new RegExp(script.replace(".", "\\.")), script);
  }
  const checkRuns = standardsCheck.steps.map((s) => s.run || "").join("\n");
  assert.doesNotMatch(checkRuns, /check-security-checks\.js|check-periodic-scans\.js/);
});

test("opt-outは理由がある場合だけスキップする（#2648）", () => {
  const step = warnings.steps.find((s) => s.id === "opt-out");
  assert.match(step.run, /OPT_OUT_REASON/);
  assert.match(step.run, /理由が無いため、警告を続けます/);
});

// resolveステップのrunを、参照側を模した一時ディレクトリでそのまま動かす
function runResolve(setup) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "standards-warnings-"));
  setup(dir);
  const output = path.join(dir, "github-output.txt");
  const summary = path.join(dir, "github-summary.txt");
  const step = warnings.steps.find((s) => s.id === "resolve");
  const stdout = execFileSync("bash", ["-c", step.run], {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary },
  });
  return { stdout, output: fs.readFileSync(output, "utf8") };
}

test("submoduleが無く参照中の版も特定できなければ、警告してスキップする（#2648）", () => {
  const { stdout, output } = runResolve(() => {});
  assert.match(stdout, /::warning::dev-standards submoduleが無く、参照中の版も特定できないため、未有効警告をスキップします/);
  assert.match(output, /^scripts=$/m);
});

test("submoduleがあれば、そのスクリプトを使う", () => {
  const { output } = runResolve((dir) => {
    fs.mkdirSync(path.join(dir, "dev-standards", "scripts"), { recursive: true });
    fs.writeFileSync(path.join(dir, "dev-standards", "scripts", "check-security-checks.js"), "");
  });
  assert.match(output, /^scripts=dev-standards\/scripts$/m);
});

test("対象が無い場合のスキップが、IaC・ESLintジョブにある（#2649）", () => {
  const iacRun = ci.jobs["iac-check"].steps.map((s) => s.run || "").join("\n");
  assert.match(iacRun, /IaCの検査対象が無いため、スキップします/);
  const eslintSteps = ci.jobs["eslint-rules-check"].steps;
  const target = eslintSteps.find((s) => s.id === "eslint-target");
  // ロックファイルは、$FRONTEND_DIRかルートのどちらかにあれば対象とする（#2666）。どちらも無いときだけ警告する
  assert.match(target.run, /ルートのpackage-lock\.jsonも無いため、ESLintルールの検査をスキップします/);
  for (const step of eslintSteps.filter((s) => s.name?.includes("インストール") || s.name?.includes("必須ルール"))) {
    assert.equal(step.if, "steps.eslint-target.outputs.exists == 'true'", step.name);
  }
});
