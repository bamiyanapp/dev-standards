"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { extractQuestion, isAuthorized, parseResumeCommand } = require("./resumeCommand.js");

test("parseResumeCommand: 先頭の合図だけを拾う", () => {
  assert.deepEqual(parseResumeCommand("回答 2"), { command: "回答", answer: "2" });
  assert.deepEqual(parseResumeCommand("再開"), { command: "再開", answer: "" });
  assert.deepEqual(parseResumeCommand("回答: 90日で消す"), { command: "回答", answer: "90日で消す" });
  assert.equal(parseResumeCommand("これは回答です"), null);
  assert.equal(parseResumeCommand(""), null);
});

test("isAuthorized: 管理者と作成者だけ、Botと対象外は不可", () => {
  const base = { author: "owner", issueAuthor: "owner", permission: "admin", isBot: false, labels: ["needs-human"] };
  assert.equal(isAuthorized(base), true);
  assert.equal(isAuthorized({ ...base, permission: "write" }), true);
  assert.equal(isAuthorized({ ...base, author: "other", permission: "write" }), false);
  assert.equal(isAuthorized({ ...base, isBot: true }), false);
  assert.equal(isAuthorized({ ...base, labels: [] }), false);
});

test("extractQuestion: 質問と番号付きの選択肢を取り出す", () => {
  const body = "## 質問\n\n保存期間は、どれにしますか。\n\n1. 90日で消す\n2. 期限なし\n";
  const result = extractQuestion(body);
  assert.match(result.question, /保存期間/);
  assert.deepEqual(result.choices, [
    { number: 1, text: "90日で消す" },
    { number: 2, text: "期限なし" },
  ]);
  assert.equal(extractQuestion("質問はありません"), null);
});
