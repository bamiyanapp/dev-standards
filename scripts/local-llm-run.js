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
//   node --test <パス...> / npx --no-install textlint <パス...> / npm test / npm run lint:text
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
const { buildPrompt, classifyTask, summarizeResults } = require("./local-llm-shadow.js");
const { extractDiff, patchFromOutput } = require("./local-llm-edits.js");
const { httpPost } = require("./local-llm-http.js");
const { caseIds, mergeResults, readResultFiles, selectOne } = require("./local-llm-matrix.js");
const { buildHandoff, renderHandoffMarkdown, writeHandoffs } = require("./local-llm-handoff.js");
const { checkPatch } = require("./local-llm-content-check.js");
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
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]", "::1"]);
// シャドーモードでは、シャドーモード専用の種別も対象にする
const SHADOW = { shadow: true };

// テストコマンドを、シェルを通さずに実行できる形へ直す。許可外は null
function parseTestCommand(command) {
  if (typeof command !== "string") return null;
  const parts = command.trim().split(/\s+/);
  if (command.trim() === "npm test") return { file: "npm", args: ["test"] };
  // 文書全体の検査。設定ファイルの指定が要るため、引数は取らず、この形だけを許す（#2470）
  if (command.trim() === "npm run lint:text") return { file: "npm", args: ["run", "lint:text"] };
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

// 変更後の対象ファイルに、無い完了の目印を返す。目印の無いケースは、確かめない（#2481 段階3）
function missingMarks(workdir, files, marks) {
  if (!Array.isArray(marks) || marks.length === 0) return [];
  const text = files.map((file) => fs.readFileSync(path.join(workdir, file), "utf8")).join("\n");
  return marks.filter((mark) => !text.includes(mark));
}

// 適用済みのパッチで、検査を動かし、目印を確かめる。置いたテストと、適用したファイルは、必ず元に戻す
function testPatched({ task, workdir, files, runTest }) {
  let outcome;
  let missing = [];
  let restoreTests = () => {};
  try {
    restoreTests = placeTests(workdir, task.tests);
    // 確認コマンドは、順に動かし、最初の赤で止める。extraTestCommands は、CI失敗の修復のケースが足す（#2531）
    const commands = [task.testCommand, ...(Array.isArray(task.extraTestCommands) ? task.extraTestCommands : [])];
    for (const command of commands) {
      outcome = runTest(command, workdir);
      if (!outcome.passed) break;
    }
    // 検査が通っても、完了の目印が、変更後の対象ファイルに無ければ成功にしない。元に戻す前に確かめる
    if (outcome.passed) missing = missingMarks(workdir, files, task.marks);
  } catch (error) {
    outcome = { passed: false, output: "", reason: `テストを動かせません: ${error.message}` };
  } finally {
    // 置いたテストと、適用したファイルだけを元に戻す（他の作業を巻き込まない）
    restoreTests();
    git(workdir, ["checkout", "--", ...files]);
  }
  return { outcome, missing };
}

function initialRecord(task) {
  return {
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
    // PR作成の直前の再確認（#2684）で使う。結果ファイルへ、そのまま残す
    marks: Array.isArray(task.marks) ? task.marks : [],
  };
}

// 1件を通しで動かす。generate は (prompt, task) => Promise<string>
async function runCase({ task, workdir, generate, runTest = runAllowedTest, now = Date.now }) {
  const startedAt = now();
  const record = initialRecord(task);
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

  const output = patchFromOutput(raw, task, workdir);
  if (output.failure) return finish(output.failure, { patchText: String(raw ?? "") });
  const { patchText } = output;

  const { checked, failure } = checkPatch({ task, workdir, patchText });
  if (failure) return finish(failure, { patchText });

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
    const { outcome, missing } = testPatched({ task, workdir, files: checked.files, runTest });
    if (!outcome.passed) {
      return finish({ stage: "test", patchAccepted: true, reasons: [outcome.reason || "テストが失敗しました"] }, { patchText, testOutput: outcome.output });
    }
    if (missing.length > 0) {
      const reasons = missing.map((mark) => `完了の目印が、変更後の対象ファイルに無い: ${mark}`);
      return finish({ stage: "mark", patchAccepted: true, reasons }, { patchText, testOutput: outcome.output });
    }
    return finish({ stage: "passed", patchAccepted: true, testPassed: true, patch: patchText });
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

// ケースのid一覧を出す（matrixの入力）。idの不備は、ここで止める
function idsCommand(casesFile) {
  console.log(JSON.stringify(caseIds(JSON.parse(fs.readFileSync(casesFile, "utf8")))));
  return 0;
}

// 各ジョブの結果を、元の一覧の順に合算して、集計を出す。結果が無い件は失敗として数える
function mergeCommand(casesFile, rest) {
  const dir = option(rest, "--results-dir", "");
  if (!dir) {
    console.error("使い方: local-llm-run.js merge <cases.json> --results-dir DIR [--out FILE]");
    return 1;
  }
  const cases = JSON.parse(fs.readFileSync(casesFile, "utf8"));
  const results = mergeResults(cases, readResultFiles(dir));
  const out = option(rest, "--out", "");
  if (out) fs.writeFileSync(out, `${JSON.stringify(results, null, 2)}\n`);
  console.log(JSON.stringify({ ...summarizeResults(results), lost: results.filter((row) => row.lost).length }, null, 2));
  return 0;
}

async function runCommand(casesFile, rest) {
  const endpoint = option(rest, "--endpoint", "");
  if (!endpoint) {
    console.error("--endpoint が必要です（例: http://127.0.0.1:8080）");
    return 1;
  }
  // 外のサーバーへは送らない。1件ごとの失敗に紛れないよう、最初に確かめて止める
  assertLocalEndpoint(endpoint);
  const model = option(rest, "--model", "local");
  const workdir = path.resolve(option(rest, "--workdir", "."));
  let cases = JSON.parse(fs.readFileSync(casesFile, "utf8"));
  // --only: 指定したidの1件だけを動かす。引き継ぎデータの番号は、元の一覧での位置にそろえる
  const only = option(rest, "--only", "");
  let offset = 0;
  if (only) ({ cases, index: offset } = selectOne(cases, only));
  const generate = (prompt) => generateViaEndpoint({ endpoint, prompt, model });
  const { results, handoffs } = await runCases({ cases, workdir, generate });
  const out = option(rest, "--out", "");
  if (out) fs.writeFileSync(out, `${JSON.stringify(results, null, 2)}\n`);
  const handoffDir = option(rest, "--handoff-dir", "");
  if (handoffDir) writeHandoffs(handoffDir, handoffs.map((row) => ({ ...row, index: row.index + offset })));
  console.log(JSON.stringify(summarizeResults(results), null, 2));
  return 0;
}

async function main(argv) {
  const [command, casesFile, ...rest] = argv;
  if (command === "ids" && casesFile) return idsCommand(casesFile);
  if (command === "merge" && casesFile) return mergeCommand(casesFile, rest);
  if (command !== "run" || !casesFile) {
    console.error(
      "使い方: local-llm-run.js run <cases.json> --endpoint URL [--only ID] [--workdir DIR] [--out FILE] [--handoff-dir DIR] [--model NAME]\n" +
        "        local-llm-run.js ids <cases.json>\n" +
        "        local-llm-run.js merge <cases.json> --results-dir DIR [--out FILE]",
    );
    return 1;
  }
  return runCommand(casesFile, rest);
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
