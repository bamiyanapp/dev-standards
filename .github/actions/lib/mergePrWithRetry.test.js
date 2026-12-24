"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { mergePrWithRetry, deleteBranchIgnoringNotFound } = require("./mergePrWithRetry.js");

const context = { repo: { owner: "bamiyanapp", repo: "dev-standards" } };

test("mergePrWithRetry: 成功時はマージコミットのSHAを返す", async () => {
  const github = { rest: { pulls: { merge: async () => ({ data: { sha: "abc123" } }) } } };
  const sha = await mergePrWithRetry({ github, context, pullNumber: 1 });
  assert.equal(sha, "abc123");
});

test("mergePrWithRetry: 失敗しても最大試行回数までリトライして成功する", async () => {
  let calls = 0;
  const github = {
    rest: {
      pulls: {
        merge: async () => {
          calls++;
          if (calls < 3) throw new Error("not mergeable yet");
          return { data: { sha: "retried-sha" } };
        },
      },
    },
  };
  const sha = await mergePrWithRetry({ github, context, pullNumber: 1, maxAttempts: 5, sleep: async () => {} });
  assert.equal(sha, "retried-sha");
  assert.equal(calls, 3);
});

test("mergePrWithRetry: 最大試行回数に達すると例外を投げる", async () => {
  const github = { rest: { pulls: { merge: async () => { throw new Error("permanently blocked"); } } } };
  await assert.rejects(
    () => mergePrWithRetry({ github, context, pullNumber: 1, maxAttempts: 2, sleep: async () => {} }),
    (error) => error.message === "permanently blocked",
  );
});

test("mergePrWithRetry: expectedHeadSha指定時はpulls.mergeへshaを渡す", async () => {
  let receivedInput;
  const github = {
    rest: {
      pulls: {
        merge: async (input) => {
          receivedInput = input;
          return { data: { sha: "abc123" } };
        },
      },
    },
  };
  await mergePrWithRetry({ github, context, pullNumber: 1, expectedHeadSha: "expected-sha" });
  assert.equal(receivedInput.sha, "expected-sha");
});

test("mergePrWithRetry: expectedHeadSha不一致（409）はリトライせずnullを返す", async () => {
  let calls = 0;
  const github = {
    rest: {
      pulls: {
        merge: async () => {
          calls++;
          const error = new Error("Head branch was modified. Review and try the merge again.");
          error.status = 409;
          throw error;
        },
      },
    },
  };
  const result = await mergePrWithRetry({
    github,
    context,
    pullNumber: 1,
    expectedHeadSha: "expected-sha",
    sleep: async () => {
      throw new Error("sleep should not be called when skipping on 409");
    },
  });
  assert.equal(result, null);
  assert.equal(calls, 1);
});

test("mergePrWithRetry: expectedHeadSha未指定の409は通常のエラーとしてリトライする", async () => {
  let calls = 0;
  const github = {
    rest: {
      pulls: {
        merge: async () => {
          calls++;
          const error = new Error("some other conflict");
          error.status = 409;
          if (calls < 2) throw error;
          return { data: { sha: "recovered-sha" } };
        },
      },
    },
  };
  const sha = await mergePrWithRetry({ github, context, pullNumber: 1, sleep: async () => {} });
  assert.equal(sha, "recovered-sha");
  assert.equal(calls, 2);
});

const pendingError = () => Object.assign(new Error("Repository rule violations found\n\n7 of 7 required status checks have not succeeded."), { status: 405 });

test("mergePrWithRetry: 必須チェック待ちの405が続くとき、skip指定なら、例外にせずnullを返す（issue #1500）", async () => {
  let calls = 0;
  const github = { rest: { pulls: { merge: async () => { calls++; throw pendingError(); } } } };
  const sha = await mergePrWithRetry({ github, context, pullNumber: 1, maxAttempts: 3, onRequiredChecksPending: "skip", sleep: async () => {} });
  assert.equal(sha, null);
  assert.equal(calls, 3);
});

test("mergePrWithRetry: 必須チェック待ちの405でも、既定（throw）は、これまでどおり例外を投げる", async () => {
  const github = { rest: { pulls: { merge: async () => { throw pendingError(); } } } };
  await assert.rejects(() => mergePrWithRetry({ github, context, pullNumber: 1, maxAttempts: 2, sleep: async () => {} }), (e) => e.status === 405);
});

test("mergePrWithRetry: skip指定でも、必須チェック待ち以外の失敗（権限不足など）は、例外を投げる", async () => {
  const forbidden = Object.assign(new Error("Resource not accessible by integration"), { status: 403 });
  const github = { rest: { pulls: { merge: async () => { throw forbidden; } } } };
  await assert.rejects(
    () => mergePrWithRetry({ github, context, pullNumber: 1, maxAttempts: 2, onRequiredChecksPending: "skip", sleep: async () => {} }),
    (e) => e.status === 403,
  );
});

test("mergePrWithRetry: skip指定でも、途中でチェックが通ればマージして、SHAを返す", async () => {
  let calls = 0;
  const github = { rest: { pulls: { merge: async () => { if (++calls < 3) throw pendingError(); return { data: { sha: "later-sha" } }; } } } };
  const sha = await mergePrWithRetry({ github, context, pullNumber: 1, maxAttempts: 5, onRequiredChecksPending: "skip", sleep: async () => {} });
  assert.equal(sha, "later-sha");
});

