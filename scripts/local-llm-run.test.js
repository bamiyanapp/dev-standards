"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const {
  assertLocalEndpoint,
  buildHandoff,
  extractDiff,
  generateViaEndpoint,
  main,
  parseTestCommand,
  renderHandoffMarkdown,
  runCase,
  runCases,
} = require("./local-llm-run.js");

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" });

// docs/example.md の文が「短い文。」なら緑になる小さなリポジトリを作る
function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "llm-run-test-"));
  git(dir, "init", "-q");
  git(dir, "config", "user.email", "t@example.com");
  git(dir, "config", "user.name", "t");
  fs.mkdirSync(path.join(dir, "docs"));
  fs.mkdirSync(path.join(dir, "scripts"));
  fs.writeFileSync(path.join(dir, "docs/example.md"), "長い文。\n");
  fs.writeFileSync(
    path.join(dir, "scripts/example.test.js"),
    [
      'const assert = require("node:assert/strict");',
      'const fs = require("node:fs");',
      'const test = require("node:test");',
      'test("文が短い", () => {',
      '  assert.equal(fs.readFileSync("docs/example.md", "utf8"), "短い文。\\n");',
      "});",
      "",
    ].join("\n"),
  );
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "init");
  return dir;
}

function diffFor(dir, content) {
  fs.writeFileSync(path.join(dir, "docs/example.md"), content);
  const text = git(dir, "diff");
  git(dir, "checkout", "--", "docs/example.md");
  return text;
}

const task = {
  kind: "textlint-fix",
  title: "文を短くする",
  body: "docs/example.md の文を「短い文。」にする。",
  labels: ["documentation"],
  files: [{ path: "docs/example.md", content: "長い文。\n" }],
  tests: [],
  testCommand: "node --test scripts/example.test.js",
};

test("extractDiff: 前後の説明とコードフェンスを捨てる", () => {
  const body = "diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b\n";
  assert.equal(extractDiff(`説明です。\n\`\`\`diff\n${body}\`\`\`\n以上です。`), body);
  assert.equal(extractDiff(body), body);
  // 末尾が、空の文脈行（空白1文字だけの行）でも、削らない。削ると、パッチが壊れる
  const blankContext = "diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@\n-a\n+b\n \n";
  assert.equal(extractDiff(blankContext), blankContext);
  assert.equal(extractDiff(`${blankContext}\n\n`), blankContext);
  assert.equal(extractDiff("diffが無い出力"), "");
  assert.equal(extractDiff(undefined), "");
});

test("parseTestCommand: 許可した4種類だけを、シェルを通さない形にする", () => {
  assert.deepEqual(parseTestCommand("node --test scripts/a.test.js scripts/b.test.js"), {
    file: "node",
    args: ["--test", "scripts/a.test.js", "scripts/b.test.js"],
  });
  assert.deepEqual(parseTestCommand("npm test"), { file: "npm", args: ["test"] });
  assert.deepEqual(parseTestCommand(" npm run lint:text "), { file: "npm", args: ["run", "lint:text"] });
  assert.deepEqual(parseTestCommand("npx --no-install textlint docs/a.md"), {
    file: "npx",
    args: ["--no-install", "textlint", "docs/a.md"],
  });
  for (const bad of [
    "node --test a.js; rm -rf /",
    "node --test $(whoami)",
    "node --test a.js && curl x",
    "node --test ../outside.js",
    "node --test --import ./x.js",
    "node scripts/a.js",
    "npx textlint docs/a.md",
    "npm run lint:text -- docs/a.md",
    "npm run lint:text docs/a.md",
    "npm run lint:text; rm -rf /",
    "npm run lint:js",
    "npm run lint",
    "rm -rf /",
    "",
    "node --test",
    undefined,
  ]) {
    assert.equal(parseTestCommand(bad), null, String(bad));
  }
});

test("assertLocalEndpoint: 同じマシン上の推論エンジンだけを許す", () => {
  assert.equal(assertLocalEndpoint("http://127.0.0.1:8080").hostname, "127.0.0.1");
  assert.equal(assertLocalEndpoint("http://localhost:8080").hostname, "localhost");
  assert.throws(() => assertLocalEndpoint("https://api.example.com"), /同じマシン上/);
  assert.throws(() => assertLocalEndpoint("not a url"), /読めません/);
});

