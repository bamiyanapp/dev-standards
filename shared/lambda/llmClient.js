"use strict";

// LLM呼び出しの共通の入口（dev-standards#2250）。
// 呼び出し口・上限・キャッシュ・モックを、ここに揃える。
// 実際の通信は、呼び出し側がcall関数で渡す。
// テストで本物のLLMを呼ばないためである。
// API鍵は、環境変数かSecretsに置く。コードに書かない。
//
// 上限の例（toioのLLM解説）: 利用者10回/日、全体50回/日。
// 上限の数え方は、dailyRateLimit.jsと揃える。

class LlmLimitError extends Error {
  constructor(scope) {
    super(scope === "user" ? "本日の利用上限に達しました" : "本日の全体の上限に達しました");
    this.name = "LlmLimitError";
    this.scope = scope;
  }
}

// counter: { count(key): Promise<number>, increment(key): Promise<void> }
// cache: { get(key): Promise<string|null>, set(key, value): Promise<void> }（省略可）
function createLlmClient({ call, counter, cache = null, userDailyLimit = 10, totalDailyLimit = 50, today }) {
  const day = () => (today ? today() : new Date().toISOString().slice(0, 10));

  async function generate({ userId, prompt, cacheKey = null }) {
    if (cache && cacheKey) {
      const cached = await cache.get(cacheKey);
      if (cached !== null && cached !== undefined) return { text: cached, cached: true };
    }
    const userKey = `llm:${day()}:user:${userId}`;
    const totalKey = `llm:${day()}:total`;
    if ((await counter.count(userKey)) >= userDailyLimit) throw new LlmLimitError("user");
    if ((await counter.count(totalKey)) >= totalDailyLimit) throw new LlmLimitError("total");
    const text = await call(prompt);
    await counter.increment(userKey);
    await counter.increment(totalKey);
    if (cache && cacheKey) await cache.set(cacheKey, text);
    return { text, cached: false };
  }

  return { generate };
}

// テスト用のモック。決まった応答を返し、呼び出しを記録する
function createMockLlmClient(responses = ["モックの応答"]) {
  const calls = [];
  const counter = {
    counts: new Map(),
    async count(key) {
      return this.counts.get(key) || 0;
    },
    async increment(key) {
      this.counts.set(key, (this.counts.get(key) || 0) + 1);
    },
  };
  const client = createLlmClient({
    call: async (prompt) => {
      calls.push(prompt);
      return responses[Math.min(calls.length - 1, responses.length - 1)];
    },
    counter,
    today: () => "2026-12-27",
  });
  return { ...client, calls, counter };
}

module.exports = { createLlmClient, createMockLlmClient, LlmLimitError };
