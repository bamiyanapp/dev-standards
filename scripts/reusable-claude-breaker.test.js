"use strict";

// サーキットブレーカー（#2223）の、workflowへの組み込みを確かめる。
// workflowのrunを取り出し、ghとnodeを偽物に差し替えて、そのまま動かす（判定そのものは claude-breaker*.test.js）。

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const load = (name) => yaml.load(fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", name), "utf8"));
const pickup = load("reusable-claude-pickup.yml");
const repick = load("reusable-claude-repick.yml");
const stepOf = (job, matcher) => job.steps.find(matcher);
const decide = stepOf(pickup.jobs.gate, (step) => step.id === "decide").run;
const cleanup = stepOf(pickup.jobs.finish, (step) => step.name.startsWith("作業中の印を外し")).run;
const pick = stepOf(repick.jobs.repick, (step) => step.name.startsWith("待機中のイシューを")).run;

const OPEN = '{"open":true,"resumeJst":"2027-01-01 00:00","issue":40}';
const CLOSED = '{"open":false,"resumeJst":"","issue":null}';

// gh は、呼ばれた引数を記録する。読み取りには、環境変数の答えを返す。node は、ブレーカーの判定を、決めた答えで返す
const FAKE_GH = `#!/usr/bin/env bash
echo "$*" >> "$FAKE_LOG"
case "$*" in
  *collaborators*) echo admin ;;
  "api repos/o/r/issues/12") echo '{"state":"open","user":{"login":"owner"},"labels":[{"name":"ready-for-auto"}],"body":""}' ;;
  *pulls?state=all*) echo "$FAKE_PRS" ;;
  *labels=auto-running*) echo 0 ;;
  *"gh api user"*|"api user") echo owner ;;
esac
`;
const FAKE_NODE = `#!/usr/bin/env bash
echo "node $*" >> "$FAKE_LOG"
printf '%s\\n' "$FAKE_BREAKER"
`;

function execute(script, env) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "breaker-wf-"));
  try {
    const at = (name) => path.join(dir, name);
    fs.writeFileSync(at("gh"), FAKE_GH, { mode: 0o755 });
    fs.writeFileSync(at("node"), FAKE_NODE, { mode: 0o755 });
    for (const name of ["summary", "output", "log"]) fs.writeFileSync(at(name), "");
    const { status, stdout, stderr } = spawnSync("bash", ["-c", script], {
      encoding: "utf8",
      env: {
        PATH: `${dir}:${process.env.PATH}`,
        GITHUB_STEP_SUMMARY: at("summary"),
        GITHUB_OUTPUT: at("output"),
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_RUN_ID: "1",
        FAKE_LOG: at("log"),
        FAKE_PRS: "0",
        FAKE_BREAKER: CLOSED,
        REPO: "o/r",
        NUMBER: "12",
        LABEL: "ready-for-auto",
        ...env,
      },
    });
    const read = (name) => fs.readFileSync(at(name), "utf8");
    return { status, stdout, stderr, summary: read("summary"), output: read("output"), log: read("log") };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const gateEnv = { SENDER: "owner", SENDER_TYPE: "User", DAILY_LIMIT: "100", HAS_API_KEY: "true", HAS_OAUTH_TOKEN: "false", SELF_REF: "v1.0.0" };

test("入力: self_ref は任意で空が既定。空でも参照中の版（job.workflow_sha）でブレーカーが有効になる（#2645）", () => {
  for (const workflow of [pickup, repick]) assert.equal(workflow.on.workflow_call.inputs.self_ref.default, "");
  const watch = load("reusable-claude-pr-watch.yml");
  assert.equal(watch.on.workflow_call.inputs.self_ref.default, "");
  assert.equal(watch.on.workflow_call.inputs.self_ref.required, undefined);
  // 1日上限の既定は10件（基盤の失敗時に直列で失敗を量産しない。#2645）
  for (const workflow of [pickup, repick, watch]) assert.equal(workflow.on.workflow_call.inputs.daily_limit.default, "10");
  // スクリプト取得は self_ref の有無で止めず、未指定なら job.workflow_sha を使う
  const checkouts = [pickup, repick, watch].flatMap((w) => Object.values(w.jobs).flatMap((j) => j.steps ?? []))
    .filter((step) => step.with?.repository === "bamiyanapp/dev-standards");
  assert.ok(checkouts.length > 0);
  for (const step of checkouts) {
    assert.match(step.with.ref, /job\.workflow_sha/, step.name);
    assert.doesNotMatch(step.if ?? "", /inputs\.self_ref/, step.name);
  }
  assert.equal(pickup.on.workflow_call.inputs.breaker_threshold.default, "3");
  assert.equal(load("reusable-claude-pr-watch.yml").on.workflow_call.inputs.breaker_threshold.default, "3");
  assert.equal(pickup.jobs.finish.env.EVENT, "${{ needs.claude.outputs.event }}");
  assert.equal(pickup.jobs.claude.outputs.event, "${{ steps.classify.outputs.event }}");
});

test("着手の判定: ブレーカーが開いていれば、着手せず、再開の時刻と記録のイシューを、コメントに書く。ラベルは外さない", () => {
  const result = execute(decide, { ...gateEnv, FAKE_BREAKER: OPEN });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.output, /go=false/);
  assert.match(result.log, /node .*claude-breaker\.js check/);
  assert.match(result.log, /issues\/12\/comments/);
  assert.match(result.log, /2027-01-01 00:00（日本時間）まで/);
  assert.match(result.log, /#40 を閉じてください/);
  assert.doesNotMatch(result.log, /DELETE .*labels/, "ラベルは、残す");
  assert.doesNotMatch(result.log, /labels\[\]=auto-running/, "作業中の印は、付けない");
});

test("着手の判定: ブレーカーが閉じている・判定できない・有効な参照が空なら、これまでどおり、着手する", () => {
  for (const [breaker, selfRef] of [[CLOSED, "v1.0.0"], ["判定できない出力", "v1.0.0"], [OPEN, ""]]) {
    const result = execute(decide, { ...gateEnv, FAKE_BREAKER: breaker, SELF_REF: selfRef });
    assert.equal(result.status, 0, `${breaker}: ${result.stderr}`);
    assert.match(result.output, /go=true/, breaker);
  }
  assert.doesNotMatch(execute(decide, { ...gateEnv, SELF_REF: "" }).log, /claude-breaker\.js/, "self_ref が空なら、呼ばない");
});

test("着手の判定: ブレーカーの確認が失敗しても、着手を止めない（ブレーカーの不具合で、自動処理が止まり続けない）", () => {
  const result = execute(`node() { return 1; }; export -f node\n${decide}`, { ...gateEnv });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.output, /go=true/);
});

