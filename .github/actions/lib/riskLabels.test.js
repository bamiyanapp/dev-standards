"use strict";

// 依存更新PRの risk: ラベルの付け替え（dev-standards#2284）。

const test = require("node:test");
const assert = require("node:assert/strict");
const { LABELS, levelOf, planRiskLabelSync, syncRiskLabels } = require("./riskLabels");

const [HIGH, MEDIUM, URGENT] = [LABELS.high.name, LABELS.medium.name, LABELS.urgent.name];
const lv = (level) => (level === undefined ? undefined : { level });
const plan = (current, apply, stale) => planRiskLabelSync(current, { riskResult: lv(apply), staleRiskResult: lv(stale) });

test("適用リスクがHighからMediumに変わると、risk: highが外れ、risk: mediumが付く", () => {
  assert.deepEqual(plan([HIGH], "medium", "low"), { remove: [HIGH], add: [MEDIUM] });
});

test("適用リスクがLowに下がると、risk: highとrisk: mediumが、どちらも外れる", () => {
  assert.deepEqual(plan([HIGH, MEDIUM], "low", "low"), { remove: [HIGH, MEDIUM], add: [] });
});

test("維持リスクがHighでなくなると、risk: urgent to mergeが外れる。Highになると付く", () => {
  assert.deepEqual(plan([MEDIUM, URGENT], "medium", "low"), { remove: [URGENT], add: [] });
  assert.deepEqual(plan([MEDIUM], "medium", "high"), { remove: [], add: [URGENT] });
});

test("判定が変わらないときは、何も外さず、何も足さない", () => {
  assert.deepEqual(plan([HIGH, URGENT], "high", "high"), { remove: [], add: [] });
  assert.deepEqual(plan([], "low", "low"), { remove: [], add: [] });
});

test("risk:以外のラベルには、触らない", () => {
  const others = ["bug", "dependencies", "priority: high", "risk", "risk:high", "renovate"];
  assert.deepEqual(plan([...others, HIGH], "low", "low"), { remove: [HIGH], add: [] });
  assert.deepEqual(plan(others, "medium", "high"), { remove: [], add: [MEDIUM, URGENT] });
});

test("結果が不明（無い・読めない）の軸は、触らない（判定が失敗した回に、前の正しいラベルを消さない）", () => {
  assert.deepEqual(plan([HIGH, URGENT], undefined, "low"), { remove: [URGENT], add: [] });
  assert.deepEqual(plan([HIGH, URGENT], "low", undefined), { remove: [HIGH], add: [] });
  assert.deepEqual(plan([HIGH, URGENT], undefined, undefined), { remove: [], add: [] });
  assert.deepEqual(planRiskLabelSync([HIGH], { riskResult: null, staleRiskResult: { level: "unknown" } }), { remove: [], add: [] });
  assert.deepEqual(planRiskLabelSync([HIGH]), { remove: [], add: [] });
});

test("levelOfは、low・medium・high以外を、不明（null）にする", () => {
  assert.deepEqual(["low", "medium", "high"].map((level) => levelOf({ level })), ["low", "medium", "high"]);
  for (const value of [null, undefined, {}, { level: "" }, { level: "HIGH" }, { level: 3 }]) assert.equal(levelOf(value), null);
});

// ---- 付け外し（GitHub APIの呼び出し）----
// events: issues.listEventsの戻り値（古い順）。指定が無ければ、今のラベルは、判定（github-actions[bot]）が付けたものにする
const labeled = (name, actor) => ({ event: "labeled", label: { name }, actor: { login: actor } });
function fakeGithub({ labels = [], failOn = [], events = labels.map((name) => labeled(name, "github-actions[bot]")) } = {}) {
  const calls = [];
  const call = (name, result) => async (args) => {
    calls.push([name, args.name ?? args.labels?.[0] ?? null]);
    if (failOn.includes(name)) throw new Error(`${name}に失敗`);
    return result;
  };
  const issues = {
    listLabelsOnIssue: call("list", { data: labels.map((name) => ({ name })) }),
    removeLabel: call("remove", {}),
    createLabel: call("create", {}),
    addLabels: call("add", {}),
    listEvents: call("events", events),
  };
  const logs = [];
  const core = { warning: (message) => logs.push(["warning", message]), info: (message) => logs.push(["info", message]) };
  const context = { repo: { owner: "o", repo: "r" }, payload: { pull_request: { number: 7 } } };
  const paginate = async (fn, args) => fn(args);
  return { github: { paginate, rest: { issues } }, core, context, calls, logs };
}
const names = (calls, kind) => calls.filter(([name]) => name === kind).map(([, label]) => label);

