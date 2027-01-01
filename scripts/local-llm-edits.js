"use strict";

// モデルの出力を、「変更前の行」と「変更後の行」のブロックとして受け取り、diffはgitで作る（#2402）。
// 9Bのモデルは、行番号つきのunified diffを正しく書けない（13件中6件が、書式の崩れで失敗した）。
// 直し方の判断だけをモデルに任せ、diffの書式は、決まった手順で作る。
//
//   FILE: 対象ファイルのパス
//   <<<<<<< SEARCH
//   変更前の行（対象ファイルにある、連続した行）
//   =======
//   変更後の行
//   >>>>>>> REPLACE

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { git, isSafeRelativePath, placeTests } = require("./local-llm-cases.js");
const { outputTruncated } = require("./local-llm-budget.js");

const FILE_LINE = /^(?:#{1,6}\s*)?(?:FILE|ファイル)\s*[:：]\s*`?([^\s`]+)`?\s*$/i;
const START = /^<{5,9}\s*SEARCH\s*$/;
const MIDDLE = /^={5,9}\s*$/;
const END = /^>{5,9}\s*REPLACE\s*$/;

// ブロックの途中に、区切り線が混ざっていないかを見る。混ざっていれば、その理由を返す（#2477）。
// 変更前の行に開始線・終了線が混ざる、変更後の行に開始線・区切り線が混ざる、のは、出力が崩れているしるしである
function markerProblem(state, line) {
  const mark = line.trim();
  if (state === "search" && (START.test(line) || END.test(line))) return `変更前の行に、区切り線（${mark}）が混ざっている`;
  if (state === "replace" && (START.test(line) || MIDDLE.test(line))) return `変更後の行に、区切り線（${mark}）が混ざっている`;
  return null;
}

// 1行を読んで、ブロックの状態を進める。区切り線が混ざったブロックには、problem を付ける
function feed(cur, source, edits) {
  const line = source.trimEnd();
  if (cur.state === "out") {
    const named = FILE_LINE.exec(line.trim());
    if (named) cur.file = named[1];
    else if (START.test(line)) Object.assign(cur, { state: "search", search: [], replace: [], problem: null });
    return;
  }
  if (cur.state === "search" && MIDDLE.test(line)) {
    cur.state = "replace";
    return;
  }
  if (cur.state === "replace" && END.test(line)) {
    edits.push({ path: cur.file, search: cur.search.join("\n"), replace: cur.replace.join("\n"), ...(cur.problem ? { problem: cur.problem } : {}) });
    cur.state = "out";
    return;
  }
  cur.problem = cur.problem ?? markerProblem(cur.state, line);
  cur[cur.state].push(source);
}

// 出力から、変更のブロックを取り出す。前後の説明文やコードフェンスは捨てる
function parseEdits(raw) {
  const edits = [];
  const cur = { file: null, state: "out", search: [], replace: [], problem: null };
  for (const source of String(raw ?? "").replace(/\r\n/g, "\n").split("\n")) feed(cur, source, edits);
  return edits;
}

// 空白を除いた変更前が、これより短いときは、空白を無視した一致を使わない（別の場所に当たりやすい）
const MIN_LOOSE_CHARS = 20;

// 空白をすべて除いた文字列と、各文字の元の位置を返す
function squash(value) {
  let squashed = "";
  const origin = [];
  for (let at = 0; at < value.length; at += 1) {
    if (/\s/.test(value[at])) continue;
    squashed += value[at];
    origin.push(at);
  }
  return { squashed, origin };
}

// 空白をすべて無視して探す。モデルは、日本語と英数字の間に空白を足しがちである（#2471）。
// 見つからなければ null。当てた範囲は、元の本文の位置へ戻して返す
function locateIgnoringSpaces(text, search) {
  const want = squash(search).squashed;
  if (want.length < MIN_LOOSE_CHARS) return null;
  const have = squash(text);
  const first = have.squashed.indexOf(want);
  if (first < 0) return null;
  if (have.squashed.indexOf(want, first + 1) >= 0) return { error: "変更前の行が、複数か所に一致する" };
  return { start: have.origin[first], end: have.origin[first + want.length - 1] + 1 };
}

// 変更前の行を、本文の中から1か所だけ探す。完全に一致しなければ、行ごとの前後の空白の違いを許し、
// それでも無ければ、空白をすべて無視して探す
function locate(text, search) {
  const exact = text.indexOf(search);
  if (exact >= 0) {
    return text.indexOf(search, exact + 1) >= 0 ? { error: "変更前の行が、複数か所に一致する" } : { start: exact, end: exact + search.length };
  }
  const lines = text.split("\n");
  const want = search.split("\n").map((line) => line.trim());
  const hits = [];
  for (let i = 0; i + want.length <= lines.length; i += 1) {
    if (want.every((line, k) => lines[i + k].trim() === line)) hits.push(i);
  }
  if (hits.length === 0) return locateIgnoringSpaces(text, search) ?? { error: "変更前の行が、ファイルに見つからない" };
  if (hits.length > 1) return { error: "変更前の行が、複数か所に一致する" };
  const start = lines.slice(0, hits[0]).reduce((sum, line) => sum + line.length + 1, 0);
  const length = lines.slice(hits[0], hits[0] + want.length).reduce((sum, line) => sum + line.length + 1, -1);
  return { start, end: start + length };
}

function applyEdit(text, edit) {
  if (edit.search.trim() === "") return { error: "変更前の行が空（追記だけの変更は受け入れない）" };
  const found = locate(text, edit.search);
  if (found.error) return { error: found.error };
  return { text: text.slice(0, found.start) + edit.replace + text.slice(found.end) };
}

// 変更先のファイルごとに、ブロックをまとめる。対象外・不明なら、失敗を返す
function groupEdits(edits, allowed) {
  const grouped = new Map();
  for (const edit of edits) {
    const target = edit.path ?? (allowed.length === 1 ? allowed[0] : null);
    if (!target) return { failure: { ok: false, stage: "apply", reasons: ["変更するファイルが指定されていない"] } };
    if (!allowed.includes(target) || !isSafeRelativePath(target)) {
      return { failure: { ok: false, stage: "validate", reasons: [`対象外のファイル: ${target}`] } };
    }
    grouped.set(target, [...(grouped.get(target) ?? []), edit]);
  }
  return { grouped };
}

// 変更のブロックを、ファイルへ当てて、gitでdiffを作る。ファイルは必ず元に戻す
function buildPatch(edits, task, workdir, run = git) {
  const grouping = groupEdits(edits, (Array.isArray(task.files) ? task.files : []).map((file) => file.path));
  if (grouping.failure) return grouping.failure;
  const touched = [];
  try {
    for (const [target, list] of grouping.grouped) {
      const file = path.join(workdir, target);
      let text = fs.readFileSync(file, "utf8");
      for (const edit of list) {
        const result = applyEdit(text, edit);
        if (result.error) return { ok: false, stage: "apply", reasons: [`${target}: ${result.error}`] };
        text = result.text;
      }
      fs.writeFileSync(file, text);
      touched.push(target);
    }
    const patchText = run(workdir, ["diff", "--no-color", "-U3", "--", ...touched]);
    if (patchText.trim() === "") return { ok: false, stage: "apply", reasons: ["変更前と変更後が同じで、差分が無い"] };
    return { ok: true, patchText };
  } finally {
    if (touched.length > 0) run(workdir, ["checkout", "--", ...touched]);
  }
}

// モデルが、変更のブロックでなく、diffそのもので答えたときのために、diff部分だけを取り出す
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

// 出力から、適用するdiffを作る。変更のブロックを優先し、無ければ、diffそのものを受け入れる
function patchFromOutput(raw, task, workdir) {
  const edits = parseEdits(raw);
  const broken = edits.flatMap((edit, index) => (edit.problem ? [`ブロック${index + 1}: ${edit.problem}`] : []));
  if (broken.length > 0) return { failure: { stage: "extract", reasons: [...broken, "出力が崩れているため、差分を作らない"] } };
  if (edits.length > 0) {
    const built = buildPatch(edits, task, workdir);
    return built.ok ? { patchText: built.patchText } : { failure: { stage: built.stage, reasons: built.reasons } };
  }
  const diff = extractDiff(raw);
  return diff === "" ? { failure: { stage: "extract", reasons: ["出力に、変更のブロックもdiffも無い"] } } : { patchText: diff };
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


// パッチを適用して検査を動かし、結果を失敗段階つきで返す。作業ツリーは元に戻す
function applyAndTestPatch({ task, workdir, patchText, files, runTest }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "local-llm-"));
  const patchFile = path.join(dir, "patch.diff");
  fs.writeFileSync(patchFile, patchText);
  try {
    try {
      git(workdir, ["apply", "--check", patchFile]);
    } catch (error) {
      const detail = String(error.stderr || error.message).trim();
      return { stage: "apply", reasons: [`パッチを適用できない: ${detail}`] };
    }
    git(workdir, ["apply", patchFile]);
    const { outcome, missing } = testPatched({ task, workdir, files, runTest });
    if (!outcome.passed) {
      return {
        stage: "test",
        patchAccepted: true,
        reasons: [outcome.reason || "テストが失敗しました"],
        testOutput: outcome.output,
      };
    }
    if (missing.length > 0) {
      return {
        stage: "mark",
        patchAccepted: true,
        reasons: missing.map((mark) => `完了の目印が、変更後の対象ファイルに無い: ${mark}`),
        testOutput: outcome.output,
      };
    }
    return { stage: "passed", patchAccepted: true, testPassed: true, patch: patchText };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { applyAndTestPatch, applyEdit, buildPatch, extractDiff, locate, outputTruncated, parseEdits, patchFromOutput };
