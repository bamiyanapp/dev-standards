#!/usr/bin/env node
"use strict";

// GitHub Actions上の軽量LLMで、定型タスクを1件ずつ通しで試す実行器（#2402）。
// 判定・文脈の組み立て・パッチ検証は `local-llm-shadow.js` が行う。
// ここは、それらをつなぎ、生成・適用・テスト・結果の記録までを決定的に進める。
//
// Claudeは呼ばない。ローカルモデルが失敗したケースは、Sonnetへ渡すための
// 「引き継ぎデータ」をファイルへ書くだけで、送信はしない（`sent: false`）。
// 生成は、ローカルの推論エンジン（llama-server等）のOpenAI互換APIだけを使う。
//
//   node scripts/local-llm-run.js run <cases.json> --endpoint http://127.0.0.1:8080 \
//     [--workdir DIR] [--out results.json] [--handoff-dir DIR] [--model NAME]
//
// cases.json は、task.json（local-llm-shadow.js の形）の配列。1回の実行は20件まで。
// task.json には、テストコマンド `testCommand` を足せる。許可するのは次の3種類だけである。
//   node --test <パス...> / npx --no-install textlint <パス...> / npm test
//
// 過去の変更を再現するケースは、中身を書かず、場所だけを書ける（定義ファイル）。
//   baseRef: 変更の直前のコミット。実行前に、作業ツリーをここへ切り替える
//   files[].path: baseRef での内容を、gitから読む
//   tests[].path: reference.mergeCommit での内容を、gitから読み、テストの実行中だけ置く
// 実行が終わると、作業ツリーを元の場所へ戻す。履歴が要るため、全履歴を取得して動かす。

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { buildPrompt, classifyTask, summarizeResults, validatePatch } = require("./local-llm-shadow.js");
const { httpPost } = require("./local-llm-http.js");
const {
  assertCleanTree,
  assertGitRef,
  currentPlace,
  git,
  materializeCase,
  placeTests,
  prepareFailure,
  safePaths,
} = require("./local-llm-cases.js");

const MAX_CASES = 20;
const GENERATE_TIMEOUT_MS = 15 * 60 * 1000;
const TEST_TIMEOUT_MS = 15 * 60 * 1000;
const MAX_HANDOFF_PATCH_CHARS = 8000;
const MAX_HANDOFF_OUTPUT_CHARS = 4000;
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]", "::1"]);
// シャドーモードでは、シャドーモード専用の種別も対象にする
const SHADOW = { shadow: true };

