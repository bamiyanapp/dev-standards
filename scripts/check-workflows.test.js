"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

// check-workflows.jsは参照側リポジトリからも実行されるため、対象
// ディレクトリの決め方（第1引数）と終了コードを固定する。
const SCRIPT = path.join(__dirname, "check-workflows.js");

function run(repoRoot) {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT, repoRoot], { encoding: "utf8" });
    return { status: 0, stdout, stderr: "" };
  } catch (error) {
    return { status: error.status, stdout: error.stdout || "", stderr: error.stderr || "" };
  }
}

function makeRepo(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "check-workflows-"));
  for (const [name, content] of Object.entries(files)) {
    const filePath = path.join(root, ".github", "workflows", name);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content);
  }
  return root;
}

const VALID = [
  "name: ok",
  "on: push",
  "jobs:",
  "  build:",
  "    runs-on: ubuntu-latest",
  "    steps:",
  "      - run: echo hi",
  "",
].join("\n");

test(".github/workflowsが無ければ対象なしで成功する", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "check-workflows-"));
  const result = run(root);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /チェック対象なし/);
});

test("workflowファイルが0件なら対象なしで成功する（yml以外は数えない）", () => {
  const result = run(makeRepo({ "README.md": "not a workflow\n" }));
  assert.equal(result.status, 0);
  assert.match(result.stdout, /ワークフローファイルがありません/);
});

test("妥当なworkflowは成功し、件数を表示する", () => {
  const result = run(makeRepo({ "ok.yml": VALID, "also-ok.yaml": VALID }));
  assert.equal(result.status, 0);
  assert.match(result.stdout, /2件のワークフローファイルを検証し、問題は見つかりませんでした/);
});

test("不正なworkflowは場所つきで報告し、終了コード1になる", () => {
  const invalid = VALID.replace("ubuntu-latest", "no-such-runner-xyz");
  const result = run(makeRepo({ "bad.yml": invalid }));
  assert.equal(result.status, 1);
  assert.match(result.stderr, /\.github\/workflows\/bad\.yml:5:/);
  assert.match(result.stderr, /1件の問題が見つかりました/);
});