test("generateViaEndpoint: 温度0・thinking無効で、応答の本文を返す", async () => {
  let received;
  const server = http.createServer((req, res) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => {
      received = { url: req.url, body: JSON.parse(data) };
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ choices: [{ message: { content: "生成結果" }, finish_reason: "stop" }] }));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const endpoint = `http://127.0.0.1:${server.address().port}`;
    assert.deepEqual(await generateViaEndpoint({ endpoint, prompt: "p" }), { text: "生成結果", finishReason: "stop" });
    assert.equal(received.url, "/v1/chat/completions");
    assert.equal(received.body.temperature, 0);
    assert.equal(received.body.chat_template_kwargs.enable_thinking, false);
    assert.equal(received.body.messages[0].content, "p");
  } finally {
    server.close();
  }
});

test("generateViaEndpoint: HTTPエラーと不正な応答は、エラーにする", async () => {
  const fail = (status, text) => async () => ({ ok: status < 400, status, json: async () => JSON.parse(text) });
  const endpoint = "http://127.0.0.1:1";
  await assert.rejects(generateViaEndpoint({ endpoint, prompt: "p", fetchImpl: fail(500, "{}") }), /HTTP 500/);
  await assert.rejects(generateViaEndpoint({ endpoint, prompt: "p", fetchImpl: fail(200, "{}") }), /読めません/);
});

test("runCase: パッチが適用でき、テストが緑なら成功し、作業ツリーは元に戻る", async () => {
  const dir = makeRepo();
  const good = diffFor(dir, "短い文。\n");
  const { record, handoff } = await runCase({
    task,
    workdir: dir,
    generate: async () => `説明\n\`\`\`diff\n${good}\`\`\``,
  });
  assert.equal(record.stage, "passed");
  assert.equal(record.testPassed, true);
  assert.equal(record.patchAccepted, true);
  assert.equal(record.escalated, false);
  assert.equal(handoff, null);
  // 成功した件のパッチは、人が読んで判断するため、記録に残す（#2470）
  assert.match(record.patch, /^\+短い文。$/m);
  assert.equal(fs.readFileSync(path.join(dir, "docs/example.md"), "utf8"), "長い文。\n");
});

test("runCase: テストが赤なら、Claudeへ渡す引き継ぎを作る（送らない）", async () => {
  const dir = makeRepo();
  const wrong = diffFor(dir, "まだ長い文章です。\n");
  const { record, handoff } = await runCase({ task, workdir: dir, generate: async () => wrong });
  assert.equal(record.stage, "test");
  assert.equal(record.testPassed, false);
  assert.equal(record.patchAccepted, true);
  assert.equal(record.escalated, true);
  assert.equal(handoff.sent, false);
  assert.equal(handoff.target, "claude");
  assert.match(handoff.failedPatch, /まだ長い文章です/);
  assert.match(handoff.testOutputTail, /短い文/);
  assert.equal(fs.readFileSync(path.join(dir, "docs/example.md"), "utf8"), "長い文。\n");
});

test("runCase: 変更禁止パスのパッチは、適用せずに拒否する", async () => {
  const dir = makeRepo();
  const patch = [
    "diff --git a/.github/workflows/ci.yml b/.github/workflows/ci.yml",
    "--- a/.github/workflows/ci.yml",
    "+++ b/.github/workflows/ci.yml",
    "@@ -1 +1 @@",
    "-a",
    "+b",
    "",
  ].join("\n");
  const { record, handoff } = await runCase({ task, workdir: dir, generate: async () => patch });
  assert.equal(record.stage, "validate");
  assert.equal(record.patchAccepted, false);
  assert.equal(record.escalated, true);
  assert.match(record.reasons.join("\n"), /変更禁止パス/);
  assert.equal(handoff.stage, "validate");
});

