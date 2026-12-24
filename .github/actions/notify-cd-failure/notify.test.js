"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { buildBody, buildRecoveryBody, syncIssue } = require("./notify.js");

const context = {
  serverUrl: "https://github.com",
  repo: { owner: "acme", repo: "app" },
  runId: 4242,
  sha: "0123456789abcdef",
  ref: "refs/heads/main",
};

// ghのAPIをスタブする。openは、listForRepoが返すissue・PRの一覧。
// actionsは、Actions APIの応答（jobs・workflowId・lastSuccess）。省くと、Actions APIは、権限不足で失敗する
function stub(open, actions) {
  const calls = { created: [], commented: [], outputs: {}, warnings: [] };
  const forbidden = async () => {
    throw new Error("Resource not accessible by integration");
  };
  const listForRepo = () => {};
  const listJobsForWorkflowRun = () => {};
  const github = {
    paginate: async (fn) => {
      if (fn === listJobsForWorkflowRun) {
        if (!actions) await forbidden();
        return actions.jobs;
      }
      return open;
    },
    rest: {
      issues: {
        listForRepo,
        create: async (params) => {
          calls.created.push(params);
          return { data: { number: 77 } };
        },
        createComment: async (params) => {
          calls.commented.push(params);
        },
      },
      actions: {
        listJobsForWorkflowRun,
        getWorkflowRun: async () => {
          if (!actions) await forbidden();
          return { data: { workflow_id: 9, head_branch: "main" } };
        },
        listWorkflowRuns: async () => {
          if (!actions) await forbidden();
          return { data: { workflow_runs: actions.lastSuccess ? [actions.lastSuccess] : [] } };
        },
      },
    },
  };
  const core = { setOutput: (key, value) => (calls.outputs[key] = value), warning: (message) => calls.warnings.push(message) };
  return { github, core, calls };
}

const input = { title: "CD失敗", labels: ["bug", "priority: high"] };

test("buildBody: run・コミット（7桁）・ブランチを含む", () => {
  const body = buildBody(context);
  assert.match(body, /https:\/\/github\.com\/acme\/app\/actions\/runs\/4242/);
  assert.match(body, /コミット: 0123456\n/);
  assert.match(body, /ブランチ: refs\/heads\/main/);
});

test("同名の未解決issueが無ければ、ラベルつきで起票する", async () => {
  const { github, core, calls } = stub([{ number: 5, title: "別のissue" }]);

  const number = await syncIssue({ github, context, core, ...input });

  assert.equal(number, "77");
  assert.equal(calls.commented.length, 0);
  assert.equal(calls.created.length, 1);
  assert.deepEqual(calls.created[0].labels, ["bug", "priority: high"]);
  assert.equal(calls.created[0].title, "CD失敗");
  assert.equal(calls.outputs.issue_number, "77");
});

test("同名の未解決issueがあれば、起票せずコメントする", async () => {
  const { github, core, calls } = stub([{ number: 12, title: "CD失敗" }]);

  const number = await syncIssue({ github, context, core, ...input });

  assert.equal(number, "12");
  assert.equal(calls.created.length, 0);
  assert.equal(calls.commented.length, 1);
  assert.equal(calls.commented[0].issue_number, 12);
  assert.match(calls.commented[0].body, /runs\/4242/);
  assert.equal(calls.outputs.issue_number, "12");
});

test("同名のPRは、issueとして扱わず、起票する", async () => {
  const { github, core, calls } = stub([{ number: 9, title: "CD失敗", pull_request: {} }]);

  await syncIssue({ github, context, core, ...input });

  assert.equal(calls.commented.length, 0);
  assert.equal(calls.created.length, 1);
});

test("コメントの宛先・起票先は、実行中のリポジトリ", async () => {
  const { github, core, calls } = stub([]);

  await syncIssue({ github, context, core, ...input });

  assert.equal(calls.created[0].owner, "acme");
  assert.equal(calls.created[0].repo, "app");
});

