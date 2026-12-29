"use strict";

// 失敗したCIのログを、Claudeへ渡す前に、ルールだけで絞る（#2532・#2540の案A）。
// 失敗したテスト名・エラーの行と、その前後だけを残し、ログの末尾30行を必ず足す。AIは使わない。
// 要点の行が無いとき・絞っても長くなるときは、従来の末尾（呼び出し側が渡す fallback）をそのまま返す。

const CONTEXT_LINES = 3;
const TAIL_LINES = 30;
const GAP_LINE = "…";

// 失敗の原因を示す行。「Error」は大文字小文字を区別する（AssertionError・TypeError も拾い、「0 errors」のような成功の行は拾わないため）
const KEY_LINE_PATTERNS = [
  /✖/,
  /\bnot ok\b/,
  /Error\b/,
  /\berror:/i,
  /\bFAIL(?:ED)?\b/,
  /##\[error\]/,
  /npm ERR!/,
  /\bExit code\b/,
  /\S:\d+:\d+/,
];

// eslint-disable-next-line no-control-regex -- ANSIエスケープは、制御文字（ESC）で始まるため
const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;

const byteLength = (text) => Buffer.byteLength(text);

// 要点の行の前後を足した範囲を、重なる・隣り合うものはまとめて、行の番号の組で返す
function keepRanges(lines) {
  const ranges = [];
  const add = (from, to) => {
    const last = ranges.at(-1);
    if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to);
    else ranges.push([from, to]);
  };
  lines.forEach((line, index) => {
    if (KEY_LINE_PATTERNS.some((pattern) => pattern.test(line))) {
      add(Math.max(0, index - CONTEXT_LINES), Math.min(lines.length - 1, index + CONTEXT_LINES));
    }
  });
  if (ranges.length === 0) return ranges;
  add(Math.max(0, lines.length - TAIL_LINES), lines.length - 1);
  return ranges;
}

const render = (lines, ranges) =>
  ranges.map(([from, to]) => lines.slice(from, to + 1).join("\n")).join(`\n${GAP_LINE}\n`);

// 上限を超えるときは、先頭側の範囲から削る。末尾の範囲だけでも超えるときは、末尾を残して切る
function fitToLimit(lines, ranges, maxBytes) {
  let kept = ranges;
  let text = render(lines, kept);
  let dropped = false;
  while (byteLength(text) > maxBytes && kept.length > 1) {
    kept = kept.slice(1);
    dropped = true;
    text = render(lines, kept);
  }
  if (dropped) text = `${GAP_LINE}\n${text}`;
  while (byteLength(text) > maxBytes && kept.length > 0) {
    const bytes = Buffer.from(text);
    // 文字の途中で切れた先頭の1文字は、除く
    text = bytes.subarray(bytes.length - maxBytes).toString("utf8").replace(/^�+/, "");
    break;
  }
  return text;
}

// 戻り値: { text, condensed }。condensed が false のときは、text は fallback と同じである
function condenseLog(log, maxBytes, fallback) {
  const lines = String(log).replace(ANSI, "").trimEnd().split("\n");
  const ranges = keepRanges(lines);
  if (ranges.length === 0) return { text: fallback, condensed: false };
  const text = fitToLimit(lines, ranges, maxBytes);
  // 末尾の結果と同じ、または、それより長いときは、絞る意味が無い。従来の末尾の結果をそのまま返す
  if (text === fallback || byteLength(text) > byteLength(fallback)) return { text: fallback, condensed: false };
  return { text, condensed: true };
}

// 失敗した実行ごとのログを、見出しをつけて1つにまとめる。tailLog は、従来の末尾の切り出し（呼び出し側から渡す）
// 戻り値: { log, before, after }。before・after は、元と渡したログのバイト数（Job Summary に出す）
function packLogs(runs, maxBytes, tailLog) {
  const share = Math.floor(maxBytes / Math.max(runs.length, 1));
  let before = 0;
  let after = 0;
  const parts = runs.map((run) => {
    const { text, condensed } = condenseLog(run.log, share, tailLog(run.log, share));
    before += byteLength(run.log);
    after += byteLength(text);
    const note = condensed ? `（失敗ログを絞って渡した。全文は gh run view ${run.id} --log-failed）\n` : "";
    return `=== ${run.name}（実行 ${run.id}）===\n${note}${text}`;
  });
  return { log: parts.join("\n\n"), before, after };
}