test("後片付け: 基盤の失敗（infra）で、PRが無いときは、needs-human を付けず、待機に戻す", () => {
  const result = execute(cleanup, { RESULT: "success", OVER_TURNS: "", MAX_TURNS: "100", EVENT: "infra" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.log, /POST repos\/o\/r\/issues\/12\/labels -f labels\[\]=ready-for-auto/);
  assert.doesNotMatch(result.log, /needs-human/);
  assert.match(result.summary, /待機に戻しました/);
  assert.match(result.log, /DELETE repos\/o\/r\/issues\/12\/labels\/auto-running/, "作業中の印は、外す");
});

test("後片付け: 基盤の失敗でなければ（ok・unknown・空）、これまでどおり、PRが無ければ needs-human を付ける", () => {
  for (const EVENT of ["ok", "unknown", ""]) {
    const result = execute(cleanup, { RESULT: "failure", OVER_TURNS: "", MAX_TURNS: "100", EVENT });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.log, /labels\[\]=needs-human/, EVENT);
    assert.doesNotMatch(result.log, /labels\[\]=ready-for-auto/, EVENT);
  }
});

test("後片付け: 基盤の失敗でも、PRが作られていれば、待機に戻さない（PRの流れを優先する）", () => {
  const result = execute(cleanup, { RESULT: "failure", OVER_TURNS: "", MAX_TURNS: "100", EVENT: "infra", FAKE_PRS: "1" });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.log, /labels\[\]=ready-for-auto|needs-human/);
});

test("拾い直し: ブレーカーが開いていれば、付け直さない（待機のイシューに、触れない）", () => {
  const result = execute(pick, { BOT_TOKEN: "x", DAILY_LIMIT: "100", SELF_REF: "v1.0.0", FAKE_BREAKER: OPEN });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.summary, /付け直さない: サーキットブレーカーが開いています（2027-01-01 00:00 まで。記録: #40）/);
  assert.doesNotMatch(result.log, /DELETE|POST/);
  assert.doesNotMatch(result.log, /issues\?state=open&labels=ready-for-auto/, "候補の一覧も、取らない");
});

test("拾い直し: 有効な参照が空なら、ブレーカーを見ない（通常は job.workflow_sha で埋まる）。呼び出し側の権限は、変えない", () => {
  const result = execute(pick, { BOT_TOKEN: "x", DAILY_LIMIT: "100", SELF_REF: "", FAKE_BREAKER: OPEN });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.log, /claude-breaker\.js/);
  assert.match(result.log, /labels=auto-running/, "ブレーカーの次の判定（作業中のイシュー）へ進む");
});

test("組み込み: 記録は、分類の結果が空でないときだけ。失敗しても、作業中の印を外す工程を止めない", () => {
  const record = stepOf(pickup.jobs.finish, (step) => step.name.startsWith("基盤の呼び出しの結果を記録"));
  assert.match(record.if, /needs\.claude\.outputs\.event != ''/);
  assert.doesNotMatch(record.if, /inputs\.self_ref/);
  assert.equal(record["continue-on-error"], true);
  const order = pickup.jobs.finish.steps.map((step) => step.name);
  assert.ok(order.findIndex((name) => name.startsWith("基盤の呼び出しの結果")) < order.findIndex((name) => name.startsWith("作業中の印を外し")));
  assert.ok(order.findIndex((name) => name.startsWith("作業中の印を外し")) < order.findIndex((name) => name.startsWith("次の待機中のイシューを")), "記録のあとで、連鎖（拾い直し）を起動する");
  // Claudeの作業の中で、分類のスクリプトは、Claudeの実行のあとに取得する（Claudeの作業ツリーに、混ぜない）
  const steps = pickup.jobs.claude.steps;
  const claude = steps.findIndex((step) => step.id === "claude");
  assert.ok(steps.findIndex((step) => step.id === "classify") > claude);
  assert.ok(steps.findIndex((step) => step.with?.path === ".dev-standards-classify") > claude);
});
