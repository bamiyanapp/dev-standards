"use strict";
const test = require("node:test");
const assert = require("node:assert");
const rule = require("../textlint-rules/max-lines");

// issue #537: Markdownの実効行数（コードフェンス・テーブル・空行を除く）が
// 上限を超えたら分割を促す独自ルール。textlint本体を起動せず、
// contextの置き換えで数え方と報告文を固定する。
function run(text, { children = [], options } = {}) {
  const reports = [];
  class RuleError extends Error {}
  const context = {
    Syntax: { Document: "Document", CodeBlock: "CodeBlock", Table: "Table" },
    RuleError,
    report: (node, error) => reports.push(error.message),
    getSource: () => text,
  };
  const handlers = rule(context, options);
  handlers.Document({ type: "Document", loc: { start: { line: 1 }, end: { line: text.split("\n").length } }, children });
  return reports;
}

test("上限以内なら報告しない（既定200行・空行は数えない）", () => {
  assert.deepEqual(run("a\n\n\nb\n"), []);
  assert.deepEqual(run(Array(200).fill("x").join("\n")), []);
});

test("上限を超えたら実効行数と上限を報告する", () => {
  const reports = run("a\nb\nc", { options: { max: 2 } });
  assert.equal(reports.length, 1);
  assert.match(reports[0], /実効行数（コードフェンス・テーブル・空行を除く）が3行/);
  assert.match(reports[0], /上限の2行/);
});

test("コードフェンスとテーブルの行は数えない（入れ子でも除外する）", () => {
  const text = ["intro", "```mermaid", "graph TD", "```", "| a |", "| - |", "end"].join("\n");
  const children = [
    { type: "BlockQuote", loc: { start: { line: 2 }, end: { line: 4 } }, children: [{ type: "CodeBlock", loc: { start: { line: 2 }, end: { line: 4 } } }] },
    { type: "Table", loc: { start: { line: 5 }, end: { line: 6 } } },
  ];
  assert.deepEqual(run(text, { children, options: { max: 2 } }), []);
  assert.equal(run(text, { children, options: { max: 1 } }).length, 1);
});

test("locの無いノードが混ざっても落ちない", () => {
  assert.deepEqual(run("a", { children: [null, { type: "Paragraph" }], options: { max: 1 } }), []);
});