// 失敗のログから、関係しそうなファイルの候補を、ルールだけで挙げる（#2553・#2540の案B）。AIは使わない
const MAX_CANDIDATES = 8;
// ファイルの有無の確認は、1回の実行で、この回数までにする（APIの呼び出しを抑える）
const MAX_EXISTS_CHECKS = 24;
// ログは外部の入力のため、実行時間が伸びる正規表現は避け、単語に分けて、1語ずつ確かめる
const SPLIT = /[\s()[\]"'`,;<>]+/;
const PATH_CHARS = /^[\w@./-]+$/;
// path:行 または path:行:列（スタックトレース・ESLintなど）。at ... (path:行:列) も、括弧で分かれて、同じ形になる
const LOCATION = /^([\w@./-]+):\d/;
const TEST_RESULT_LINE = /✖|\bnot ok\b/;
const TEST_SUFFIX = /\.(?:test|spec)(\.[cm]?[jt]sx?)$/;
const RUNNER_ROOT = /^\/home\/runner\/work\/[^/]+\/[^/]+\//;

// 実行環境の絶対パスを外して、リポジトリの相対パスにする。node_modules と、リポジトリの外は、null
function toRepoPath(raw) {
  const path = raw.replace(/^\/{2,}/, "/").replace(RUNNER_ROOT, "").replace(/^\.\//, "");
  const parts = path.split("/");
  if (path.startsWith("/") || parts.includes("..") || parts.includes("node_modules")) return null;
  return path;
}

const hasExtension = (path) => {
  const dot = path.lastIndexOf(".");
  return dot > path.lastIndexOf("/") + 1 && /^[A-Za-z0-9]+$/.test(path.slice(dot + 1));
};

// 1行から、パスらしい語を、出てきた順に取る。テストの結果の行では、行番号の無いテストのファイルも取る
function pathsIn(line) {
  const isTestResult = TEST_RESULT_LINE.test(line);
  const found = [];
  for (const word of line.split(SPLIT)) {
    const token = word.startsWith("file://") ? word.slice("file://".length) : word;
    const location = LOCATION.exec(token)?.[1];
    if (location && hasExtension(location)) found.push(location);
    else if (isTestResult && PATH_CHARS.test(token) && TEST_SUFFIX.test(token)) found.push(token);
  }
  return found;
}

// 戻り値: 出てきた順の、リポジトリの相対パス（最大 max 件）。exists(path) が真のものだけ
function candidateFiles(log, { exists, max = MAX_CANDIDATES }) {
  const raw = [];
  for (const line of String(log).replace(ANSI, "").split("\n")) {
    raw.push(...pathsIn(line));
  }
  const found = [];
  const seen = new Set();
  let checks = 0;
  const consider = (path) => {
    if (found.length >= max || seen.has(path) || checks >= MAX_EXISTS_CHECKS) return;
    seen.add(path);
    checks += 1;
    if (exists(path)) found.push(path);
  };
  for (const item of raw) {
    const path = toRepoPath(item);
    if (!path) continue;
    consider(path);
    // テストのファイルが出たときは、テストの対象も候補にする（存在するときだけ）
    const target = path.replace(TEST_SUFFIX, "$1");
    if (target !== path) consider(target);
  }
  return found;
}

// Claudeへ渡す文に足す節。候補が無いときは、何も足さない
function candidateSection(files) {
  if (files.length === 0) return "";
  const list = files.map((file) => `- ${file}`).join("\n");
  return `\n\n=== 関係しそうなファイル（ログに出たパスから、ルールで挙げた候補。ここに限らず、必要なら他も読むこと）===\n${list}`;
}

module.exports = { candidateFiles, candidateSection, condenseLog, packLogs };
