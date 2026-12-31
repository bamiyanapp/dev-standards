"use strict";

// #2652・#2653・#2655: 依存リスク・品質系チェックの既定有効化と、対象・前提が無い場合の警告スキップ、
// workspacesの自動判定を、reusable-ci.ymlの入力既定値とjob/stepの条件で固定する。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const yaml = require("js-yaml");

const root = path.join(__dirname, "..");
const ci = yaml.load(fs.readFileSync(path.join(root, ".github", "workflows", "reusable-ci.yml"), "utf8"));
const inputs = ci.on.workflow_call.inputs;

test("依存リスクsummaryとgatingは既定true、auto_closeは既定false（#2652）", () => {
  assert.equal(inputs.enable_dependency_risk_summary.default, true);
  assert.equal(inputs.enable_dependency_risk_gating.default, true);
  assert.equal(inputs.enable_dependency_risk_auto_close.default, false);
  // gating/auto_closeだけが有効でも、risk_level生成のためjob自体は動く（summaryの補完）
  assert.match(ci.jobs["dependency-risk-summary"].if, /enable_dependency_risk_summary \|\| inputs\.enable_dependency_risk_gating \|\| inputs\.enable_dependency_risk_auto_close/);
  const gate = ci.jobs["dependency-risk-summary"].steps.find((s) => s.id === "gate");
  assert.match(gate.with.script, /Risk Summaryを補完して実行します/);
  assert.match(gate.with.script, /片方|gatingがfalseのため/);
  // self_ref未指定でも参照中の版を自動特定する（#2651）。特定できない場合だけ明示的に失敗させる
  assert.equal(gate.env.INPUTS_SELF_REF, "${{ inputs.self_ref != '' && inputs.self_ref || job.workflow_sha }}");
  assert.match(gate.with.script, /job\.workflow_sha/);
  assert.match(gate.with.script, /依存更新Risk Summaryをスキップします/);
});

test("品質系チェックは既定trueで、パス未指定時の既定対象を持つ（#2655）", () => {
  for (const name of [
    "enable_dead_link_check",
    "enable_doc_reachability_check",
    "enable_doc_duplication_check",
    "enable_workflow_duplication_check",
    "enable_architecture_check",
    "enable_bundle_size_check",
    "enable_lighthouse_ci",
  ]) {
    assert.equal(inputs[name].default, true, name);
  }
  assert.equal(inputs.enable_lighthouse_ci_gating.default, false);
  assert.equal(inputs.dead_link_check_paths.default, "README.md\ndocs/**/*.md");
  assert.equal(inputs.doc_reachability_paths.default, "docs/**/*.md");
  assert.equal(inputs.doc_reachability_entry_points.default, "README.md");
  assert.equal(inputs.doc_duplication_paths.default, "docs\nREADME.md\nCLAUDE.md");
});

test("対象・前提が無い品質系チェックは、警告してスキップする（#2655）", () => {
  const runOf = (job) => ci.jobs[job].steps.map((s) => s.run || "").join("\n");
  assert.match(runOf("dead-link-check"), /::warning::dead_link_check_pathsに一致するMarkdownが無いため/);
  assert.match(runOf("doc-duplication-check"), /::warning::doc_duplication_pathsに一致する対象が無いため/);
  assert.match(runOf("workflow-duplication-check"), /::warning::workflow・actionの対象が無いため/);
  assert.match(runOf("architecture-check"), /::warning::dependency-cruiser\.config\.cjsが無いため/);
  assert.match(runOf("architecture-check"), /::warning::対象ディレクトリにJS\/TSファイルが無いため/);
  assert.match(runOf("doc-reachability-check"), /入口ドキュメント（.*）が無いため、ドキュメント到達性チェックをスキップします/);
  assert.match(runOf("doc-reachability-check"), /doc_reachability_pathsに一致する対象が無いため/);
  // bundle-size / lighthouseは前提検出stepで判定し、後続stepは検出結果で止める
  for (const job of ["bundle-size-check", "lighthouse-ci"]) {
    const steps = ci.jobs[job].steps;
    const detect = steps.find((s) => s.id === "detect");
    assert.ok(detect, job);
    assert.match(detect.run, /前提が揃っていないためスキップします/);
    for (const step of steps.slice(steps.indexOf(detect) + 1)) {
      assert.match(step.if || "", /steps\.detect\.outputs\.should_run == 'true'/, `${job}: ${step.name}`);
    }
  }
  // Lighthouseのスクリプト取得は、参照中の版を自動特定する（#2651）
  const lighthouse = runOf("lighthouse-ci");
  assert.match(JSON.stringify(ci.jobs["lighthouse-ci"]), /job\.workflow_sha/);
  assert.doesNotMatch(lighthouse, /::error::self_ref/);
});

