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

// ---- 公開リポジトリの一覧（#2274）。固定のデータで、判定と表示を確かめる ----

const { listPublicRepos, checkRemote, summarize, formatLine } = require("./check-inception-deck.js");

const APPS = {
  apps: [
    { repoUrl: "https://github.com/bamiyanapp/karuta" },
    { repoUrl: "https://github.com/uchi-stock/bird-finder" },
    { repoUrl: "https://github.com/bamiyanapp/karuta" },
    { repoUrl: "" },
    { name: "リンクなし" },
    { repoUrl: "https://example.com/not-github" },
    { repoUrl: "https://github.com/bamiyanapp/dev-standards" },
  ],
};

// 取得する関数の代わり。repoとパスの組み合わせごとに、本文を返す
function fakeFetch(table) {
  return async (repo, file) => table[`${repo}:${file}`] ?? null;
}

test("listPublicRepos: apps.jsonから、GitHubのリポジトリ名を、重複なしで取り出す", () => {
  assert.deepEqual(listPublicRepos(APPS), [
    "bamiyanapp/karuta",
    "uchi-stock/bird-finder",
    "bamiyanapp/dev-standards",
  ]);
  assert.deepEqual(listPublicRepos({ apps: [] }), []);
});

test("checkRemote: docs/inception-deck.mdに10項目があれば、ある", async () => {
  const fetchText = fakeFetch({ "a/b:docs/inception-deck.md": FULL });
  const r = await checkRemote("a/b", fetchText);
  assert.equal(r.present, true);
  assert.equal(r.file, "docs/inception-deck.md");
  assert.equal(r.count, 10);
});

test("checkRemote: READMEに10項目があれば、ある", async () => {
  const r = await checkRemote("a/b", fakeFetch({ "a/b:README.md": FULL }));
  assert.equal(r.present, true);
  assert.equal(r.file, "README.md");
});

test("checkRemote: 項目が足りない・文書が無いときは、ない", async () => {
  const few = await checkRemote("a/b", fakeFetch({ "a/b:docs/inception-deck.md": "なぜここにいる" }));
  assert.equal(few.present, false);
  assert.equal(few.count, 1);
  assert.equal(few.file, "docs/inception-deck.md");
  // READMEの項目が足りないときは、手元の判定（checkRepo）と同じく、文書なしと同じ扱いにする
  const readmeFew = await checkRemote("a/b", fakeFetch({ "a/b:README.md": "なぜここにいる" }));
  assert.deepEqual(readmeFew, { repo: "a/b", present: false, file: null, count: 0 });
  const none = await checkRemote("a/b", fakeFetch({}));
  assert.deepEqual(none, { repo: "a/b", present: false, file: null, count: 0 });
});

test("checkRemote: 取得に失敗したリポジトリは、ないと数えず、不明にする", async () => {
  const failing = async () => {
    throw new Error("HTTP 500");
  };
  const r = await checkRemote("a/b", failing);
  assert.equal(r.unknown, "HTTP 500");
  assert.equal(r.present, false);
});

test("summarize: あり・なし・不明の件数を数える", () => {
  const results = [
    { repo: "a/1", present: true },
    { repo: "a/2", present: false },
    { repo: "a/3", present: false },
    { repo: "a/4", present: false, unknown: "HTTP 500" },
  ];
  assert.deepEqual(summarize(results), { present: 1, absent: 2, unknown: 1, total: 4 });
  assert.equal(summarize([]).total, 0);
});

test("formatLine: 1行の表示に、リポジトリ名・有無・項目数・ファイルが出る", () => {
  assert.equal(
    formatLine({ repo: "a/b", present: true, file: "README.md", count: 10 }),
    "a/b: ある（10/10項目、README.md）"
  );
  assert.equal(formatLine({ repo: "a/b", present: false, file: null, count: 0 }), "a/b: ない（0/10項目）");
  assert.equal(formatLine({ repo: "a/b", present: false, unknown: "HTTP 500" }), "a/b: 不明（HTTP 500）");
});
