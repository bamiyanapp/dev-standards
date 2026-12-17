"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { extractRuntimes, judge, evaluate, fetchEntries, collectDeclarations } = require("./lambda-runtime-eol.js");

const ENTRIES = [
  { cycle: "nodejs24.x", support: "2028-04-30", eol: "2028-07-01" },
  { cycle: "nodejs22.x", support: "2027-05-30", eol: "2027-08-31" },
  { cycle: "nodejs18.x", support: "2025-09-01", eol: "2027-08-31" },
  { cycle: "nodejs12.x", support: "2023-03-31", eol: "2023-04-30" },
];
const NOW = new Date("2026-11-20T00:00:00Z");

test("extractRuntimes: provider・functions配下のリテラルを、行番号つきで拾う。変数・コメントは拾わない", () => {
  const yml = [
    "provider:",
    "  name: aws",
    "  runtime: nodejs22.x",
    "functions:",
    "  edge:",
    '    runtime: "nodejs18.x" # Lambda@Edge',
    "  other:",
    "    runtime: ${self:provider.runtime}",
    "    # runtime: nodejs12.x",
    "    handler: x.handler",
  ].join("\n");
  assert.deepEqual(extractRuntimes(yml), [
    { runtime: "nodejs22.x", line: 3 },
    { runtime: "nodejs18.x", line: 6 },
  ]);
});

test("extractRuntimes: CloudFormationのタグがあっても、読める", () => {
  const yml = "resources:\n  Resources:\n    F:\n      Properties:\n        Role: !GetAtt R.Arn\n        runtime: nodejs22.x\n";
  assert.deepEqual(extractRuntimes(yml), [{ runtime: "nodejs22.x", line: 6 }]);
});

test("judge: 十分先なら ok、warnDays以内なら soon（あと何日か示す）", () => {
  assert.equal(judge("nodejs22.x", ENTRIES[1], NOW, 90).level, "ok");
  const soon = judge("nodejs22.x", ENTRIES[1], new Date("2027-03-10T00:00:00Z"), 90);
  assert.equal(soon.level, "soon");
  assert.match(soon.message, /あと81日/);
});

test("judge: supportを過ぎたら deprecated、eolを過ぎたら blocked", () => {
  assert.equal(judge("nodejs18.x", ENTRIES[2], NOW, 90).level, "deprecated");
  assert.match(judge("nodejs18.x", ENTRIES[2], NOW, 90).message, /パッチが止まって/);
  assert.equal(judge("nodejs12.x", ENTRIES[3], NOW, 90).level, "blocked");
});

test("judge: 載っていないランタイムは unknown（期限を確認できないと伝える）", () => {
  const r = judge("nodejs99.x", undefined, NOW, 90);
  assert.equal(r.level, "unknown");
  assert.match(r.message, /確認できません/);
});

test("evaluate: okは除き、ファイル・行・ランタイムを保つ", () => {
  const decl = [
    { file: "a/serverless.yml", runtime: "nodejs22.x", line: 3 },
    { file: "b/serverless.yml", runtime: "nodejs18.x", line: 7 },
  ];
  const out = evaluate(decl, ENTRIES, NOW, 90);
  assert.equal(out.length, 1);
  assert.deepEqual([out[0].file, out[0].line, out[0].runtime, out[0].level], ["b/serverless.yml", 7, "nodejs18.x", "deprecated"]);
});

test("fetchEntries: 配列を返す。HTTPエラー・形が違う応答は、エラーにする", async () => {
  const ok = async () => ({ ok: true, status: 200, json: async () => ENTRIES });
  assert.equal((await fetchEntries(ok)).length, 4);
  await assert.rejects(fetchEntries(async () => ({ ok: false, status: 503, json: async () => ({}) })), /HTTP 503/);
  await assert.rejects(fetchEntries(async () => ({ ok: true, status: 200, json: async () => ({ result: {} }) })), /配列ではありません/);
});

test("scan: 宣言が無ければ、期限を取得しない", async () => {
  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eol-"));
  let called = false;
  const result = await require("./lambda-runtime-eol.js").scan({ cwd: dir, fetchEntriesImpl: async () => { called = true; return []; } });
  assert.deepEqual(result, { declarations: [], findings: [], fetchFailed: false, error: "" });
  assert.equal(called, false);
});

test("scan: 期限を取得できたとき、期限切れを返し、取得に失敗したときは、検知なしと区別する", async () => {
  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const { scan } = require("./lambda-runtime-eol.js");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "eol-"));
  fs.writeFileSync(path.join(dir, "serverless.yml"), "provider:\n  runtime: nodejs18.x\n");
  const ok = await scan({
    cwd: dir,
    now: new Date("2026-11-21T00:00:00Z"),
    fetchEntriesImpl: async () => [{ cycle: "nodejs18.x", support: "2025-09-01", eol: "2026-01-01" }],
  });
  assert.equal(ok.fetchFailed, false);
  assert.equal(ok.findings.length, 1);
  assert.equal(ok.findings[0].level, "blocked");
  const failed = await scan({ cwd: dir, fetchEntriesImpl: async () => { throw new Error("HTTP 503"); } });
  assert.equal(failed.fetchFailed, true);
  assert.equal(failed.error, "HTTP 503");
  assert.deepEqual(failed.findings, []);
});

// dev-standards#1621。AWSが公開した直後の新しいランタイムは、endoflife.dateへの反映が遅れる
test("judge・evaluate: 載っている最新（24）より新しいnodejs26.xは、期限の掲載待ちとして、問題なしにする", () => {
  assert.equal(judge("nodejs26.x", undefined, NOW, 90, ENTRIES).level, "ok");
  assert.deepEqual(evaluate([{ file: "a/serverless.yml", runtime: "nodejs26.x", line: 3 }], ENTRIES, NOW, 90), []);
});

test("judge・evaluate: 載っている版の間の、載っていないランタイム（例: nodejs20.x）や、Node.js以外は、従来どおり警告する", () => {
  assert.equal(judge("nodejs20.x", undefined, NOW, 90, ENTRIES).level, "unknown");
  assert.equal(judge("python3.14", undefined, NOW, 90, ENTRIES).level, "unknown");
  assert.equal(judge("nodejs26.x", undefined, NOW, 90, []).level, "unknown");
  assert.equal(judge("nodejs26.x", undefined, NOW, 90).level, "unknown");
});

test("collectDeclarations: 壊れたsymlinkとディレクトリへのリンクは読まない（#1844）", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lambda-eol-"));
  fs.writeFileSync(path.join(dir, "serverless.yml"), "provider:\n  runtime: nodejs22.x\n");
  fs.symlinkSync(path.join(dir, "dev-standards/serverless.yml"), path.join(dir, "serverless-linked.yml"));
  fs.mkdirSync(path.join(dir, "sub"));
  fs.symlinkSync(path.join(dir, "sub"), path.join(dir, "serverless-dir.yml"));
  const found = collectDeclarations(dir);
  assert.deepEqual(found.map((d) => [path.basename(d.file), d.runtime]), [["serverless.yml", "nodejs22.x"]]);
});
