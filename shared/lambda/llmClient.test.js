"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { createLlmClient, createMockLlmClient, LlmLimitError } = require("./llmClient.js");

// 本物の保存先（DynamoDBの条件付き更新など）と同じく、確認と加算が、1つの操作になっている
function memoryCounter() {
  const counts = new Map();
  return {
    counts,
    tryIncrement: async (key, limit) => {
      const current = counts.get(key) || 0;
      if (current >= limit) return false;
      counts.set(key, current + 1);
      return true;
    },
    decrement: async (key) => {
      counts.set(key, Math.max(0, (counts.get(key) || 0) - 1));
    },
  };
}

test("generate: 呼び出しと数え上げ", async () => {
  const mock = createMockLlmClient(["応答です"]);
  const result = await mock.generate({ userId: "u1", prompt: "質問" });
  assert.equal(result.text, "応答です");
  assert.equal(result.cached, false);
  assert.deepEqual(mock.calls, ["質問"]);
});

test("generate: 利用者の上限で止まる", async () => {
  const client = createLlmClient({
    call: async () => "応答",
    counter: memoryCounter(),
    userDailyLimit: 2,
    totalDailyLimit: 50,
    today: () => "2026-12-27",
  });
  await client.generate({ userId: "u1", prompt: "a" });
  await client.generate({ userId: "u1", prompt: "b" });
  await assert.rejects(() => client.generate({ userId: "u1", prompt: "c" }), LlmLimitError);
  await client.generate({ userId: "u2", prompt: "d" });
});

test("generate: キャッシュがあれば呼ばず、上限も使わない", async () => {
  let calls = 0;
  const store = new Map([["k", "保存済み"]]);
  const client = createLlmClient({
    call: async () => {
      calls++;
      return "新規";
    },
    counter: memoryCounter(),
    cache: { get: async (key) => store.get(key) ?? null, set: async (key, value) => store.set(key, value) },
    today: () => "2026-12-27",
  });
  const result = await client.generate({ userId: "u1", prompt: "a", cacheKey: "k" });
  assert.equal(result.text, "保存済み");
  assert.equal(result.cached, true);
  assert.equal(calls, 0);
});

test("generate: 同時に呼んでも、上限を超えて呼ばない（#2678）", async () => {
  let calls = 0;
  const client = createLlmClient({
    call: async () => {
      calls++;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "応答";
    },
    counter: memoryCounter(),
    userDailyLimit: 2,
    totalDailyLimit: 50,
    today: () => "2026-12-27",
  });
  const results = await Promise.allSettled(Array.from({ length: 5 }, (_, i) => client.generate({ userId: "u1", prompt: `q${i}` })));
  assert.equal(calls, 2);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 2);
  assert.equal(results.filter((r) => r.status === "rejected" && r.reason instanceof LlmLimitError).length, 3);
});

test("generate: 呼び出しが失敗しても、数えたままにする（課金が起きうるため）（#2678）", async () => {
  const counter = memoryCounter();
  const client = createLlmClient({
    call: async () => {
      throw new Error("タイムアウト");
    },
    counter,
    userDailyLimit: 2,
    today: () => "2026-12-27",
  });
  await assert.rejects(() => client.generate({ userId: "u1", prompt: "a" }), /タイムアウト/);
  await assert.rejects(() => client.generate({ userId: "u1", prompt: "b" }), /タイムアウト/);
  await assert.rejects(() => client.generate({ userId: "u1", prompt: "c" }), LlmLimitError);
  assert.equal(counter.counts.get("llm:2026-12-27:user:u1"), 2);
});

test("generate: 全体の上限で止まったときは、利用者の回数を戻す（#2678）", async () => {
  const counter = memoryCounter();
  const client = createLlmClient({
    call: async () => "応答",
    counter,
    userDailyLimit: 10,
    totalDailyLimit: 1,
    today: () => "2026-12-27",
  });
  await client.generate({ userId: "u1", prompt: "a" });
  await assert.rejects(
    () => client.generate({ userId: "u2", prompt: "b" }),
    (e) => e instanceof LlmLimitError && e.scope === "total",
  );
  assert.equal(counter.counts.get("llm:2026-12-27:user:u2"), 0);
  assert.equal(counter.counts.get("llm:2026-12-27:total"), 1);
});