// 前提検出stepのpythonを実際に動かし、対象の有無とworkspaces自動判定を確かめる
function runDetect(job, files, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "detect-"));
  try {
    for (const [name, content] of Object.entries(files)) {
      fs.mkdirSync(path.join(dir, path.dirname(name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), content);
    }
    const output = path.join(dir, "output.txt");
    fs.writeFileSync(output, "");
    const detect = ci.jobs[job].steps.find((s) => s.id === "detect");
    const stdout = execFileSync("bash", ["-c", detect.run], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, INPUTS_FRONTEND_DIR: "frontend", INPUTS_WORKSPACES: "false", GITHUB_OUTPUT: output, ...env },
    });
    return { stdout, outputs: Object.fromEntries(fs.readFileSync(output, "utf8").trim().split("\n").filter(Boolean).map((l) => l.split("="))) };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("bundle-sizeの前提検出: 設定と依存が揃ったときだけ実行する（#2655）", () => {
  const missing = runDetect("bundle-size-check", { "package.json": "{}" });
  assert.equal(missing.outputs.should_run, "false");
  assert.match(missing.stdout, /::warning::/);

  const ready = runDetect("bundle-size-check", {
    "package.json": JSON.stringify({ workspaces: ["frontend"] }),
    "package-lock.json": "{}",
    "frontend/package.json": JSON.stringify({ devDependencies: { "size-limit": "^11.0.0" }, "size-limit": [{ path: "dist/index.js" }] }),
  });
  assert.equal(ready.outputs.should_run, "true");
  // workspaces入力がfalseでも、ルートのpackage.jsonから自動判定する
  assert.equal(ready.outputs.effective_workspaces, "true");
  assert.equal(ready.outputs.lockfile, "package-lock.json");
});

test("lighthouseの前提検出: lighthousercと@lhci/cliが揃ったときだけ実行する（#2655）", () => {
  const missing = runDetect("lighthouse-ci", { "frontend/package.json": "{}" });
  assert.equal(missing.outputs.should_run, "false");
  assert.match(missing.stdout, /::warning::/);

  const ready = runDetect("lighthouse-ci", {
    "frontend/package.json": JSON.stringify({ devDependencies: { "@lhci/cli": "^0.14.0" } }),
    "frontend/lighthouserc.json": "{}",
    "frontend/package-lock.json": "{}",
  });
  assert.equal(ready.outputs.should_run, "true");
  assert.equal(ready.outputs.effective_workspaces, "false");
  assert.equal(ready.outputs.lockfile, "frontend/package-lock.json");
});

test("workspacesはpackage.jsonで自動判定するstepを持つ（#2655）", () => {
  for (const job of ["package-test", "frontend-e2e-test", "integration-test"]) {
    const step = ci.jobs[job].steps.find((s) => s.id === "workspaces");
    assert.ok(step, job);
    assert.match(step.run, /workspaces/);
    const text = JSON.stringify(ci.jobs[job].steps);
    assert.match(text, /steps\.workspaces\.outputs\.effective == 'true'/, job);
    assert.doesNotMatch(text, /inputs\.workspaces &&/, job);
  }
});

// #2666: ESLint必須ルール検査の「対象があるか」の確認は、npm workspacesの参照側（ロックファイルがルート）でも、対象とみなす。
function runEslintTargetCheck(files) {
  const step = ci.jobs["eslint-rules-check"].steps.find((s) => s.id === "eslint-target");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eslint-target-"));
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), "{}");
  }
  const out = path.join(dir, "github-output.txt");
  fs.writeFileSync(out, "");
  const stdout = execFileSync("bash", ["-c", step.run], {
    cwd: dir,
    env: { ...process.env, FRONTEND_DIR: "frontend", GITHUB_OUTPUT: out },
    encoding: "utf8",
  });
  return { exists: fs.readFileSync(out, "utf8").trim(), stdout };
}

test("ESLint検査の対象確認: ルートだけにロックファイルがあるワークスペース構成でも、実行する（#2666）", () => {
  assert.equal(runEslintTargetCheck(["package-lock.json"]).exists, "exists=true");
});

test("ESLint検査の対象確認: frontendにロックファイルがあれば、従来どおり実行する", () => {
  assert.equal(runEslintTargetCheck(["frontend/package-lock.json"]).exists, "exists=true");
});

test("ESLint検査の対象確認: どちらも無ければ、警告してスキップする", () => {
  const result = runEslintTargetCheck([]);
  assert.equal(result.exists, "exists=false");
  assert.match(result.stdout, /::warning::.*スキップします/);
});

