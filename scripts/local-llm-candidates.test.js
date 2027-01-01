"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { buildReport, judgeCandidate, judgeCandidates, mentionedFiles, renderReport } = require("./local-llm-candidates.js");

const TRACKED = ["README.md", "docs/a.md", "docs/b.md", "docs/c.md", "docs/sub/only.md", "infra/main.tf"];
const section = ({ file = "docs/a.md", command = "npm run lint:text", mark = "新しい一文" } = {}) =>
  ["### ローカルLLMへの依頼", `- 対象ファイル: \`${file}\``, `- 確認コマンド: \`${command}\``, `- 完了の目印: \`${mark}\``, "- 種別: small-fix"].join("\n");
const issue = (over = {}) => ({ number: 1, title: "文言を直す", body: section(), labels: [], ...over });
const converted = { tracked: TRACKED, convert: () => ({ ok: true }) };
const kinds = (result) => result.reasons.map((reason) => reason.kind);

test("依頼欄がそろい、変換できるイシューは、適格", () => {
  assert.deepEqual(judgeCandidate(issue(), converted), { number: 1, title: "文言を直す", verdict: "eligible", reasons: [] });
});

test("依頼欄が無く、対象が1〜2ファイルなら、精緻化すれば適格", () => {
  const result = judgeCandidate(issue({ body: "`docs/a.md` を直す。" }), converted);
  assert.equal(result.verdict, "refinable");
  assert.deepEqual(kinds(result), ["依頼欄が無い", "確認コマンドが無い"]);
  const withCommand = judgeCandidate(issue({ body: "`docs/a.md`を直し、`npm run lint:text`で確かめる" }), converted);
  assert.deepEqual(kinds(withCommand), ["依頼欄が無い"]);
});

test("対象ファイルが、3個以上・特定できない・変更禁止パスは、不適格", () => {
  const many = judgeCandidate(issue({ body: "`docs/a.md`・`docs/b.md`・`docs/c.md`" }), converted);
  assert.equal(many.verdict, "ineligible");
  assert.deepEqual(kinds(many), ["対象ファイルが3個以上"]);
  assert.deepEqual(kinds(judgeCandidate(issue({ body: "直したい" }), converted)), ["対象ファイルが特定できない"]);
  const forbidden = judgeCandidate(issue({ body: "`infra/main.tf`" }), converted);
  assert.equal(forbidden.verdict, "ineligible");
  assert.ok(kinds(forbidden).includes("変更禁止パス"));
});

test("除くラベルが付いたイシューは、依頼欄がそろっていても、不適格", () => {
  for (const label of ["risk: high", "needs-human", "verify-only", "non-dev", "blocked", "auto-running", "auto-breaker", "status-digest", "local-llm-ok", "local-llm-pr"]) {
    const result = judgeCandidate(issue({ labels: [label] }), converted);
    assert.equal(result.verdict, "ineligible", label);
    assert.deepEqual(result.reasons, [{ kind: "除くラベル", detail: label }], label);
  }
  assert.equal(judgeCandidate(issue({ labels: ["ready-for-auto", "priority: high"] }), converted).verdict, "eligible");
});

test("手動確認カテゴリに当たるイシューは、依頼欄がそろっていても、候補に入らない", () => {
  const samples = {
    "認証・秘密情報": "ログインの文言",
    workflow: "workflow の説明",
    インフラ: "AWSの手順",
    DB移行: "データ移行の注意",
    破壊的変更: "破壊的変更の説明",
    実機・本番での確認: "実機で確かめる",
    費用がかかる操作: "費用がかかる",
  };
  for (const [category, text] of Object.entries(samples)) {
    const result = judgeCandidate(issue({ body: `${text}\n\n${section()}` }), converted);
    assert.equal(result.verdict, "ineligible", category);
    assert.deepEqual(result.reasons, [{ kind: "手動確認カテゴリ", detail: category }], category);
  }
  assert.equal(judgeCandidate(issue({ title: "認証の文言" }), converted).verdict, "ineligible");
});

test("依頼欄の不備は、直せるものは精緻化すれば適格、直せないものは不適格", () => {
  const convert = () => assert.fail("依頼欄に不備があれば、変換しない");
  const deps = { tracked: TRACKED, convert };
  const badCommand = judgeCandidate(issue({ body: section({ command: "make test" }) }), deps);
  assert.equal(badCommand.verdict, "refinable");
  assert.deepEqual(kinds(badCommand), ["依頼欄の不備"]);
  const unsafe = judgeCandidate(issue({ body: section({ file: ".github/workflows/x.yml" }) }), deps);
  assert.equal(unsafe.verdict, "ineligible");
  const many = judgeCandidate(issue({ body: section({ file: "docs/a.md`、`docs/b.md`、`docs/c.md" }) }), deps);
  assert.equal(many.verdict, "ineligible");
  assert.deepEqual(kinds(many), ["対象ファイルが3個以上"]);
});

