"use strict";

// needs-human（人の判断が要る）へ移すときの決まりが、判定する側の読む手順から消えないことを確かめる（dev-standards#2609）。
// 決定済みのイシューが、本文の古い判断待ちの表現だけで needs-human へ戻る事象への対策である。
// 実行: node --test scripts/needs-human-rule.test.js

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const claudeMd = read("CLAUDE.md");
const skill = read(".claude/skills/operation-modes/SKILL.md");
// ready-for-auto を付ける前の確認の一覧は、協業モードの詳細の文書へ移っている
const collaboration = read("docs/ai-ops/auto-pickup/operation-modes-collaboration.md");
const stateDoc = read("docs/ai-ops/auto-pickup/needs-human-transition.md");

test("決定節のあるイシューは、古い判断待ちの表現だけで needs-human へ戻さない（CLAUDE.md・Skill・状態の文書）", () => {
  assert.match(claudeMd, /「決定（日付）」節.{0,60}優先.{0,80}表現だけを根拠に.{0,40}戻さない/);
  assert.match(skill, /「決定（日付）」節.{0,60}表現だけを根拠に/);
  assert.match(stateDoc, /「決定（日付）」節.{0,80}節を優先する.{0,60}移さない/);
});

test("needs-human へ移すときは、理由のコメントが必須である（CLAUDE.md・Skill・状態の文書）", () => {
  for (const text of [claudeMd, skill, stateDoc]) {
    assert.match(text, /理由の無いラベルだけの変更(はしない|は、しない)/);
  }
});

test("基盤の失敗は、needs-human にせず、ブレーカーに記録する", () => {
  assert.match(collaboration, /基盤の失敗（利用枠・認証・障害）は、`needs-human`にせず/);
  assert.match(stateDoc, /基盤（利用枠・認証・障害）の失敗.{0,20}`needs-human`にしない/);
});
