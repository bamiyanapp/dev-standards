"use strict";

// サーキットブレーカーの記録・確認（GitHubの代わりに、メモリ上のイシューを使う）。判定そのものは claude-breaker.test.js

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { LABEL, createBreaker, parseState, renderBody } = require("./claude-breaker.js");

const INFRA = { type: "result", subtype: "success", is_error: true, duration_ms: 477, num_turns: 1, total_cost_usd: 0, modelUsage: {} };
const WORK_FAILED = { ...INFRA, num_turns: 31, total_cost_usd: 1.2, modelUsage: { "claude-opus-5-6": { inputTokens: 10 } } };
const at = (iso) => new Date(iso);
const NOW = at("2026-12-25T02:00:00Z");
const OPENED = { fails: 3, resumeAt: "2026-12-31T15:00:00.000Z", firstFailAt: "2026-12-25T02:00:00.000Z", lastFailAt: "2026-12-25T02:06:00.000Z" };
const COUNTING = { fails: 2, resumeAt: null, firstFailAt: "2026-12-25T02:00:00.000Z", lastFailAt: "2026-12-25T02:03:00.000Z" };

// gh の引数（["api", "-X", メソッド, パス, "--silent", "-f", "キー=値", ...]）を読む
function parseArgs(args) {
  let rest = args.slice(1);
  let method = "GET";
  if (rest[0] === "-X") {
    method = rest[1];
    rest = rest.slice(2);
  }
  const [rawPath, ...tail] = rest;
  const fields = { labels: [] };
  tail.forEach((arg, index) => {
    if (tail[index - 1] !== "-f") return;
    const [key, ...value] = arg.split("=");
    if (key === "labels[]") fields.labels.push(value.join("="));
    else fields[key] = value.join("=");
  });
  const number = Number(/issues\/(\d+)/.exec(rawPath)?.[1]);
  const route = `${method} ${rawPath.replace("repos/o/r/", "").split("?")[0].replace(/issues\/\d+/, "issues/N")}`;
  return { route, number, fields };
}

function fakeGh({ issues = [], failOn = [] } = {}) {
  const store = issues.map((issue) => ({ labels: [], state: "open", user: { login: "bamiyanapp" }, comments: [], assignees: [], ...issue }));
  const calls = [];
  const labels = [];
  let next = 500;
  const find = (number) => store.find((issue) => issue.number === number) ?? { number, user: { login: "bamiyanapp" }, comments: [], assignees: [] };
  const routes = {
    "GET issues": () => store.filter((issue) => issue.state === "open" && issue.labels.includes(LABEL)),
    "GET issues/N": ({ number }) => find(number),
    "POST issues": ({ fields }) => {
      next += 1;
      store.push({ number: next, title: fields.title, body: fields.body, labels: fields.labels, state: "open", user: { login: "github-actions[bot]" }, comments: [], assignees: [] });
      return { number: next };
    },
    "PATCH issues/N": ({ number, fields }) => Object.assign(find(number), fields.body === undefined ? {} : { body: fields.body }, fields.state ? { state: fields.state } : {}),
    "POST issues/N/comments": ({ number, fields }) => find(number).comments.push(fields.body),
    "POST issues/N/assignees": ({ number, fields }) => find(number).assignees.push(fields["assignees[]"]),
    "POST labels": ({ fields }) => labels.push(fields.name),
  };
  const gh = (args) => {
    calls.push(args);
    const request = parseArgs(args);
    if (failOn.includes(request.route)) throw Object.assign(new Error(`gh: ${request.route}`), { stderr: "HTTP 403" });
    const handler = routes[request.route];
    if (!handler) throw new Error(`想定外の呼び出し: ${request.route}`);
    const value = handler(request);
    return typeof value === "object" ? JSON.stringify(value) : "";
  };
  return { gh, store, calls, labels };
}

const envOf = (extra = {}) => ({ REPO: "o/r", RUN_URL: "https://example.test/run/1", THRESHOLD: "3", ...extra });
const tracking = (store) => store.filter((issue) => issue.labels.includes(LABEL));
const writes = (calls) => calls.filter((args) => args.includes("POST") || args.includes("PATCH"));

