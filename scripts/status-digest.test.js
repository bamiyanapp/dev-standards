"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const { DIGEST_LABEL, buildDigest, collect, digestChanged, readOptions, syncDigest } = require("./status-digest.js");

const NOW = new Date("2026-12-28T21:23:00Z"); // 日本時間 2026-12-29 06:23
const issue = (number, title, ...labels) => ({ number, title, labels });
const emptyRuns = { "claude-pickup": { success: 0, failure: 0, running: 0, other: 0 } };

const sample = () =>
  buildDigest({
    now: NOW,
    prs: [
      { number: 2541, title: "feat: 自動修復", updatedAt: "2026-12-28T23:00:00Z", ci: "success", manualMerge: true },
      { number: 2544, title: "feat: ログを絞る", updatedAt: "2026-12-28T22:00:00Z", ci: "failure", manualMerge: false },
    ],
    issues: [
      issue(2285, "自動処理が止まっています", "auto-breaker"),
      issue(2243, "READMEにインセプションデッキ", "needs-human", "priority: low"),
      issue(2311, "別の判断待ち", "provisional"),
      issue(2532, "ログを絞る", "ready-for-auto", "priority: medium"),
      issue(2444, "拾い直し", "ready-for-auto", "priority: high"),
      issue(2535, "文言", "local-llm-ok", "priority: low"),
    ],
    runs: { "claude-pickup": { success: 3, failure: 1, running: 1, other: 2 }, "claude-pr-watch": { success: 0, failure: 0, running: 0, other: 0 } },
  });

