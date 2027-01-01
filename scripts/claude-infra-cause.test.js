"use strict";

// 基盤の失敗の原因（ping の結果）を、短く整える処理の検査（#2662）。claudeコマンドは、差し替えて動かす。

const test = require("node:test");
const assert = require("node:assert/strict");
const { MAX_LENGTH, describeCause, redact, runPing, summarizePing } = require("./claude-infra-cause.js");

const LIMIT_TEXT = "You've hit your individual spend limit · ask your admin to raise it at https://claude.ai/admin-settings/usage";
const pingResult = (result, extra = {}) => JSON.stringify([{ type: "result", subtype: "success", is_error: true, result, ...extra }]);

test("summarizePing: 結果の文面（result）を、先頭の400文字までにして返す", () => {
  const long = "あ".repeat(900);
  const text = summarizePing({ stdout: pingResult(long), stderr: "" });
  assert.ok(text.length <= MAX_LENGTH);
  assert.match(text, /^result: あ+/);
});

test("summarizePing: JSONでない出力は、そのまま（先頭400文字）。stderr も添える", () => {
  const text = summarizePing({ stdout: "Not logged in", stderr: "boom" });
  assert.match(text, /Not logged in/);
  assert.match(text, /\[stderr\] boom/);
});

test("summarizePing: 何も出なかったときは、何も出なかったと書く", () => {
  assert.match(summarizePing({ stdout: "", stderr: "" }), /出力がありません/);
});

test("redact: トークンとメールアドレスを伏せる。本体は、どこにも残らない", () => {
  const token = "sk-ant-oat01-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abc";
  const text = redact(`token=${token} bearer Bearer abc.def-ghi user@example.com`);
  assert.ok(!text.includes("AbCdEfGh"));
  assert.ok(!text.includes("user@example.com"));
  assert.match(text, /\[伏せました\]/);
});

test("summarizePing: 出力にトークンが混ざっても、伏せる", () => {
  const token = "sk-ant-api03-ZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ";
  assert.ok(!summarizePing({ stdout: `error ${token}`, stderr: "" }).includes("ZZZZZZZZ"));
});

test("describeCause: 個人の利用上限は、案内を1行にする（月の切り替えと、管理画面）", () => {
  const hint = describeCause(`result: ${LIMIT_TEXT}`);
  assert.match(hint, /利用上限/);
  assert.match(hint, /月の切り替え|上限を上げる/);
});

test("describeCause: 認証の失敗は、トークンの登録し直しを案内する", () => {
  assert.match(describeCause("result: Invalid bearer token"), /トークン/);
  assert.match(describeCause("result: Not logged in · Please run /login"), /トークン/);
});

test("describeCause: 原因が分からないときは、案内を出さない（空文字）", () => {
  assert.equal(describeCause("result: something else"), "");
  assert.equal(describeCause(""), "");
});

test("runPing: claudeの出力を整えて返す。トークンは、環境変数のまま渡し、出力に出さない", () => {
  let seen;
  const exec = (bin, args, options) => {
    seen = { bin, args, env: options.env };
    return { status: 0, stdout: pingResult(LIMIT_TEXT), stderr: "" };
  };
  const out = runPing({ bin: "/usr/bin/claude", exec, env: { CLAUDE_CODE_OAUTH_TOKEN: "sk-ant-oat01-SECRETSECRETSECRETSECRET" } });
  assert.deepEqual(seen.args, ["-p", "ping", "--max-turns", "1", "--output-format", "json"]);
  assert.match(out.cause, /spend limit/);
  assert.ok(!out.cause.includes("SECRETSECRET"));
  assert.match(out.hint, /利用上限/);
});

test("runPing: claudeが見つからない・実行できないときも、例外にせず、原因を書く", () => {
  assert.match(runPing({ bin: "", exec: () => ({}) }).cause, /claudeコマンドが見つかりません/);
  const failing = () => ({ error: new Error("ETIMEDOUT"), status: null, stdout: "", stderr: "" });
  assert.match(runPing({ bin: "/x/claude", exec: failing }).cause, /ETIMEDOUT|時間切れ/);
});
