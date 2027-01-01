"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { validatePatch } = require("./local-llm-shadow.js");

// 軽量LLMのパッチを、PRの前に内容で弾く機械判定（#2684）。
// 検査（テスト・textlint）が通っても、内容が正しいとは限らない。
// 次の3つを、適用とテストの前に、決定的に確かめる。
//   duplicate: 追加した段落・行が、対象ファイル内または関連文書に、すでにある
//   unrelated: 対象ファイル内でも、完了の目印と無関係な大きな変更である
//   no-diff:   実質同じ・空白だけ・完了の目印だけを足した変更である
// 対象外ファイルの判定は、従来どおり local-llm-shadow.js の validatePatch が行う。
// ここで弾いた件は、段階（stage）と理由を記録し、引き継ぎと台帳へ残す。

// これより短い行は、繰り返しが普通にある（閉じ括弧・短い箇条書きなど）ため、重複とみなさない
const MIN_DUPLICATE_LINE_LENGTH = 12;
// 段落の重複は、改行の位置が違っても拾う。短い段落は、偶然の一致がありうるため除く
const MIN_DUPLICATE_PARAGRAPH_LENGTH = 20;
// 目印と無関係な追加がこれだけあれば、定型タスクの範囲を超えた大きな変更とみなす
const MAX_UNRELATED_ADDED_LINES = 30;

function normalizeLine(line) {
  return String(line ?? "").trim().replace(/\s+/g, " ");
}

// 空白だけの行は、実質的な変更に数えない
function substantive(lines) {
  return lines.map(normalizeLine).filter((line) => line !== "");
}

function countBy(lines) {
  const counts = new Map();
  for (const line of lines) counts.set(line, (counts.get(line) ?? 0) + 1);
  return counts;
}

function sameMultiset(left, right) {
  if (left.length !== right.length) return false;
  const counts = countBy(left);
  for (const line of right) {
    const rest = (counts.get(line) ?? 0) - 1;
    if (rest < 0) return false;
    counts.set(line, rest);
  }
  return true;
}

// パッチから、追加行と削除行を取り出す。ヘッダー（+++・---）は数えない
function patchLines(patchText) {
  const added = [];
  const removed = [];
  for (const line of String(patchText ?? "").split("\n")) {
    if (line.startsWith("+") && !line.startsWith("+++")) added.push(line.slice(1));
    else if (line.startsWith("-") && !line.startsWith("---")) removed.push(line.slice(1));
  }
  return { added, removed };
}

// 追加行の段落（空行で区切られた塊）を、正規化して返す
function addedParagraphs(added) {
  const paragraphs = [];
  let current = [];
  const flush = () => {
    // 改行の位置が違っても同じ段落と分かるよう、空白を除いて比べる
    if (current.length > 0) paragraphs.push({ text: current.join("").replace(/ /g, ""), lines: current.length });
    current = [];
  };
  for (const line of added) {
    const normalized = normalizeLine(line);
    if (normalized === "") flush();
    else current.push(normalized);
  }
  flush();
  return paragraphs;
}

function excerpt(text) {
  const value = normalizeLine(text);
  return value.length > 60 ? `${value.slice(0, 60)}…` : value;
}

function noDiffReasons({ added, removed, marks }) {
  const reasons = [];
  if (added.length === 0 && removed.length === 0) {
    reasons.push("実質的な差分が無い: 追加も削除も無い");
    return reasons;
  }
  if (sameMultiset(added, removed)) {
    reasons.push("実質的な差分が無い: 変更前と変更後が、空白の違いを除いて同じである");
    return reasons;
  }
  // 目印だけを足した変更は、課題を解いたことにならない。
  // 目印を含む文を足す・目印を含む行へ書き換える形は、ここでは弾かない
  const markOnly =
    marks.length > 0 &&
    removed.length === 0 &&
    added.length > 0 &&
    added.every((line) => marks.some((mark) => line === normalizeLine(mark)));
  if (markOnly) reasons.push("実質的な差分が無い: 完了の目印だけを足した変更である");
  return reasons;
}