test("record: 1回目の失敗で、記録のイシューを作り、失敗した作業に状況を書く。止めない", () => {
  const { gh, store, labels } = fakeGh({ issues: [{ number: 7, labels: ["auto-running"] }] });
  const result = createBreaker(envOf({ EVENT: "infra", TARGET: "7" }), gh, NOW).record();
  assert.equal(result.opened, false);
  assert.deepEqual(labels, [LABEL], "ラベルを用意する");
  const [issue] = tracking(store);
  assert.equal(issue.title, "自動処理が止まっています（基盤の失敗が続きました）");
  assert.equal(parseState(issue.body).fails, 1);
  assert.match(issue.body, /失敗を記録中/);
  assert.equal(issue.comments.length, 0, "止めるまでは、記録のイシューに書かない");
  const [note] = store.find((entry) => entry.number === 7).comments;
  assert.match(note, /連続 1 回目/);
  assert.match(note, /人の判断は、要りません/);
  assert.doesNotMatch(note, /止めました/);
});

test("record: 2回目で更新し、3回目で開く。開いたとき、記録に書き、投稿者を担当にし、作業へ知らせる", () => {
  const { gh, store } = fakeGh({ issues: [{ number: 7, labels: ["auto-running"] }] });
  const run = (time) => createBreaker(envOf({ EVENT: "infra", TARGET: "7" }), gh, at(time)).record();
  run("2026-12-25T02:00:00Z");
  run("2026-12-25T02:03:00Z");
  assert.equal(tracking(store).length, 1, "同じイシューを更新する");
  assert.equal(parseState(tracking(store)[0].body).fails, 2);
  assert.equal(run("2026-12-25T02:06:00Z").opened, true);
  const [issue] = tracking(store);
  assert.equal(parseState(issue.body).resumeAt, "2026-12-31T15:00:00.000Z");
  assert.match(issue.body, /状態: 止まっています/);
  assert.equal(issue.comments.length, 1);
  assert.match(issue.comments[0], /2027-01-01 00:00（日本時間）まで/);
  assert.match(issue.comments[0], /このイシューを閉じてください/);
  assert.deepEqual(issue.assignees, ["bamiyanapp"]);
  const last = store.find((entry) => entry.number === 7).comments.at(-1);
  assert.match(last, /連続 3 回の失敗のため/);
  assert.match(last, new RegExp(`#${issue.number} を閉じてください`));
});

test("record: すでに止めている間の失敗は、記録だけ更新し、新しい知らせを重ねない", () => {
  const { gh, store } = fakeGh({ issues: [{ number: 40, labels: [LABEL], body: renderBody(OPENED, NOW, 3) }, { number: 7 }] });
  const result = createBreaker(envOf({ EVENT: "infra", TARGET: "7" }), gh, at("2026-12-26T00:00:00Z")).record();
  assert.equal(result.opened, false);
  assert.equal(parseState(store[0].body).fails, 4);
  assert.equal(parseState(store[0].body).resumeAt, OPENED.resumeAt, "再開の時刻は、延ばさない");
  assert.equal(store[0].comments.length, 0);
  assert.match(store[1].comments[0], /すでに止めています/);
});

test("record: 成功で、記録のイシューを閉じる。記録が無いときは、何も書かない", () => {
  const { gh, store } = fakeGh({ issues: [{ number: 40, labels: [LABEL], body: renderBody(COUNTING, NOW, 3) }] });
  createBreaker(envOf({ EVENT: "ok" }), gh, NOW).record();
  assert.equal(store[0].state, "closed");
  assert.match(store[0].comments[0], /失敗の記録を閉じました/);

  const none = fakeGh();
  createBreaker(envOf({ EVENT: "ok" }), none.gh, NOW).record();
  assert.deepEqual(writes(none.calls), []);
});

test("record: 判断できない結果（unknown）は、記録を変えない", () => {
  const body = renderBody(COUNTING, NOW, 3);
  const { gh, store, calls } = fakeGh({ issues: [{ number: 40, labels: [LABEL], body }] });
  createBreaker(envOf({ EVENT: "unknown", TARGET: "7" }), gh, NOW).record();
  assert.equal(store[0].body, body);
  assert.equal(store[0].state, "open");
  assert.deepEqual(writes(calls), []);
});

test("record: EVENT が不正なら、失敗する（誤って、記録を変えない）", () => {
  const { gh, calls } = fakeGh();
  for (const event of [undefined, "", "fail", "INFRA"]) {
    assert.throws(() => createBreaker(envOf({ EVENT: event }), gh, NOW).record(), /EVENT/);
  }
  assert.equal(calls.length, 0);
});

test("record: 再開の時刻を過ぎた記録の上で、失敗しても、1回目として数える（開かない）", () => {
  const stale = { ...OPENED, fails: 5 };
  const { gh, store } = fakeGh({ issues: [{ number: 40, labels: [LABEL], body: renderBody(stale, NOW, 3) }, { number: 7 }] });
  const result = createBreaker(envOf({ EVENT: "infra", TARGET: "7" }), gh, at("2027-01-02T00:00:00Z")).record();
  assert.equal(result.opened, false);
  assert.deepEqual([parseState(store[0].body).fails, parseState(store[0].body).resumeAt], [1, null]);
});

