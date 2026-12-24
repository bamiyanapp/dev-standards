"use strict";

// reusable-ci.ymlの`workflow-syntax-check` job（dev-standards#1930）の検査を、取り出して動かす。
// 文法の誤り（run:のコロン）があるworkflowを、成功にしないことを確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const yaml = require("js-yaml");

const ci = yaml.load(fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "reusable-ci.yml"), "utf8"));
const job = ci.jobs["workflow-syntax-check"];
const step = job.steps.find((s) => s.name && s.name.includes("YAMLとして読めるか"));
const modules = path.join(__dirname, "..", "node_modules");

// 作業ディレクトリを作り、ファイルを置いて、job内の検査を動かす
function run(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wf-syntax-"));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
  }
  const script = path.join(dir, "step.sh");
  fs.writeFileSync(script, step.run);
  const summary = path.join(dir, "summary.md");
  const result = spawnSync("bash", [script], {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, NODE_PATH: modules, GITHUB_STEP_SUMMARY: summary },
  });
  return { status: result.status, out: result.stdout + result.stderr };
}

const GOOD = "name: ok\non: pull_request\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ok\n";
// run:の値に「: 」が入ると、YAMLの文法の誤りになる（toio-Racing-Lab#46）
const BAD = "name: bad\non: pull_request\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo \"テンプレート: OK\"\n";

test("jobは、既定で有効で、集約jobのneedsに入っている", () => {
  assert.equal(ci.on.workflow_call.inputs.enable_workflow_syntax_check.default, true);
  assert.ok(ci.jobs["checks-gate"].needs.includes("workflow-syntax-check"));
});

test("読めるworkflowだけなら、成功する", () => {
  const { status, out } = run({ ".github/workflows/ok.yml": GOOD });
  assert.equal(status, 0, out);
  assert.match(out, /読めないファイル: 0件/);
});

test("読めないworkflowがあれば、失敗にして、ファイルと行を示す", () => {
  const { status, out } = run({ ".github/workflows/ok.yml": GOOD, ".github/workflows/bad.yml": BAD });
  assert.equal(status, 1);
  assert.match(out, /::error file=\.github\/workflows\/bad\.yml,line=\d+,col=\d+::YAMLとして読めません/);
  assert.doesNotMatch(out, /file=\.github\/workflows\/ok\.yml/);
  assert.match(out, /読めないファイル: 1件/);
});

test("composite actionも、読めなければ失敗にする", () => {
  const { status, out } = run({ ".github/actions/x/action.yml": "name: x\nruns:\n  using: composite\n  steps:\n    - run: echo \"a: b\"\n      shell: bash\n" });
  assert.equal(status, 1);
  assert.match(out, /file=\.github\/actions\/x\/action\.yml/);
});

test("拡張子が.yamlでも、検査する", () => {
  const { status } = run({ ".github/workflows/bad.yaml": BAD });
  assert.equal(status, 1);
});

test("workflowが無いリポジトリでも、成功する", () => {
  const { status, out } = run({ "README.md": "# x\n" });
  assert.equal(status, 0, out);
  assert.match(out, /0件のファイルを確認しました/);
});