test("syncRiskLabelsは、古いラベルを外し、足りないラベルを作って付ける", async () => {
  const { github, core, context, calls } = fakeGithub({ labels: [HIGH, "bug"] });
  const result = await syncRiskLabels({ github, context, core, riskResult: { level: "medium" }, staleRiskResult: { level: "high" } });
  assert.deepEqual(result, { remove: [HIGH], add: [MEDIUM, URGENT] });
  assert.deepEqual(names(calls, "remove"), [HIGH]);
  assert.deepEqual(names(calls, "create"), [MEDIUM, URGENT]);
  assert.deepEqual(names(calls, "add"), [MEDIUM, URGENT]);
});

test("syncRiskLabelsは、ラベルの付け外しに失敗しても、例外にしない（コメントの投稿を妨げない）", async () => {
  for (const failOn of [["list"], ["remove"], ["create"], ["add"], ["list", "remove", "create", "add"]]) {
    const { github, core, context, logs } = fakeGithub({ labels: [HIGH], failOn });
    await assert.doesNotReject(syncRiskLabels({ github, context, core, riskResult: { level: "medium" }, staleRiskResult: { level: "low" } }), failOn.join());
    assert.ok(logs.length > 0, failOn.join());
  }
});

test("syncRiskLabelsは、ラベルの一覧を取れないときも、足すだけは続ける", async () => {
  const { github, core, context, calls } = fakeGithub({ failOn: ["list"] });
  await syncRiskLabels({ github, context, core, riskResult: { level: "high" }, staleRiskResult: null });
  assert.deepEqual(names(calls, "add"), [HIGH]);
  assert.deepEqual(names(calls, "remove"), []);
});

// ---- 人が付けた risk: high は、外さない（dev-standards#2633）----
const syncLow = (fake) => syncRiskLabels({ ...fake, riskResult: { level: "low" }, staleRiskResult: { level: "low" } });

test("人やClaudeが付けたrisk: highは、判定がLowでも外さない（外すと、自動マージされる）", async () => {
  for (const actor of ["owner", "claude[bot]"]) {
    const fake = fakeGithub({ labels: [HIGH], events: [labeled(HIGH, actor)] });
    assert.deepEqual(await syncLow(fake), { remove: [], add: [] }, actor);
    assert.deepEqual(names(fake.calls, "remove"), [], actor);
  }
});

test("risk: highを付けた人は、最後に付けた記録で決める", async () => {
  const byHuman = fakeGithub({ labels: [HIGH], events: [labeled(HIGH, "github-actions[bot]"), labeled(HIGH, "owner"), labeled("bug", "github-actions[bot]")] });
  assert.deepEqual((await syncLow(byHuman)).remove, []);
  const byJudge = fakeGithub({ labels: [HIGH], events: [labeled(HIGH, "owner"), labeled(HIGH, "github-actions[bot]")] });
  assert.deepEqual((await syncLow(byJudge)).remove, [HIGH]);
});

test("risk: highを付けた人を確かめられないときは、外さずに警告する", async () => {
  for (const options of [{ failOn: ["events"] }, { events: [] }]) {
    const fake = fakeGithub({ labels: [HIGH], ...options });
    assert.deepEqual((await syncLow(fake)).remove, [], JSON.stringify(options));
    assert.ok(fake.logs.some(([level, message]) => level === "warning" && message.includes(HIGH)), JSON.stringify(options));
  }
});

test("人がrisk: highを付けたPRでも、ほかのrisk:ラベルは、これまでどおり付け替える", async () => {
  const fake = fakeGithub({ labels: [HIGH, URGENT], events: [labeled(HIGH, "owner"), labeled(URGENT, "owner")] });
  const result = await syncRiskLabels({ ...fake, riskResult: { level: "medium" }, staleRiskResult: { level: "low" } });
  assert.deepEqual(result, { remove: [URGENT], add: [MEDIUM] });
});
