"use strict";

// LLM呼び出しの共通の入口（dev-standards#2250）。
// 呼び出し口・上限・キャッシュ・モックを、ここに揃える。
// 実際の通信は、呼び出し側がcall関数で渡す。
// テストで本物のLLMを呼ばないためである。
// API鍵は、環境変数かSecretsに置く。コードに書かない。
//
// 上限の例（toioのLLM解説）: 利用者10回/日、全体50回/日。
// 上限の数え方は、dailyRateLimit.jsと揃える。確認と加算を、1つの条件付きの操作にする（#2678）。
// LLMを呼ぶ「前」に数える。同時の呼び出しが、そろって上限の確認を通ることを避けるためである。
// 呼び出しが失敗しても、数えたままにする。タイムアウトでも、課金が起きうるためである。

class LlmLimitError extends Error {
  constructor(scope) {
    super(scope === "user" ? "本日の利用上限に達しました" : "本日の全体の上限に達しました");
    this.name = "LlmLimitError";
    this.scope = scope;
  }
}

// counter: {
//   tryIncrement(key, limit): Promise<boolean>  回数がlimit未満のときだけ、1つ加算してtrueを返す。達していればfalse。
//                                               確認と加算は、1つの操作にする（DynamoDBの条件付き更新など）
//   decrement(key): Promise<void>               加算を1つ戻す（全体の上限で止まったとき、利用者の回数を戻すために使う）
// }
// cache: { get(key): Promise<string|null>, set(key, value): Promise<void> }（省略可）
function createLlmClient({ call, counter, cache = null, userDailyLimit = 10, totalDailyLimit = 50, today }) {
  const day = () => (today ? today() : new Date().toISOString().slice(0, 10));

  // 利用者、全体の順に数える。全体で止まったら、数えた利用者の回数を戻す（呼ばないため）
  async function reserve(userId) {
    const userKey = `llm:${day()}:user:${userId}`;
    const totalKey = `llm:${day()}:total`;
    if (!(await counter.tryIncrement(userKey, userDailyLimit))) throw new LlmLimitError("user");
    if (!(await counter.tryIncrement(totalKey, totalDailyLimit))) {
      await counter.decrement(userKey);
      throw new LlmLimitError("total");
    }
  }

  async function generate({ userId, prompt, cacheKey = null }) {
    if (cache && cacheKey) {
      const cached = await cache.get(cacheKey);
      if (cached !== null && cached !== undefined) return { text: cached, cached: true };
    }
    await reserve(userId);
    const text = await call(prompt);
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
    async tryIncrement(key, limit) {
      const current = this.counts.get(key) || 0;
      if (current >= limit) return false;
      this.counts.set(key, current + 1);
      return true;
    },
    async decrement(key) {
      this.counts.set(key, Math.max(0, (this.counts.get(key) || 0) - 1));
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