// モデルの出力から、diff部分だけを取り出す。前後の説明文やコードフェンスは捨てる
function extractDiff(text) {
  const source = String(text ?? "").replace(/\r\n/g, "\n");
  const start = source.search(/^diff --git /m);
  if (start < 0) return "";
  let body = source.slice(start);
  const fence = body.search(/^```/m);
  if (fence >= 0) body = body.slice(0, fence);
  // 末尾の改行だけを整える。行末の空白は消さない（空の文脈行は、空白1文字だけの行だからである）
  let end = body.length;
  while (end > 0 && body[end - 1] === "\n") end -= 1;
  return `${body.slice(0, end)}\n`;
}

// テストコマンドを、シェルを通さずに実行できる形へ直す。許可外は null
function parseTestCommand(command) {
  if (typeof command !== "string") return null;
  const parts = command.trim().split(/\s+/);
  if (command.trim() === "npm test") return { file: "npm", args: ["test"] };
  if (parts[0] === "node" && parts[1] === "--test" && safePaths(parts.slice(2))) {
    return { file: "node", args: ["--test", ...parts.slice(2)] };
  }
  if (
    parts[0] === "npx" &&
    parts[1] === "--no-install" &&
    parts[2] === "textlint" &&
    safePaths(parts.slice(3))
  ) {
    return { file: "npx", args: ["--no-install", "textlint", ...parts.slice(3)] };
  }
  return null;
}

function tail(text, limit) {
  const value = String(text ?? "");
  return value.length > limit ? `…（先頭を省略）\n${value.slice(-limit)}` : value;
}

// 生成に使う推論エンジンは、同じマシン上のものだけにする。リポジトリの内容を外へ送らない
function assertLocalEndpoint(endpoint) {
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error(`endpoint が読めません: ${endpoint}`);
  }
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(`endpoint は同じマシン上のもの（127.0.0.1・localhost）だけです: ${url.hostname}`);
  }
  return url;
}

// llama-serverのOpenAI互換API。thinkingは無効にし、温度は0にする
async function generateViaEndpoint({
  endpoint,
  prompt,
  model = "local",
  maxTokens = 2048,
  timeoutMs = GENERATE_TIMEOUT_MS,
  fetchImpl = httpPost,
}) {
  const base = assertLocalEndpoint(endpoint);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(new URL("/v1/chat/completions", base), {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
        max_tokens: maxTokens,
        stream: false,
        chat_template_kwargs: { enable_thinking: false },
      }),
    });
    if (!response.ok) throw new Error(`生成APIが失敗しました（HTTP ${response.status}）`);
    const json = await response.json();
    const text = json && json.choices && json.choices[0] && json.choices[0].message;
    if (!text || typeof text.content !== "string") throw new Error("生成APIの応答が読めません");
    return text.content;
  } finally {
    clearTimeout(timer);
  }
}

// 許可されたコマンドだけを、シェルを通さずに実行する
function runAllowedTest(command, workdir) {
  const parsed = parseTestCommand(command);
  if (!parsed) {
    return { ran: false, passed: false, output: "", reason: "許可されていないテストコマンドです" };
  }
  // `node --test` の中から子の `node --test` を呼ぶと、親の実行情報が引き継がれて結果が正しく返らない
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(parsed.file, parsed.args, {
    cwd: workdir,
    env,
    encoding: "utf8",
    timeout: TEST_TIMEOUT_MS,
    maxBuffer: 10 * 1024 * 1024,
  });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  return { ran: true, passed: result.status === 0, output, reason: result.status === 0 ? "" : "テストが失敗しました" };
}

// ローカルモデルが失敗したとき、Sonnetへ渡す材料。送信はしない（`sent: false`）
function buildHandoff({ task, stage, reasons, patchText, testOutput }) {
  const leaksSecret = reasons.some((reason) => /秘密情報/.test(reason));
  return {
    version: 1,
    target: "claude",
    sent: false,
    stage,
    reasons,
    issue: { title: String(task.title ?? ""), body: String(task.body ?? "") },
    files: (Array.isArray(task.files) ? task.files : []).map((file) => file.path),
    // 秘密情報らしき値を含むパッチは、引き継ぎにも載せない
    failedPatch: leaksSecret ? "" : String(patchText ?? "").slice(0, MAX_HANDOFF_PATCH_CHARS),
    testOutputTail: tail(testOutput, MAX_HANDOFF_OUTPUT_CHARS),
    guidance:
      "ローカルモデルが1回だけ試して失敗した。失敗パッチは参考で、そのまま使わない。" +
      "同じ範囲（対象ファイルだけ）で、最小の修正を作り直す。",
  };
}

function renderHandoffMarkdown(handoff) {
  const lines = [
    `## ローカルモデルの失敗（${handoff.stage}）`,
    "",
    ...handoff.reasons.map((reason) => `- ${reason}`),
    "",
    handoff.guidance,
    "",
    `## イシュー: ${handoff.issue.title}`,
    "",
    handoff.issue.body,
    "",
    `対象ファイル: ${handoff.files.join(", ")}`,
  ];
  if (handoff.failedPatch) lines.push("", "## 失敗したパッチ", "```diff", handoff.failedPatch.trimEnd(), "```");
  if (handoff.testOutputTail) lines.push("", "## テストの出力（末尾）", "```", handoff.testOutputTail.trimEnd(), "```");
  return `${lines.join("\n")}\n`;
}

