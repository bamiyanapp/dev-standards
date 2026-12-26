"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { createLlmClient, createMockLlmClient, LlmLimitError } = require("./llmClient.js");

function memoryCounter() {
  const counts = new Map();
  return {
    count: async (key) => counts.get(key) || 0,
    increment: async (key) => counts.set(key, (counts.get(key) || 0) + 1),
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