test("record: 閾値は、THRESHOLD で変えられる。不正な値は、3にする", () => {
  const run = (threshold) => {
    const { gh } = fakeGh({ issues: [{ number: 7 }] });
    const breaker = createBreaker(envOf({ EVENT: "infra", TARGET: "7", THRESHOLD: threshold }), gh, NOW);
    return [breaker.record().opened, breaker.record().opened, breaker.record().opened];
  };
  assert.deepEqual(run("2"), [false, true, false]);
  assert.deepEqual(run("1"), [true, false, false]);
  for (const bad of ["0", "-1", "abc", "", "1.5", undefined]) assert.deepEqual(run(bad), [false, false, true], String(bad));
});

test("record: 投稿者がボットのときは、担当にしない。知らせに失敗しても、止める", () => {
  const bot = fakeGh({ issues: [{ number: 7, user: { login: "claude[bot]" } }] });
  createBreaker(envOf({ EVENT: "infra", TARGET: "7", THRESHOLD: "1" }), bot.gh, NOW).record();
  assert.deepEqual(tracking(bot.store)[0].assignees, []);

  const denied = fakeGh({ issues: [{ number: 7 }], failOn: ["POST issues/N/assignees", "POST issues/N/comments"] });
  const result = createBreaker(envOf({ EVENT: "infra", TARGET: "7", THRESHOLD: "1" }), denied.gh, NOW).record();
  assert.equal(result.opened, true);
  assert.equal(parseState(tracking(denied.store)[0].body).resumeAt, "2026-12-31T15:00:00.000Z");
});

test("status: 止めている間だけ open。記録中・記録なし・人が閉じた・ラベル違い・PRは、止めない", () => {
  const status = (issues) => createBreaker(envOf(), fakeGh({ issues }).gh, NOW).status();
  const body = renderBody(OPENED, NOW, 3);
  const stopped = status([{ number: 40, labels: [LABEL], body }]);
  assert.deepEqual([stopped.open, stopped.issue, stopped.resumeJst], [true, 40, "2027-01-01 00:00"]);
  assert.equal(status([{ number: 40, labels: [LABEL], body: renderBody(COUNTING, NOW, 3) }]).open, false);
  assert.equal(status([]).open, false);
  assert.equal(status([{ number: 40, labels: [LABEL], state: "closed", body }]).open, false, "人が閉じたら、再開する");
  assert.equal(status([{ number: 41, labels: ["bug"], body }]).open, false);
  assert.equal(status([{ number: 42, labels: [LABEL], pull_request: {}, body }]).open, false);
});

test("status: 本文の目印が壊れていたら、止めない（これまでどおり、動かす）", () => {
  for (const body of ["<!-- claude-breaker:{ -->", null, "", "目印なし"]) {
    assert.equal(createBreaker(envOf(), fakeGh({ issues: [{ number: 40, labels: [LABEL], body }] }).gh, NOW).status().open, false, String(body));
  }
});

test("check: 再開の時刻を過ぎた記録は、閉じる。書き込めなくても、判定は返す", () => {
  const after = at("2027-01-01T00:00:00Z");
  const body = renderBody(OPENED, NOW, 3);
  const closing = fakeGh({ issues: [{ number: 40, labels: [LABEL], body }] });
  assert.equal(createBreaker(envOf(), closing.gh, after).check().open, false);
  assert.equal(closing.store[0].state, "closed");
  assert.match(closing.store[0].comments[0], /再開の時刻になった/);

  const readOnly = fakeGh({ issues: [{ number: 40, labels: [LABEL], body }], failOn: ["POST issues/N/comments", "PATCH issues/N"] });
  assert.equal(createBreaker(envOf(), readOnly.gh, after).check().open, false);
  assert.equal(readOnly.store[0].state, "open", "閉じられなくても、判定は、再開");
});

test("check: 出力に open・resume_jst・issue を書く", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "breaker-")), "output");
  fs.writeFileSync(file, "");
  const { gh } = fakeGh({ issues: [{ number: 40, labels: [LABEL], body: renderBody(OPENED, NOW, 3) }] });
  createBreaker(envOf({ GITHUB_OUTPUT: file }), gh, NOW).check();
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /open<<EOF_[0-9a-f-]+\ntrue\n/);
  assert.match(text, /resume_jst<<EOF_[0-9a-f-]+\n2027-01-01 00:00\n/);
  assert.match(text, /issue<<EOF_[0-9a-f-]+\n40\n/);
});