test("5つの区分が、期待どおりに出る", () => {
  const md = sample();
  assert.match(md, /^# 状況の要約（自動更新）/);
  assert.match(md, /更新: 2026-12-29 06:23 JST/);
  assert.match(md, /## 開いているPR（2件）/);
  assert.match(md, /#2541[^\n]*成功[^\n]*手動マージ待ち/);
  assert.match(md, /#2544[^\n]*失敗/);
  assert.match(md, /## 止まっているもの[\s\S]*#2285[\s\S]*auto-breaker/);
  assert.match(md, /## 利用者の返事待ち[\s\S]*#2243[\s\S]*#2311/);
  assert.match(md, /## 自動着手の候補の数[\s\S]*\| high \| 1 \| 0 \|/);
  assert.match(md, /\| medium \| 1 \| 0 \|/);
  assert.match(md, /\| low \| 0 \| 1 \|/);
  assert.match(md, /## 直近24時間のバッチの結果[\s\S]*\| claude-pickup \| 3 \| 1 \| 1 \| 2 \|/);
});

test("該当が無い区分は、「なし」と書く", () => {
  const md = buildDigest({ now: NOW, prs: [], issues: [], runs: emptyRuns });
  assert.match(md, /## 開いているPR（0件）\n\nなし/);
  assert.match(md, /## 止まっているもの\n\nなし/);
  assert.match(md, /## 利用者の返事待ち\n\nなし/);
});

test("題名の @ は、取り除く（メンションと、@claude の起動を避ける）", () => {
  const md = buildDigest({
    now: NOW,
    prs: [{ number: 1, title: "fix @claude を呼ぶ", updatedAt: "2026-12-28T00:00:00Z", ci: "none", manualMerge: false }],
    issues: [issue(2, "@someone に聞く", "needs-human")],
    runs: emptyRuns,
  });
  assert.ok(!md.includes("@"));
});

test("題名の | と改行は、表を壊さないように置き換える", () => {
  const md = buildDigest({
    now: NOW,
    prs: [{ number: 1, title: "a | b\nc", updatedAt: "2026-12-28T00:00:00Z", ci: "none", manualMerge: false }],
    issues: [],
    runs: emptyRuns,
  });
  const row = md.split("\n").find((line) => line.includes("#1 "));
  assert.ok(row.includes("a / b c"), row);
});

test("各一覧は30件で切り、本文は6万文字未満に収める", () => {
  const issues = Array.from({ length: 80 }, (_, i) => issue(1000 + i, `判断待ち ${"あ".repeat(200)} ${i}`, "needs-human"));
  const md = buildDigest({ now: NOW, prs: [], issues, runs: emptyRuns });
  assert.match(md, /他 50 件/);
  assert.ok(md.length < 60_000);
});

test("digestChanged: 更新時刻の行だけが違うときは、変わっていないとみなす", () => {
  const a = buildDigest({ now: NOW, prs: [], issues: [], runs: emptyRuns });
  const b = buildDigest({ now: new Date("2026-12-29T21:23:00Z"), prs: [], issues: [], runs: emptyRuns });
  assert.equal(digestChanged(a, b), false);
  const c = buildDigest({ now: NOW, prs: [], issues: [issue(5, "新しい", "needs-human")], runs: emptyRuns });
  assert.equal(digestChanged(a, c), true);
  assert.equal(digestChanged("", a), true);
});

function fakeGh(responses) {
  const calls = [];
  const gh = (args) => {
    calls.push(args.join(" "));
    for (const [pattern, value] of responses) {
      if (args.join(" ").includes(pattern)) return typeof value === "function" ? value(args) : value;
    }
    return "[]";
  };
  return { gh, calls };
}

test("syncDigest: 固定のイシューが無ければ、ラベルを作って、イシューを作る", () => {
  const { gh, calls } = fakeGh([["issues?labels=", "[]"], ["-X POST repos/o/r/issues ", '{"number":99}']]);
  const result = syncDigest("本文", { gh, repo: "o/r" });
  assert.equal(result, "created");
  assert.ok(calls.some((c) => c.includes("-X POST repos/o/r/labels") && c.includes(DIGEST_LABEL)));
  assert.ok(calls.some((c) => c.includes("-X POST repos/o/r/issues ") && c.includes(DIGEST_LABEL)));
  assert.ok(!calls.some((c) => c.includes("/comments")), "コメントは足さない");
});

test("syncDigest: あれば本文だけを書き換える。前回と同じ内容なら、書き換えない", () => {
  const before = buildDigest({ now: NOW, prs: [], issues: [], runs: emptyRuns });
  const same = buildDigest({ now: new Date("2026-12-29T21:23:00Z"), prs: [], issues: [], runs: emptyRuns });
  const changed = buildDigest({ now: NOW, prs: [], issues: [issue(5, "新しい", "needs-human")], runs: emptyRuns });
  const list = JSON.stringify([{ number: 42, body: before }]);

  const unchanged = fakeGh([["issues?labels=", list]]);
  assert.equal(syncDigest(same, { gh: unchanged.gh, repo: "o/r" }), "unchanged");
  assert.ok(!unchanged.calls.some((c) => c.includes("-X PATCH")));

  const updated = fakeGh([["issues?labels=", list]]);
  assert.equal(syncDigest(changed, { gh: updated.gh, repo: "o/r" }), "updated");
  assert.ok(updated.calls.some((c) => c.includes("-X PATCH repos/o/r/issues/42")));
  assert.ok(!updated.calls.some((c) => c.includes("/comments")));
});

test("collect: イシュー・PR（目印とCI）・実行の記録を集めて、区分ごとの入力にする", () => {
  const { gh } = fakeGh([
    ["/issues?state=open", JSON.stringify([
      { number: 7, title: "候補", body: "本文", labels: [{ name: "ready-for-auto" }, { name: "priority: medium" }] },
      { number: 8, title: "PRは除く", labels: [], pull_request: {} },
    ])],
    ["/pulls?state=open", JSON.stringify([{ number: 9, title: "PR", updated_at: "2026-12-28T00:00:00Z", head: { sha: "abc" } }])],
    ["/issues/9/comments", JSON.stringify([{ body: "<!-- auto-merge-manual-review -->\n確認が必要" }])],
    ["/commits/abc/check-runs", JSON.stringify({ check_runs: [{ status: "completed", conclusion: "success" }, { status: "completed", conclusion: "skipped" }] })],
    ["claude-pickup.yml/runs", JSON.stringify({ workflow_runs: [{ status: "completed", conclusion: "success" }, { status: "completed", conclusion: "failure" }, { status: "in_progress", conclusion: null }, { status: "completed", conclusion: "cancelled" }] })],
  ]);
  const data = collect({ gh, repo: "o/r", now: NOW });
  assert.deepEqual(data.issues.map((i) => i.number), [7]);
  assert.deepEqual(data.issues[0].labels, ["ready-for-auto", "priority: medium"]);
  assert.equal(data.issues[0].body, "本文", "軽量LLMの候補の判定に、本文を使う");
  assert.deepEqual(data.prs[0], { number: 9, title: "PR", updatedAt: "2026-12-28T00:00:00Z", ci: "success", manualMerge: true });
  assert.deepEqual(data.runs["claude-pickup"], { success: 1, failure: 1, running: 1, other: 1 });
});

// 参照側のリポジトリでも使えること（#2586）
const ghError = (status) => Object.assign(new Error("Command failed: gh api"), { stderr: `gh: error (HTTP ${status})` });
const throwing = (status) => () => {
  throw ghError(status);
};

test("collect: 呼び出し元に無いworkflow（404）は、表から除く", () => {
  const { gh } = fakeGh([
    ["local-llm-on-label.yml/runs", throwing(404)],
    ["/runs", JSON.stringify({ workflow_runs: [] })],
  ]);
  const data = collect({ gh, repo: "o/r", now: NOW });
  assert.deepEqual(Object.keys(data.runs), ["claude-pickup", "claude-pr-watch"]);
});

test("collect: 404以外の失敗は、そのまま失敗にする（権限の不足を、隠さない）", () => {
  const { gh } = fakeGh([["/runs", throwing(403)]]);
  assert.throws(() => collect({ gh, repo: "o/r", now: NOW }), /Command failed/);
});

test("collect: 数えるworkflowを、指定できる", () => {
  const { gh, calls } = fakeGh([["/runs", JSON.stringify({ workflow_runs: [] })]]);
  const data = collect({ gh, repo: "o/r", now: NOW, workflows: ["nightly"] });
  assert.deepEqual(Object.keys(data.runs), ["nightly"]);
  assert.ok(calls.some((c) => c.includes("repos/o/r/actions/workflows/nightly.yml/runs")));
});

test("数えるworkflowが1つも無ければ、表の代わりに「なし」と書く", () => {
  const md = buildDigest({ now: NOW, prs: [], issues: [], runs: {} });
  assert.match(md, /## 直近24時間のバッチの結果\n\nなし/);
});

test("本文に、dev-standardsのイシュー番号を書かない（参照側では、別のイシューを指す）", () => {
  assert.doesNotMatch(sample().split("\n").find((line) => line.startsWith("更新: ")), /#\d/);
});

test("syncDigest: 固定のイシューのラベル名を、指定できる", () => {
  const { gh, calls } = fakeGh([["issues?labels=", "[]"]]);
  syncDigest("本文", { gh, repo: "o/r", label: "daily summary" });
  assert.ok(calls.some((c) => c.includes("issues?labels=daily%20summary&")));
  assert.ok(calls.some((c) => c.includes("-X POST repos/o/r/labels") && c.includes("name=daily summary")));
  assert.ok(calls.some((c) => c.includes("-X POST repos/o/r/issues ") && c.includes("labels[]=daily summary")));
});

test("readOptions: 指定が無ければ、これまでと同じ動きになる", () => {
  assert.deepEqual(readOptions({ GITHUB_REPOSITORY: "o/r" }), {
    repo: "o/r",
    label: DIGEST_LABEL,
    workflows: ["claude-pickup", "claude-pr-watch", "local-llm-on-label"],
    localLlmReport: true,
  });
});

test("readOptions: 環境変数で、ラベル名・workflow・候補の一覧を変えられる", () => {
  const options = readOptions({
    GITHUB_REPOSITORY: "o/r",
    DIGEST_LABEL: "summary",
    DIGEST_WORKFLOWS: "nightly.yml, deploy\nci",
    DIGEST_LOCAL_LLM_REPORT: "false",
  });
  assert.deepEqual(options, { repo: "o/r", label: "summary", workflows: ["nightly", "deploy", "ci"], localLlmReport: false });
});

test("readOptions: リポジトリが分からなければ、失敗にする", () => {
  assert.throws(() => readOptions({}), /REPO/);
});
