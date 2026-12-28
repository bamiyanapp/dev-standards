"use strict";

// 文書サイトの表の列の最小幅（site/scripts/generate.js、issue #2524）。
// 表の列が画面の幅まで縮んで縦に潰れないよう、列ごとに最小幅を持たせる。
// site-generate.test.jsは、行数の上限（max-lines）に近いため、別のファイルに置く。

const test = require("node:test");
const assert = require("node:assert/strict");

const { renderGuideMarkdown, tableColumnWidths } = require("../site/scripts/generate.js");

test("表の列の最小幅は、いちばん長いセルの文字数から決め、短い列は狭いまま、長い列は上限までにする", () => {
  const widths = tableColumnWidths(
    ["番号", "内容", "リンク"],
    [["1", "短い文", "[とても長いリンクの表示の文字列がここに入る例のテキスト](a.md)"],
      ["2", "あ".repeat(60), "x"]]);
  assert.equal(widths[0], 4, "短い列は、下限のまま");
  assert.equal(widths[1], 9, "長い列は、上限まで");
  assert.equal(widths[2], 9, "リンクは、表示の文字だけで数え、長ければ上限まで");
  assert.equal(tableColumnWidths(["a"], [[""]])[0], 4, "空のセルでも、下限は守る");
  assert.ok(tableColumnWidths(["列"], [["半角のabcdef"]])[0] < tableColumnWidths(["列"], [["全角のあいうえお"]])[0] + 1);
});

test("表の見出しセルに、列の最小幅を持たせる。行の数が違っても、列の数だけ出す", () => {
  const html = renderGuideMarkdown("| 項目 | 説明 |\n| --- | --- |\n| 短い | " + "あ".repeat(30) + " |\n| 次 |\n", "doc");
  assert.match(html, /<div class="table-wrap"><table><thead><tr><th style="min-width:4em">項目<\/th><th style="min-width:9em">説明<\/th>/);
  assert.equal((html.match(/<th /g) || []).length, 2);
});