function duplicateReasons({ added, removed, rawAdded, beforeTexts }) {
  const reasons = [];
  const beforeLines = substantive(beforeTexts.flatMap((text) => String(text ?? "").split("\n")));
  const beforeCounts = countBy(beforeLines);
  const addedCounts = countBy(added);
  const removedCounts = countBy(removed);
  for (const [line, addedCount] of addedCounts) {
    if (line.length < MIN_DUPLICATE_LINE_LENGTH) continue;
    const before = beforeCounts.get(line) ?? 0;
    // 移動・書き換えで同じ行が戻る分は、重複に数えない。増えた分だけを弾く
    if (before > 0 && addedCount > (removedCounts.get(line) ?? 0)) {
      reasons.push(`重複追加: すでにある行を足している: ${excerpt(line)}`);
    }
  }
  if (reasons.length > 0) return reasons;
  // 行の切り方が違う段落の重複。段落そのものが、変更前の文書にすでにある場合だけ弾く
  const beforeText = beforeLines.join("").replace(/ /g, "");
  for (const paragraph of addedParagraphs(rawAdded)) {
    // 1行だけの段落は、上の行の判定で済んでいる
    if (paragraph.lines < 2 || paragraph.text.length < MIN_DUPLICATE_PARAGRAPH_LENGTH) continue;
    if (beforeText.includes(paragraph.text) && !removed.join("").replace(/ /g, "").includes(paragraph.text)) {
      reasons.push(`重複追加: すでにある段落を足している: ${excerpt(paragraph.text)}`);
    }
  }
  return reasons;
}

function unrelatedReasons({ added, removed, marks }) {
  if (marks.length === 0) return [];
  const withMark = added.filter((line) => marks.some((mark) => line.includes(mark)));
  const unrelated = added.length - withMark.length;
  // 目印を含む行と、書き換えで消えた行の分は、課題に沿った変更として許す。
  // それを超えて無関係な追加が大きいときだけ弾く（正常な小さな修正は弾かない）
  const allowed = withMark.length + removed.length + MAX_UNRELATED_ADDED_LINES;
  if (unrelated <= allowed) return [];
  return [
    `無関係な大きな変更: 完了の目印を含まない追加が${unrelated}行あり、定型タスクの範囲を超える`,
  ];
}

// パッチの内容判定。{ accepted, stage, reasons } を返す。
// beforeTexts: 変更前の対象ファイルと関連文書の中身。marks: 完了の目印
function checkPatchContent(patchText, { beforeTexts = [], marks = [] } = {}) {
  const raw = patchLines(patchText);
  const added = substantive(raw.added);
  const removed = substantive(raw.removed);
  const cleanMarks = (Array.isArray(marks) ? marks : []).filter(
    (mark) => typeof mark === "string" && mark !== "",
  );
  const checks = [
    ["no-diff", noDiffReasons({ added, removed, marks: cleanMarks })],
    ["duplicate", duplicateReasons({ added, removed, rawAdded: raw.added, beforeTexts })],
    ["unrelated", unrelatedReasons({ added, removed, marks: cleanMarks })],
  ];
  for (const [stage, reasons] of checks) {
    if (reasons.length > 0) return { accepted: false, stage, reasons };
  }
  return { accepted: true, stage: "content", reasons: [] };
}

// 内容判定の比較先。変更前の対象ファイル、関連テスト、
// 同じフォルダの関連文書（Markdown）の中身を集める。読めないものは除く
function collectBeforeTexts(workdir, files, task) {
  const texts = [];
  const read = (file) => {
    try {
      texts.push(fs.readFileSync(path.join(workdir, file), "utf8"));
    } catch {
      // 読めないファイルは、比較先にしない（適用の段階で分かる）
    }
  };
  for (const file of files) read(file);
  for (const item of Array.isArray(task.tests) ? task.tests : []) {
    if (item && typeof item.content === "string") texts.push(item.content);
  }
  for (const file of siblingDocs(workdir, files)) read(file);
  return texts;
}

// 対象ファイルと同じフォルダにある、関連文書（Markdown）のパス
function siblingDocs(workdir, files) {
  const dirs = new Set(files.filter((file) => file.endsWith(".md")).map((file) => path.dirname(file)));
  const docs = [];
  for (const dir of dirs) {
    let names;
    try {
      names = fs.readdirSync(path.join(workdir, dir)).filter((name) => name.endsWith(".md")).sort();
    } catch {
      names = [];
    }
    for (const name of names.slice(0, 50)) {
      const file = dir === "." ? name : `${dir}/${name}`;
      if (!files.includes(file)) docs.push(file);
    }
  }
  return docs;
}

// パッチの検証と内容判定。通れば { checked }、弾けば { failure: { stage, reasons } }
function checkPatch({ task, workdir, patchText }) {
  const checked = validatePatch(patchText, task);
  if (!checked.accepted) return { failure: { stage: "validate", reasons: checked.reasons } };
  const content = checkPatchContent(patchText, {
    beforeTexts: collectBeforeTexts(workdir, checked.files, task),
    marks: task.marks,
  });
  if (!content.accepted) return { failure: { stage: content.stage, reasons: content.reasons } };
  return { checked };
}

module.exports = {
  MAX_UNRELATED_ADDED_LINES,
  checkPatch,
  checkPatchContent,
  collectBeforeTexts,
  patchLines,
};
