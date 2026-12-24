"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const rule = require("../textlint-rules/require-doc-link");

// issue #786: 実在ドキュメントへの参照がコード書式のままリンクになっていない
// ケースを検知する独自ルール。textlint本体を起動せずcontextの置き換えで、
// 対象範囲（docs/形式・同一ディレクトリの裸の名前）と対象外
// （リンク済み・CLAUDE.md/README.md・実在しないパス）を固定する。
// テストはtextlint-rules/配下に置くと--rulesdirの読み込みが壊れるためscripts/配下。
function run(children, filePath) {
  const reports = [];
  class RuleError extends Error {}
  const context = {
    Syntax: { Document: "Document", Code: "Code", Link: "Link" },
    RuleError,
    report: (node, error) => reports.push(error.message),
    getSource: (node) => node.raw ?? `\`${node.value}\``,
    getFilePath: () => filePath,
  };
  rule(context).Document({ type: "Document", children });
  return reports;
}
const code = (value) => ({ type: "Code", value });

test("実在する同一ディレクトリのドキュメントへのコード書式参照を報告する", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "require-doc-link-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "target.md"), "# target\n");
  const reports = run([code("target.md")], path.join(dir, "source.md"));
  assert.equal(reports.length, 1);
  assert.match(reports[0], /"target\.md" は実在するドキュメント/);
  assert.match(reports[0], /\[`target\.md`\]\(target\.md\)/);
});

test("リンク済み・CLAUDE.md・README.md・実在しないパスは報告しない", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "require-doc-link-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "target.md"), "# target\n");
  fs.writeFileSync(path.join(dir, "CLAUDE.md"), "# claude\n");
  fs.writeFileSync(path.join(dir, "README.md"), "# readme\n");
  const linked = { type: "Link", children: [code("target.md")] };
  const reports = run(
    [linked, code("CLAUDE.md"), code("README.md"), code("missing.md"), code("not-a-doc.txt")],
    path.join(dir, "source.md"),
  );
  assert.deepEqual(reports, []);
});

test("ファイルパスが取れない場合は何も報告しない", () => {
  assert.deepEqual(run([code("target.md")], undefined), []);
});

test("二重バックティックのコード書式参照も報告する", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "require-doc-link-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "target.md"), "# target\n");
  const reports = run([{ type: "Code", value: "target.md", raw: "``target.md``" }], path.join(dir, "source.md"));
  assert.equal(reports.length, 1);
  assert.match(reports[0], /"target\.md" は実在するドキュメント/);
});

test("三重以上のバッククォートでも、前後を取り除いて同じ判定をする。バッククォートだけのコードは報告しない", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "require-doc-link-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "target.md"), "# target\n");
  const source = path.join(dir, "source.md");
  const triple = run([{ type: "Code", value: "target.md", raw: "```target.md```" }], source);
  assert.equal(triple.length, 1);
  const onlyTicks = run([{ type: "Code", value: "", raw: "``````" }], source);
  assert.equal(onlyTicks.length, 0);
});