test("classify: 実行の記録のファイルから、結果を分類して出力する。読めないときは unknown", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "breaker-"));
  const write = (name, content) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
    return file;
  };
  const output = write("output", "");
  const run = (file, outcome) => createBreaker({ ...envOf(), EXECUTION_FILE: file, OUTCOME: outcome, GITHUB_OUTPUT: output }, () => "", NOW).classify();
  assert.equal(run(write("infra.json", [{ type: "system" }, INFRA]), "failure"), "infra");
  assert.equal(run(write("work.json", [WORK_FAILED]), "failure"), "ok");
  assert.equal(run(write("ok.json", [{ ...WORK_FAILED, is_error: false }]), "success"), "ok");
  assert.equal(run(write("broken.json", "{"), "failure"), "unknown");
  assert.equal(run(path.join(dir, "none.json"), "failure"), "unknown");
  assert.equal(run(undefined, "failure"), "unknown");
  assert.equal(run(write("cancelled.json", [INFRA]), "cancelled"), "unknown");
  assert.match(fs.readFileSync(output, "utf8"), /event<<EOF_[0-9a-f-]+\ninfra\n/);
});

// ---- 原因（ping の結果）の記録（#2662） ----

const CAUSE = "result: You've hit your individual spend limit · ask your admin to raise it at https://claude.ai/admin-settings/usage / subtype: success / is_error: true";
const HINT = "個人の利用上限に達しています。Claude の管理画面で上限を上げるか、月の切り替えを待ってください。";

test("record: 基盤の失敗に原因があれば、記録の本文と、失敗した作業のコメントに書く（#2662）", () => {
  const { gh, store } = fakeGh({ issues: [{ number: 7, labels: ["auto-running"] }] });
  createBreaker(envOf({ EVENT: "infra", TARGET: "7", CAUSE, HINT }), gh, NOW).record();
  const [issue] = tracking(store);
  assert.match(issue.body, /原因（同じ認証で ping を試した結果）/);
  assert.match(issue.body, /individual spend limit/);
  assert.match(issue.body, /個人の利用上限に達しています/);
  const [note] = store.find((entry) => entry.number === 7).comments;
  assert.match(note, /原因: .*individual spend limit/);
  assert.match(note, /個人の利用上限に達しています/);
});

test("record: 原因が無いときは、これまでどおり（原因の欄を出さない）（#2662）", () => {
  const { gh, store } = fakeGh({ issues: [{ number: 7, labels: ["auto-running"] }] });
  createBreaker(envOf({ EVENT: "infra", TARGET: "7" }), gh, NOW).record();
  assert.doesNotMatch(tracking(store)[0].body, /原因（同じ認証で ping/);
  assert.doesNotMatch(store.find((entry) => entry.number === 7).comments[0], /原因:/);
});

test("record: 原因は、400文字までに切り、トークンは伏せる（記録は公開される）（#2662）", () => {
  const { gh, store } = fakeGh({ issues: [{ number: 7, labels: ["auto-running"] }] });
  const secret = "sk-ant-oat01-SECRETSECRETSECRETSECRETSECRET";
  createBreaker(envOf({ EVENT: "infra", TARGET: "7", CAUSE: `${secret} ${"あ".repeat(900)}` }), gh, NOW).record();
  const body = tracking(store)[0].body;
  assert.doesNotMatch(body, /SECRETSECRET/);
  assert.ok(!body.includes("あ".repeat(401)));
});

test("record: 開いているとき（3回目）は、停止の記録に、原因を書く。成功したら、原因ごと消える（#2662）", () => {
  const { gh, store } = fakeGh({ issues: [{ number: 7, labels: ["auto-running"] }] });
  const run = (time, extra) => createBreaker(envOf({ TARGET: "7", ...extra }), gh, at(time)).record();
  run("2026-12-25T02:00:00Z", { EVENT: "infra", CAUSE, HINT });
  run("2026-12-25T02:03:00Z", { EVENT: "infra", CAUSE, HINT });
  run("2026-12-25T02:06:00Z", { EVENT: "infra", CAUSE, HINT });
  const [issue] = tracking(store);
  assert.match(issue.body, /状態: 止まっています/);
  assert.match(issue.body, /individual spend limit/);
  run("2026-12-25T02:10:00Z", { EVENT: "ok" });
  assert.equal(store.find((entry) => entry.number === issue.number).state, "closed");
});