test("mentionedFiles: 追跡中のファイルだけを、重複なく数える。句読点で続くバッククォートも読む", () => {
  const body = "`npm test`・`docs/a.md`・`docs/a.md:12`・`only.md`・`./README.md`・`無い.md`・`a.md の説明`";
  assert.deepEqual(mentionedFiles(body, TRACKED), ["docs/a.md", "docs/sub/only.md", "README.md"]);
});

test("judgeCandidates: 同じイシューは、1回だけ出す", () => {
  const results = judgeCandidates([issue({ number: 5 }), issue({ number: 3 }), issue({ number: 5 })], converted);
  assert.deepEqual(results.map((result) => result.number), [3, 5]);
});

test("renderReport: 区分ごとに理由つきで出す。題名と理由の @ は取り除く", () => {
  const md = renderReport([
    { number: 1, title: "直す", verdict: "eligible", reasons: [] },
    { number: 2, title: "@claude に聞く", verdict: "refinable", reasons: [{ kind: "依頼欄が無い", detail: "" }] },
    { number: 3, title: "認証", verdict: "ineligible", reasons: [{ kind: "手動確認カテゴリ", detail: "認証・秘密情報" }] },
  ]);
  assert.match(md, /適格 1件 \/ 精緻化すれば適格 1件 \/ 不適格 1件/);
  assert.match(md, /- #1 直す/);
  assert.match(md, /- #2 [^\n]*依頼欄が無い/);
  assert.match(md, /- #3 認証（手動確認カテゴリ: 認証・秘密情報）/);
  assert.ok(!md.includes("@"));
  assert.ok(!md.includes("候補が0件"), "候補があるときは、内訳を出さない");
});

test("renderReport: 題名のタグは、一覧の畳み込みを壊さないように置き換える", () => {
  const md = renderReport([{ number: 9, title: "</details> を直す", verdict: "ineligible", reasons: [] }]);
  assert.match(md, /- #9 &lt;\/details> を直す/);
});

test("renderReport: 候補が0件なら、理由の内訳と、切り出し候補を出す", () => {
  const md = renderReport([
    { number: 2, title: "大きい", verdict: "ineligible", reasons: [{ kind: "対象ファイルが3個以上", detail: "3個" }] },
    { number: 3, title: "直せる", verdict: "refinable", reasons: [{ kind: "依頼欄が無い", detail: "" }] },
    { number: 4, title: "大きいが認証", verdict: "ineligible", reasons: [{ kind: "手動確認カテゴリ", detail: "認証・秘密情報" }, { kind: "対象ファイルが3個以上", detail: "4個" }] },
  ]);
  assert.match(md, /### 候補が0件の理由の内訳/);
  assert.match(md, /\| 対象ファイルが3個以上 \| 2 \|/);
  assert.match(md, /\| 依頼欄が無い \| 1 \|/);
  assert.match(md, /\| 手動確認カテゴリ: 認証・秘密情報 \| 1 \|/);
  const split = md.slice(md.indexOf("### 切り出しの候補"), md.indexOf("### 精緻化すれば適格"));
  assert.match(split, /#2501/);
  assert.match(split, /- #2 大きい/);
  assert.ok(!split.includes("#4 "), "大きさ以外の理由があるものは、切り出さない");
});

test("renderReport: イシューが1件も無くても、内訳の節が出る", () => {
  const md = renderReport([]);
  assert.match(md, /### 候補が0件の理由の内訳\n\n対象のイシューがありません/);
});

function repository() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-candidates-"));
  const run = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: dir, stdio: "pipe" });
  fs.mkdirSync(path.join(dir, "docs"));
  fs.writeFileSync(path.join(dir, "docs/a.md"), "すでにある一文\n");
  run("init", "-q");
  run("add", "-A");
  run("commit", "-qm", "init");
  return dir;
}

test("buildReport: 完了の目印がすでにある（解決済み）イシューは、候補に入らない", () => {
  const dir = repository();
  const md = buildReport(
    [
      issue({ number: 10, title: "未解決", body: section() }),
      issue({ number: 11, title: "解決済み", body: section({ mark: "すでにある一文" }) }),
    ],
    dir,
  );
  assert.match(md, /適格 1件 \/ 精緻化すれば適格 0件 \/ 不適格 1件/);
  assert.match(md, /### 適格（[^\n]*\n\n- #10 未解決/);
  assert.match(md, /- #11 解決済み（解決済み: 完了の目印「すでにある一文」/);
});