test("buildBody: 失敗した工程と、直前に成功したrunを、分かるときだけ書く", () => {
  const plain = buildBody(context);
  assert.doesNotMatch(plain, /失敗した工程/);
  assert.doesNotMatch(plain, /直前に成功したrun/);

  const body = buildBody(context, {
    failedSteps: ["deploy / 公開後の確認"],
    lastSuccess: { url: "https://github.com/acme/app/actions/runs/4100", sha: "fedcba9876543210" },
  });
  assert.match(body, /失敗した工程: deploy \/ 公開後の確認/);
  assert.match(body, /直前に成功したrun: https:\/\/github\.com\/acme\/app\/actions\/runs\/4100（コミット fedcba9）/);
});

test("失敗: 失敗したjobの工程名と、直前に成功したrunを、本文に書く（actions: read があるとき）", async () => {
  const actions = {
    jobs: [
      { name: "build", conclusion: "success", steps: [{ name: "ビルド", conclusion: "success" }] },
      { name: "smoke", conclusion: "failure", steps: [{ name: "疎通確認", conclusion: "failure" }, { name: "後片付け", conclusion: "skipped" }] },
      { name: "notify", conclusion: null, steps: [] },
    ],
    lastSuccess: { html_url: "https://github.com/acme/app/actions/runs/4100", head_sha: "fedcba9876543210" },
  };
  const { github, core, calls } = stub([], actions);

  await syncIssue({ github, context, core, ...input });

  const body = calls.created[0].body;
  assert.match(body, /失敗した工程: smoke \/ 疎通確認/);
  assert.doesNotMatch(body, /build/);
  assert.match(body, /runs\/4100/);
});

test("失敗: 工程が分からないjobは、job名を書く", async () => {
  const { github, core, calls } = stub([], { jobs: [{ name: "deploy", conclusion: "failure", steps: [] }], lastSuccess: null });

  await syncIssue({ github, context, core, ...input });

  assert.match(calls.created[0].body, /失敗した工程: deploy\n/);
  assert.doesNotMatch(calls.created[0].body, /直前に成功したrun/);
});

test("失敗: actions: read が無くて、取得に失敗しても、通知は止めない（警告を出して、起票する）", async () => {
  const { github, core, calls } = stub([]);

  const number = await syncIssue({ github, context, core, ...input });

  assert.equal(number, "77");
  assert.equal(calls.created.length, 1);
  assert.doesNotMatch(calls.created[0].body, /失敗した工程/);
  assert.equal(calls.warnings.length, 2);
});

test("成功: 未解決のissueがあれば、成功に戻ったことをコメントする（閉じない・起票しない）", async () => {
  const { github, core, calls } = stub([{ number: 12, title: "CD失敗" }]);

  const number = await syncIssue({ github, context, core, ...input, status: "success" });

  assert.equal(number, "12");
  assert.equal(calls.created.length, 0);
  assert.equal(calls.commented.length, 1);
  assert.equal(calls.commented[0].issue_number, 12);
  assert.match(calls.commented[0].body, /CDが成功に戻りました/);
  assert.match(calls.commented[0].body, /人が決めてください/);
  assert.equal(calls.outputs.issue_number, "12");
});

test("成功: 未解決のissueが無ければ、何もしない（起票もコメントもしない）", async () => {
  const { github, core, calls } = stub([{ number: 5, title: "別のissue" }]);

  const number = await syncIssue({ github, context, core, ...input, status: "success" });

  assert.equal(number, "");
  assert.equal(calls.created.length, 0);
  assert.equal(calls.commented.length, 0);
  assert.equal(calls.outputs.issue_number, "");
});

test("buildRecoveryBody: run・コミットを含み、自動でクローズしないと書く", () => {
  const body = buildRecoveryBody(context);
  assert.match(body, /runs\/4242/);
  assert.match(body, /コミット: 0123456/);
  assert.match(body, /自動では閉じません/);
});
