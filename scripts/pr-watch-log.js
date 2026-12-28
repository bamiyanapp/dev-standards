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

module.exports = { condenseLog, packLogs };
