"use strict";

// reusable-ci.ymlの単体テストのjobが、1系統（package-test）にそろっていることを確かめる（dev-standards#2177）。
// 従来の入力（frontend_dir・backend_dir）は、unit-test-targets jobがpackagesの形に変換する。

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const ci = yaml.load(fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "reusable-ci.yml"), "utf8"));
const targetsJob = ci.jobs["unit-test-targets"];
const packageTest = ci.jobs["package-test"];
const step = (prefix) => packageTest.steps.filter((s) => s.name.startsWith(prefix));

// workflowに書かれたrunを、そのまま動かす
function runTargets(env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "unit-targets-"));
  const output = path.join(dir, "output");
  fs.writeFileSync(output, "");
  try {
    const { status } = spawnSync("bash", ["-e", "-c", targetsJob.steps[0].run], {
      env: { ...process.env, GITHUB_OUTPUT: output, PACKAGES: "", FRONTEND_DIR: "frontend", BACKEND_DIR: "backend", FRONTEND_CHANGED: "", BACKEND_CHANGED: "", ...env },
    });
    const text = fs.readFileSync(output, "utf8");
    return { status, text, packages: text ? JSON.parse(text.replace(/^packages=/, "")) : null };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const FRONTEND = { dir: "frontend", build: true, preset: "frontend" };
const BACKEND = { dir: "backend", preset: "backend" };

test("従来の2つのjobは無く、単体テストはpackage-testだけが動かす", () => {
  assert.equal(ci.jobs["frontend-test"], undefined);
  assert.equal(ci.jobs["backend-test"], undefined);
  const unitJobs = Object.entries(ci.jobs).filter(([, job]) => String(job.name).startsWith("単体"));
  assert.deepEqual(unitJobs.map(([id]) => id), ["package-test"]);
});

test("無くしたjobの結果を、どのjobも参照しない", () => {
  for (const [id, job] of Object.entries(ci.jobs)) {
    for (const need of [job.needs || []].flat()) assert.ok(ci.jobs[need], `${id}のneedsに、無いjob ${need} があります`);
    assert.doesNotMatch(JSON.stringify(job), /needs\.(frontend|backend)-test\b/, id);
  }
});

test("従来の入力は、frontend（ビルドあり）とbackendの2要素になる", () => {
  assert.deepEqual(runTargets().packages, [FRONTEND, BACKEND]);
  assert.deepEqual(
    runTargets({ FRONTEND_DIR: "app/web", BACKEND_DIR: 'a"b' }).packages.map((p) => p.dir),
    ["app/web", 'a"b'],
  );
});

test("変更が無いと分かった側だけを外す。変更検出が動かない・失敗したときは、外さない", () => {
  assert.deepEqual(runTargets({ FRONTEND_CHANGED: "true", BACKEND_CHANGED: "false" }).packages, [FRONTEND]);
  assert.deepEqual(runTargets({ FRONTEND_CHANGED: "false", BACKEND_CHANGED: "true" }).packages, [BACKEND]);
  assert.deepEqual(runTargets({ FRONTEND_CHANGED: "false", BACKEND_CHANGED: "false" }).packages, []);
  assert.deepEqual(runTargets({ FRONTEND_CHANGED: "", BACKEND_CHANGED: "" }).packages, [FRONTEND, BACKEND]);
});

test("packagesを指定したときは、中身を変えずに1行で渡す", () => {
  const packages = '[{"dir":".","node_version":"24"},\n {"dir":"infra","coverage_threshold":50}]\n';
  const result = runTargets({ PACKAGES: packages, FRONTEND_CHANGED: "false", BACKEND_CHANGED: "false" });
  assert.deepEqual(result.packages, JSON.parse(packages));
  assert.equal(result.text.trim().split("\n").length, 1);
  assert.equal(runTargets({ PACKAGES: "[ ]" }).text, "packages=[]\n");
});

test("packagesがJSONとして読めないときは、失敗にする", () => {
  assert.notEqual(runTargets({ PACKAGES: "[{" }).status, 0);
});

test("package-testは、変換した対象でmatrixを作り、0件のときは動かない（matrix 0件はfailureになるため、#143）", () => {
  assert.deepEqual(packageTest.needs, ["commitlint", "unit-test-targets"]);
  assert.equal(packageTest.strategy.matrix.package, "${{ fromJSON(needs.unit-test-targets.outputs.packages) }}");
  assert.match(packageTest.if, /needs\.unit-test-targets\.outputs\.packages != '\[\]'/);
  assert.match(packageTest.if, /needs\.unit-test-targets\.result == 'success'/);
});

test("変換のjobは、変更検出がスキップでも動き、skip_verification_on_pushのpushでは動かない", () => {
  assert.equal(targetsJob.needs, "detect-changes");
  assert.match(targetsJob.if, /!cancelled\(\)/);
  assert.match(targetsJob.if, /!\(inputs\.skip_verification_on_push && github\.event_name == 'push'\)/);
});

test("変換の失敗は、集約チェックに反映し、自動マージも止める", () => {
  for (const id of ["checks-gate", "merge", "dependency-risk-summary"]) {
    assert.ok(ci.jobs[id].needs.includes("unit-test-targets"), id);
    assert.ok(ci.jobs[id].needs.includes("package-test"), id);
  }
  assert.match(ci.jobs.merge.if, /\(needs\.unit-test-targets\.outputs\.packages == '\[\]' \|\| needs\.package-test\.result == 'success'\)/);
});

test("従来の設定では、テストの起動方法を変えない", () => {
  const command = packageTest.env.UNIT_TEST_COMMAND;
  assert.match(command, /preset == 'frontend' && 'npx vitest run --coverage --coverage\.reporter=text --coverage\.reporter=json-summary'/);
  assert.ok(
    command.includes(
      String.raw`preset == 'backend' && 'npx -c "node --no-flush-bytecode \"\$(command -v vitest)\" run --coverage --coverage.reporter=text --coverage.reporter=json-summary --no-isolate --no-file-parallelism"'`,
    ),
  );
  assert.match(command, /\|\| 'npm test --if-present'/);
  for (const s of [...step("テストを実行する"), ...step("カバレッジ閾値の再確認前")]) assert.equal(s.run, 'bash -c "$UNIT_TEST_COMMAND"');
  assert.equal(step("テストを実行する").length, 2);
});

test("lintのscriptが無いことを許すのは、packagesを指定したときだけ（従来の設定では失敗にする）", () => {
  const [lint] = step("Lintを実行する");
  assert.equal(lint.env.LINT_OPTIONS, "${{ !matrix.package.preset && '--if-present' || '' }}");
  assert.equal(lint.run, "npm run lint $LINT_OPTIONS");
});

test("カバレッジの再判定は、従来のbackendだけで行い、他は1回目の失敗で止める", () => {
  const [first, second] = step("カバレッジ閾値を確認する");
  assert.equal(first["continue-on-error"], "${{ matrix.package.preset == 'backend' }}");
  for (const s of [step("カバレッジ閾値の再確認前")[0], second]) {
    assert.equal(s.if, "matrix.package.preset == 'backend' && steps.coverage-check-1.outcome == 'failure'");
  }
  assert.equal(second["continue-on-error"], undefined);
  assert.deepEqual(second.with["unmeasured-mode"], "off");
  assert.match(first.with["unmeasured-mode"], /preset == 'backend' && 'off' \|\| inputs\.coverage_unmeasured_mode/);
});
