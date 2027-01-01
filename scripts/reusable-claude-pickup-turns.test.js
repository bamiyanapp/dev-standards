"use strict";

// ターンの上限を超えただけでは失敗にせず、超過の事実を残すことを確かめる（dev-standards#2135）。
// reusable-claude-pickup.ymlのrunを取り出し、ghを偽物に差し替えて、そのまま動かす。

const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const yaml = require("js-yaml");

const file = path.join(__dirname, "..", ".github", "workflows", "reusable-claude-pickup.yml");
const workflow = yaml.load(fs.readFileSync(file, "utf8"));
const { claude, finish } = workflow.jobs;
const claudeStep = claude.steps.find((step) => step.uses?.startsWith("anthropics/claude-code-action@"));
const judgeStep = claude.steps.find((step) => step.id === "judge");

const FAKE_GH = `#!/usr/bin/env bash
case "$*" in
  *pulls?state=all*) echo "$FAKE_PRS" ;;
  *pulls?state=open*) echo "sha" ;;
  *actions/runs?head_sha*) echo "$FAKE_RED" ;;
  *) echo "$*" >> "$FAKE_LOG" ;;
esac
`;

function runScript(script, env) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pickup-turns-"));
  try {
    const at = (name) => path.join(dir, name);
    fs.writeFileSync(at("gh"), FAKE_GH, { mode: 0o755 });
    for (const name of ["output", "summary", "log"]) fs.writeFileSync(at(name), "");
    if (env.messages) fs.writeFileSync(at("claude-execution-output.json"), JSON.stringify(env.messages));
    const { messages, ...rest } = env;
    const result = spawnSync("bash", ["-c", script], {
      encoding: "utf8",
      env: {
        PATH: `${dir}:${process.env.PATH}`,
        RUNNER_TEMP: dir,
        GITHUB_OUTPUT: at("output"),
        GITHUB_STEP_SUMMARY: at("summary"),
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_RUN_ID: "1",
        FAKE_LOG: at("log"),
        ...rest,
        ...(messages && rest.EXECUTION_FILE === undefined ? { EXECUTION_FILE: at("claude-execution-output.json") } : {}),
      },
    });
    const read = (name) => fs.readFileSync(at(name), "utf8");
    return { status: result.status, stdout: result.stdout, output: read("output"), summary: read("summary"), log: read("log") };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const judge = (env) => runScript(judgeStep.run, { OUTCOME: "failure", MAX_TURNS: "100", ...env });
const result = (over) => [{ type: "system" }, { type: "result", subtype: "success", is_error: false, num_turns: 115, ...over }];

test("ターンの上限の既定は、100である", () => {
  assert.equal(workflow.on.workflow_call.inputs.max_turns.default, "100");
});

test("Claudeのstepの失敗は、次の判定のstepが受け取り、超過を後片付けへ渡す", () => {
  assert.equal(claudeStep.id, "claude");
  assert.equal(claudeStep["continue-on-error"], true);
  // 判定のstepは、Claudeのstepのあとに続く。間に入れてよいのは、結果の分類（サーキットブレーカー・#2223）のstepだけである
  const between = claude.steps.slice(claude.steps.indexOf(claudeStep) + 1, claude.steps.indexOf(judgeStep));
  assert.ok(claude.steps.indexOf(judgeStep) > claude.steps.indexOf(claudeStep));
  // 基盤の失敗の原因を調べる手順（#2662）も、間に入る。失敗したときだけ動く
  assert.ok(between.every((step) => step.name.includes("分類") || step.name.includes("基盤の失敗の原因")), between.map((step) => step.name).join(" / "));
  assert.equal(judgeStep.env.OUTCOME, "${{ steps.claude.outcome }}");
  assert.equal(claude.outputs.over_turns, "${{ steps.judge.outputs.over_turns }}");
  assert.equal(finish.env.OVER_TURNS, "${{ needs.claude.outputs.over_turns }}");
});

test("判定: 成功は、そのまま成功にする", () => {
  const { status, output } = judge({ OUTCOME: "success", messages: result({ num_turns: 10 }) });
  assert.deepEqual({ status, output }, { status: 0, output: "" });
});

test("判定: 作業の終了後の超過と、上限での打ち切りは、注意にして、Job Summaryに残す", () => {
  for (const messages of [result(), result({ subtype: "error_max_turns", is_error: true, num_turns: 101 })]) {
    const { status, stdout, output, summary } = judge({ messages });
    const turns = messages[1].num_turns;
    assert.equal(status, 0);
    assert.equal(output, `over_turns=${turns}\n`);
    assert.match(stdout, /^::warning /m);
    assert.match(summary, new RegExp(`${turns}ターン`));
  }
});

test("判定: 記録のパスが渡らなくても、既定の場所から読む", () => {
  assert.equal(judge({ messages: result(), EXECUTION_FILE: "" }).output, "over_turns=115\n");
});

test("判定: 超過ではない失敗は、失敗のままにする", () => {
  for (const messages of [
    result({ num_turns: 100 }),
    result({ is_error: true }),
    result({ subtype: "error_during_execution", is_error: true }),
    [{ type: "system" }],
    undefined,
  ]) {
    const { status, output } = judge({ messages });
    assert.notEqual(status, 0, JSON.stringify(messages));
    assert.equal(output, "");
  }
});

const cleanup = (env) =>
  runScript(finish.steps.find((step) => step.name.startsWith("作業中の印を外し")).run, { REPO: "o/r", NUMBER: "1", LABEL: "ready-for-auto", RESULT: "success", OVER_TURNS: "", MAX_TURNS: "100", FAKE_PRS: "1", FAKE_RED: "0", ...env });

test("後片付け: 超過しても、PRがあれば成功し、超過をコメントとJob Summaryに残す", () => {
  const { status, log, summary } = cleanup({ OVER_TURNS: "115" });
  assert.equal(status, 0);
  assert.match(log, /ターンの上限を超えましたが、PRは作られています/);
  assert.match(log, /115ターン/);
  assert.doesNotMatch(log, /needs-human/);
  assert.match(summary, /115ターン/);
});

test("後片付け: 超過が無ければ、超過のコメントをしない", () => {
  const { status, log } = cleanup({});
  assert.equal(status, 0);
  assert.doesNotMatch(log, /ターンの上限/);
});

test("後片付け: 超過して、CIが失敗したままなら、needs-humanも付ける", () => {
  const { status, log } = cleanup({ OVER_TURNS: "115", FAKE_RED: "2" });
  assert.equal(status, 0);
  assert.match(log, /needs-human/);
  assert.match(log, /ターンの上限を超えましたが/);
});

test("後片付け: 超過して、PRが無ければ、needs-humanを付け、理由に超過を書く", () => {
  const { status, log } = cleanup({ OVER_TURNS: "115", FAKE_PRS: "0" });
  assert.equal(status, 0);
  assert.match(log, /needs-human/);
  assert.match(log, /PRが作られませんでした（作業の結果: ターンの上限を超過（115ターン/);
});
