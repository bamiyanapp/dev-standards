"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { checkRepo, countItems } = require("./check-inception-deck.js");

function repoWith(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "deck-"));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
  }
  return dir;
}

const FULL = "なぜここにいる エレベーターピッチ パッケージデザイン やらないこと ご近所 解決案 夜も眠れなくなる 期間を見極める トレードオフ 何がどれだけ必要";

test("countItems: 項目の語を数える", () => {
  assert.equal(countItems(FULL), 10);
  assert.equal(countItems("関係ない文書"), 0);
});

test("checkRepo: ある・ない・項目不足を判定する", () => {
  assert.equal(checkRepo(repoWith({ "docs/inception-deck.md": FULL })).present, true);
  assert.equal(checkRepo(repoWith({ "README.md": FULL })).present, true);
  assert.equal(checkRepo(repoWith({ "README.md": "説明だけ" })).present, false);
  const few = checkRepo(repoWith({ "docs/inception-deck.md": "なぜここにいる エレベーターピッチ" }));
  assert.equal(few.present, false);
  assert.equal(few.count, 2);
});