test("deleteBranchIgnoringNotFound: 成功時は例外を投げない", async () => {
  const github = { rest: { git: { deleteRef: async () => {} } } };
  await assert.doesNotReject(() => deleteBranchIgnoringNotFound({ github, context, branchName: "foo" }));
});

test("deleteBranchIgnoringNotFound: 422は無視する", async () => {
  const github = {
    rest: {
      git: {
        deleteRef: async () => {
          const error = new Error("Validation Failed");
          error.status = 422;
          throw error;
        },
      },
    },
  };
  await assert.doesNotReject(() => deleteBranchIgnoringNotFound({ github, context, branchName: "foo" }));
});

test("deleteBranchIgnoringNotFound: Reference does not existは無視する", async () => {
  const github = {
    rest: {
      git: {
        deleteRef: async () => {
          throw new Error("Reference does not exist");
        },
      },
    },
  };
  await assert.doesNotReject(() => deleteBranchIgnoringNotFound({ github, context, branchName: "foo" }));
});

test("deleteBranchIgnoringNotFound: 他のエラーは無視せず握りつぶして返る（呼び出し元を止めない）", async () => {
  const github = {
    rest: {
      git: {
        deleteRef: async () => {
          throw new Error("rate limited");
        },
      },
    },
  };
  await assert.doesNotReject(() => deleteBranchIgnoringNotFound({ github, context, branchName: "foo" }));
});

test("mergePrWithRetry: 必須レビューの承認待ち（405）は失敗にせずnullを返す", async () => {
  let calls = 0;
  const github = {
    rest: {
      pulls: {
        merge: async () => {
          calls++;
          const error = new Error("Repository rule violations found: At least 1 approving review is required by reviewers with write access.");
          error.status = 405;
          throw error;
        },
      },
    },
  };
  const result = await mergePrWithRetry({ github, context, pullNumber: 1802, sleep: async () => {} });
  assert.equal(result, null);
  assert.equal(calls, 1);
});

const workflowPermissionMessage = "refusing to allow a GitHub App to create or update workflow `.github/workflows/ci.yml` without `workflows` permission";

for (const [label, message] of [
  ["単独", `Repository rule violations found\n\n${workflowPermissionMessage}`],
  ["必須レビューの承認待ちと併記", `Repository rule violations found\n\nWaiting on code owner review from bamiyanapp.\n\n${workflowPermissionMessage}`],
]) {
  test(`mergePrWithRetry: workflows権限不足の405（${label}）は失敗にせず、手動マージの案内を出してnullを返す（#1876）`, async () => {
    let calls = 0;
    const logs = [];
    const original = console.log;
    console.log = (...args) => logs.push(args.join(" "));
    let result;
    try {
      const github = { rest: { pulls: { merge: async () => { calls++; throw Object.assign(new Error(message), { status: 405 }); } } } };
      result = await mergePrWithRetry({ github, context, pullNumber: 465, sleep: async () => {} });
    } finally {
      console.log = original;
    }
    assert.equal(result, null);
    assert.equal(calls, 1);
    assert.match(logs.join("\n"), /::warning::PR #465 .*workflowファイルの変更を含むため/);
  });
}

test("mergePrWithRetry: workflows権限不足の文言でも、405以外は、これまでどおり例外を投げる（#1876）", async () => {
  const github = { rest: { pulls: { merge: async () => { throw Object.assign(new Error(workflowPermissionMessage), { status: 403 }); } } } };
  await assert.rejects(() => mergePrWithRetry({ github, context, pullNumber: 465, maxAttempts: 2, sleep: async () => {} }), (e) => e.status === 403);
});

test("mergePrWithRetry: トークンの種別だけをログへ出し、値らしき文字列は出さない（#1698）", async () => {
  const logs = [];
  const original = console.log;
  console.log = (...args) => logs.push(args.join(" "));
  try {
    const github = { rest: { pulls: { merge: async () => ({ data: { sha: "abc123" } }) } } };
    await mergePrWithRetry({ github, context, pullNumber: 7, tokenKind: "GITHUB_TOKEN" });
    await mergePrWithRetry({ github, context, pullNumber: 8, tokenKind: "ghp_secretvalue" });
  } finally {
    console.log = original;
  }
  assert.match(logs.join("\n"), /PR #7 の自動マージに使うトークン: GITHUB_TOKEN（BOT_TOKENが空のため、切り替えました/);
  assert.match(logs.join("\n"), /PR #8 の自動マージに使うトークン: 不明/);
  assert.doesNotMatch(logs.join("\n"), /ghp_secretvalue/);
});

test("mergePrWithRetry: BOT_TOKENのときは、切り替えの説明を出さない（#1698）", async () => {
  const logs = [];
  const original = console.log;
  console.log = (...args) => logs.push(args.join(" "));
  try {
    const github = { rest: { pulls: { merge: async () => ({ data: { sha: "abc123" } }) } } };
    await mergePrWithRetry({ github, context, pullNumber: 9, tokenKind: "BOT_TOKEN" });
  } finally {
    console.log = original;
  }
  assert.ok(logs.includes("PR #9 の自動マージに使うトークン: BOT_TOKEN"));
});