// 1件を通しで動かす。generate は (prompt, task) => Promise<string>
async function runCase({ task, workdir, generate, runTest = runAllowedTest, now = Date.now }) {
  const startedAt = now();
  const record = {
    id: task.id ?? null,
    kind: task.kind ?? null,
    eligible: false,
    patchAccepted: false,
    testPassed: false,
    escalated: false,
    ciPassed: null,
    claudeCostAvoidedUsd: 0,
    stage: "classify",
    reasons: [],
  };
  const finish = (extra, handoffInput) => {
    const out = { ...record, ...extra, durationMs: now() - startedAt };
    out.escalated = out.eligible && !out.testPassed;
    const handoff = out.escalated ? buildHandoff({ task, stage: out.stage, reasons: out.reasons, ...handoffInput }) : null;
    return { record: out, handoff };
  };

  const verdict = classifyTask(task, SHADOW);
  if (!verdict.eligible) return finish({ reasons: verdict.reasons });
  record.eligible = true;

  let raw;
  try {
    raw = await generate(buildPrompt(task, SHADOW).prompt, task);
  } catch (error) {
    return finish({ stage: "generate", reasons: [`生成に失敗: ${error.message}`] }, {});
  }

  const patchText = extractDiff(raw);
  if (patchText === "") return finish({ stage: "extract", reasons: ["出力にdiffが無い"] }, { patchText: "" });

  const checked = validatePatch(patchText, task);
  if (!checked.accepted) return finish({ stage: "validate", reasons: checked.reasons }, { patchText });

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "local-llm-"));
  const patchFile = path.join(dir, "patch.diff");
  fs.writeFileSync(patchFile, patchText);
  try {
    try {
      git(workdir, ["apply", "--check", patchFile]);
    } catch (error) {
      return finish({ stage: "apply", reasons: [`パッチを適用できない: ${String(error.stderr || error.message).trim()}`] }, { patchText });
    }
    git(workdir, ["apply", patchFile]);
    let outcome;
    let restoreTests = () => {};
    try {
      restoreTests = placeTests(workdir, task.tests);
      outcome = runTest(task.testCommand, workdir);
    } catch (error) {
      outcome = { passed: false, output: "", reason: `テストを動かせません: ${error.message}` };
    } finally {
      // 置いたテストと、適用したファイルだけを元に戻す（他の作業を巻き込まない）
      restoreTests();
      git(workdir, ["checkout", "--", ...checked.files]);
    }
    if (!outcome.passed) {
      return finish({ stage: "test", patchAccepted: true, reasons: [outcome.reason || "テストが失敗しました"] }, { patchText, testOutput: outcome.output });
    }
    return finish({ stage: "passed", patchAccepted: true, testPassed: true });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// 複数件を順に動かす。結果（集計用）と、失敗ごとの引き継ぎデータを返す
async function runCases({ cases, workdir, generate, runTest }) {
  if (!Array.isArray(cases)) throw new Error("ケース一覧はJSON配列で指定してください");
  if (cases.length > MAX_CASES) throw new Error(`1回の実行は${MAX_CASES}件までです（${cases.length}件）`);
  assertCleanTree(workdir);
  const results = [];
  const handoffs = [];
  const home = currentPlace(workdir);
  try {
    for (const [index, source] of cases.entries()) {
      let task;
      try {
        // 先に中身を読み、そのあとで基準のコミットへ切り替える（読む先は、どちらでも同じ履歴である）
        task = materializeCase(source, workdir);
        if (source.baseRef) git(workdir, ["checkout", "-q", "--detach", assertGitRef(source.baseRef)]);
      } catch (error) {
        results.push(prepareFailure(source, error));
        continue;
      }
      const { record, handoff } = await runCase({ task, workdir, generate, runTest });
      results.push(record);
      if (handoff) handoffs.push({ index, handoff });
      // 戻し漏れがあれば、次のケースへ進まず止める（他のケースの結果を汚さない）
      assertCleanTree(workdir);
    }
  } finally {
    git(workdir, ["checkout", "-q", home]);
  }
  return { results, handoffs };
}

function option(args, name, fallback) {
  const at = args.indexOf(name);
  return at >= 0 && args[at + 1] ? args[at + 1] : fallback;
}

async function main(argv) {
  const [command, casesFile, ...rest] = argv;
  if (command !== "run" || !casesFile) {
    console.error("使い方: local-llm-run.js run <cases.json> --endpoint URL [--workdir DIR] [--out FILE] [--handoff-dir DIR] [--model NAME]");
    return 1;
  }
  const endpoint = option(rest, "--endpoint", "");
  if (!endpoint) {
    console.error("--endpoint が必要です（例: http://127.0.0.1:8080）");
    return 1;
  }
  // 外のサーバーへは送らない。1件ごとの失敗に紛れないよう、最初に確かめて止める
  assertLocalEndpoint(endpoint);
  const model = option(rest, "--model", "local");
  const workdir = path.resolve(option(rest, "--workdir", "."));
  const cases = JSON.parse(fs.readFileSync(casesFile, "utf8"));
  const generate = (prompt) => generateViaEndpoint({ endpoint, prompt, model });
  const { results, handoffs } = await runCases({ cases, workdir, generate });
  const out = option(rest, "--out", "");
  if (out) fs.writeFileSync(out, `${JSON.stringify(results, null, 2)}\n`);
  const handoffDir = option(rest, "--handoff-dir", "");
  if (handoffDir) {
    fs.mkdirSync(handoffDir, { recursive: true });
    for (const { index, handoff } of handoffs) {
      fs.writeFileSync(path.join(handoffDir, `case-${index}.json`), `${JSON.stringify(handoff, null, 2)}\n`);
      fs.writeFileSync(path.join(handoffDir, `case-${index}.md`), renderHandoffMarkdown(handoff));
    }
  }
  console.log(JSON.stringify(summarizeResults(results), null, 2));
  return 0;
}

if (require.main === module) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      console.error(`::error::${error.message}`);
      process.exit(1);
    },
  );
}

module.exports = {
  assertLocalEndpoint,
  buildHandoff,
  extractDiff,
  generateViaEndpoint,
  main,
  parseTestCommand,
  renderHandoffMarkdown,
  runCase,
  runCases,
};