test("runCase: 適用できないパッチ・diffの無い出力・生成の失敗は、引き継ぎになる", async () => {
  const dir = makeRepo();
  const broken = [
    "diff --git a/docs/example.md b/docs/example.md",
    "--- a/docs/example.md",
    "+++ b/docs/example.md",
    "@@ -1 +1 @@",
    "-存在しない行",
    "+短い文。",
    "",
  ].join("\n");
  assert.equal((await runCase({ task, workdir: dir, generate: async () => broken })).record.stage, "apply");
  assert.equal((await runCase({ task, workdir: dir, generate: async () => "できません" })).record.stage, "extract");
  const failed = await runCase({
    task,
    workdir: dir,
    generate: async () => {
      throw new Error("接続できない");
    },
  });
  assert.equal(failed.record.stage, "generate");
  assert.equal(failed.record.escalated, true);
  assert.match(failed.handoff.reasons[0], /接続できない/);
});

test("runCase: 対象外のタスクは、生成せず、Claudeへ回さない（従来どおり）", async () => {
  const dir = makeRepo();
  let called = false;
  const { record, handoff } = await runCase({
    task: { ...task, labels: ["risk: high"] },
    workdir: dir,
    generate: async () => {
      called = true;
      return "";
    },
  });
  assert.equal(called, false);
  assert.equal(record.eligible, false);
  assert.equal(record.escalated, false);
  assert.equal(handoff, null);
});

test("runCase: 許可されていないテストコマンドは、実行せず失敗にする", async () => {
  const dir = makeRepo();
  const good = diffFor(dir, "短い文。\n");
  const { record } = await runCase({
    task: { ...task, testCommand: "node --test x.js; echo hacked" },
    workdir: dir,
    generate: async () => good,
  });
  assert.equal(record.stage, "test");
  assert.equal(record.testPassed, false);
  assert.match(record.reasons[0], /許可されていない/);
});

test("buildHandoff: 秘密情報らしき値を含むパッチは、引き継ぎに載せない", () => {
  const handoff = buildHandoff({
    task,
    stage: "validate",
    reasons: ["秘密情報らしき値を含む追加行がある"],
    patchText: "+ghp_aaaaaaaaaaaaaaaaaaaaaaaa",
  });
  assert.equal(handoff.failedPatch, "");
  assert.doesNotMatch(JSON.stringify(handoff), /ghp_/);
});

test("renderHandoffMarkdown: Sonnetへ渡す文面を作る", () => {
  const md = renderHandoffMarkdown(
    buildHandoff({ task, stage: "test", reasons: ["テストが失敗しました"], patchText: "diff --git a/x b/x\n", testOutput: "NG" }),
  );
  assert.match(md, /ローカルモデルの失敗（test）/);
  assert.match(md, /文を短くする/);
  assert.match(md, /```diff/);
  assert.match(md, /NG/);
});

test("runCases: 21件以上・配列でない入力・未コミットの変更は、実行しない", async () => {
  const dir = makeRepo();
  const generate = async () => "";
  await assert.rejects(runCases({ cases: Array(21).fill(task), workdir: dir, generate }), /20件まで/);
  await assert.rejects(runCases({ cases: {}, workdir: dir, generate }), /JSON配列/);
  fs.writeFileSync(path.join(dir, "docs/example.md"), "手元の変更\n");
  await assert.rejects(runCases({ cases: [task], workdir: dir, generate }), /未コミットの変更/);
});

test("runCases: 成功と失敗が混ざっても、集計用の結果と引き継ぎが揃う", async () => {
  const dir = makeRepo();
  const good = diffFor(dir, "短い文。\n");
  const wrong = diffFor(dir, "別の長い文。\n");
  const outputs = [good, wrong];
  const { results, handoffs } = await runCases({
    cases: [task, task, { ...task, labels: ["needs-human"] }],
    workdir: dir,
    generate: async () => outputs.shift(),
  });
  assert.deepEqual(results.map((item) => item.stage), ["passed", "test", "classify"]);
  assert.equal(handoffs.length, 1);
  assert.equal(handoffs[0].index, 1);
});

test("main: 外のサーバーへは、ケースを読む前に止める。使い方の誤りは1を返す", async () => {
  await assert.rejects(main(["run", "/nonexistent/cases.json", "--endpoint", "https://api.example.com"]), /同じマシン上/);
  const silent = console.error;
  console.error = () => {};
  try {
    assert.equal(await main(["run"]), 1);
    assert.equal(await main(["run", "cases.json"]), 1);
  } finally {
    console.error = silent;
  }
});
