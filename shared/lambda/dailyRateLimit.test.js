"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { UpdateItemCommand } = require("@aws-sdk/client-dynamodb");
const { incrementAndCheckDailyLimit, secondsUntilNextWindow } = require("./dailyRateLimit.js");

// UpdateItemCommandの実際のDynamoDB挙動（ADD + ConditionExpression）を模した
// 簡易インメモリDynamoDBモック。identifier×日付キーごとにcountを保持する
function makeFakeDdb() {
  const table = new Map();
  return {
    table,
    send: async (command) => {
      if (!(command instanceof UpdateItemCommand)) {
        throw new Error("unexpected command");
      }
      const { TableName, Key, ExpressionAttributeValues } = command.input;
      const keyAttribute = Object.keys(Key)[0];
      const key = `${TableName}#${Key[keyAttribute].S}`;
      const limit = Number(ExpressionAttributeValues[":limit"].N);
      const current = table.get(key) || 0;
      if (current >= limit) {
        const error = new Error("conditional check failed");
        error.name = "ConditionalCheckFailedException";
        throw error;
      }
      table.set(key, current + 1);
      return {};
    },
  };
}

test("allows calls while under the daily limit and increments the counter", async () => {
  const ddb = makeFakeDdb();
  const allowed1 = await incrementAndCheckDailyLimit({
    ddb,
    UpdateItemCommand,
    tableName: "my-app-ai-api-issuance",
    keyAttribute: "emailDate",
    identifier: "taro@example.com",
    limit: 2,
  });
  const allowed2 = await incrementAndCheckDailyLimit({
    ddb,
    UpdateItemCommand,
    tableName: "my-app-ai-api-issuance",
    keyAttribute: "emailDate",
    identifier: "taro@example.com",
    limit: 2,
  });

  assert.equal(allowed1, true);
  assert.equal(allowed2, true);
});

test("returns false once the daily limit is reached, without throwing", async () => {
  const ddb = makeFakeDdb();
  const options = {
    ddb,
    UpdateItemCommand,
    tableName: "my-app-ai-api-issuance",
    keyAttribute: "emailDate",
    identifier: "taro@example.com",
    limit: 1,
  };

  const first = await incrementAndCheckDailyLimit(options);
  const second = await incrementAndCheckDailyLimit(options);

  assert.equal(first, true);
  assert.equal(second, false);
});

test("tracks separate counters per identifier", async () => {
  const ddb = makeFakeDdb();
  const base = { ddb, UpdateItemCommand, tableName: "my-app-ai-api-issuance", keyAttribute: "emailDate", limit: 1 };

  const taro = await incrementAndCheckDailyLimit({ ...base, identifier: "taro@example.com" });
  const hanako = await incrementAndCheckDailyLimit({ ...base, identifier: "hanako@example.com" });

  assert.equal(taro, true);
  assert.equal(hanako, true, "a different identifier must not share the same counter");
});

test("re-throws unexpected DynamoDB errors instead of treating them as a limit hit", async () => {
  const ddb = {
    send: async () => {
      throw new Error("network error");
    },
  };

  await assert.rejects(
    () =>
      incrementAndCheckDailyLimit({
        ddb,
        UpdateItemCommand,
        tableName: "my-app-ai-api-issuance",
        keyAttribute: "emailDate",
        identifier: "taro@example.com",
        limit: 1,
      }),
    /network error/
  );
});

test("builds the DynamoDB key as identifier#YYYY-MM-DD (UTC)", async () => {
  let capturedKey;
  const ddb = {
    send: async (command) => {
      const keyAttribute = Object.keys(command.input.Key)[0];
      capturedKey = command.input.Key[keyAttribute].S;
      return {};
    },
  };

  await incrementAndCheckDailyLimit({
    ddb,
    UpdateItemCommand,
    tableName: "my-app-ai-api-issuance",
    keyAttribute: "emailDate",
    identifier: "taro@example.com",
    limit: 1,
  });

  const todayUtc = new Date().toISOString().slice(0, 10);
  assert.equal(capturedKey, `taro@example.com#${todayUtc}`);
});

test("sets expiresAt roughly ttlSeconds from now for TTL-based cleanup", async () => {
  let capturedExpiresAt;
  const ddb = {
    send: async (command) => {
      capturedExpiresAt = Number(command.input.ExpressionAttributeValues[":expiresAt"].N);
      return {};
    },
  };

  const before = Math.floor(Date.now() / 1000);
  await incrementAndCheckDailyLimit({
    ddb,
    UpdateItemCommand,
    tableName: "my-app-ai-api-issuance",
    keyAttribute: "emailDate",
    identifier: "taro@example.com",
    limit: 1,
    ttlSeconds: 3600,
  });
  const after = Math.floor(Date.now() / 1000);

  assert.ok(capturedExpiresAt >= before + 3600 && capturedExpiresAt <= after + 3600);
});

const { rateLimitIdentifier, checkRateLimitFailOpen } = require("./dailyRateLimit.js");
const { tooManyRequests } = require("./httpResponse.js");

test("rateLimitIdentifier: REST API（v1）・HTTP API（v2）のsourceIpから識別子を作る", () => {
  assert.equal(rateLimitIdentifier({ requestContext: { identity: { sourceIp: "1.2.3.4" } } }, "report"), "report#1.2.3.4");
  assert.equal(rateLimitIdentifier({ requestContext: { http: { sourceIp: "5.6.7.8" } } }, "report"), "report#5.6.7.8");
});

test("rateLimitIdentifier: sourceIpが無くても例外を投げず、固定の識別子になる", () => {
  for (const event of [undefined, {}, { requestContext: {} }, { requestContext: { identity: {} } }]) {
    assert.equal(rateLimitIdentifier(event, "report"), "report#unknown");
  }
});

test("IP単位で別々に数え、固定の識別子なら全体の総量の上限になる", async () => {
  const ddb = makeFakeDdb();
  const base = { ddb, UpdateItemCommand, tableName: "t", keyAttribute: "k", limit: 1 };
  const ev = (ip) => ({ requestContext: { http: { sourceIp: ip } } });
  assert.equal(await checkRateLimitFailOpen({ ...base, identifier: rateLimitIdentifier(ev("1.1.1.1"), "r") }), true);
  assert.equal(await checkRateLimitFailOpen({ ...base, identifier: rateLimitIdentifier(ev("1.1.1.1"), "r") }), false);
  assert.equal(await checkRateLimitFailOpen({ ...base, identifier: rateLimitIdentifier(ev("2.2.2.2"), "r") }), true);
  // 全体の総量: 識別子を固定文字列にする
  assert.equal(await checkRateLimitFailOpen({ ...base, identifier: "r#all" }), true);
  assert.equal(await checkRateLimitFailOpen({ ...base, identifier: "r#all" }), false);
});

test("checkRateLimitFailOpen: テーブルへのアクセスが失敗したときは、onErrorで記録してtrueを返す（fail-open）", async () => {
  const errors = [];
  const ddb = { send: async () => { throw Object.assign(new Error("throttled"), { name: "ProvisionedThroughputExceededException" }); } };
  const allowed = await checkRateLimitFailOpen({ ddb, UpdateItemCommand, tableName: "t", keyAttribute: "k", identifier: "x", limit: 1, onError: (...a) => errors.push(a) });
  assert.equal(allowed, true);
  assert.equal(errors.length, 1);
});

test("checkRateLimitFailOpen: 上限に達したとき（ConditionalCheckFailed）はfalse。onErrorは呼ばない", async () => {
  const errors = [];
  const ddb = makeFakeDdb();
  const options = { ddb, UpdateItemCommand, tableName: "t", keyAttribute: "k", identifier: "x", limit: 1, onError: (...a) => errors.push(a) };
  await checkRateLimitFailOpen(options);
  assert.equal(await checkRateLimitFailOpen(options), false);
  assert.equal(errors.length, 0);
});

test("tooManyRequests: 429とCORSヘッダー、messageを返す", () => {
  const r = tooManyRequests("https://example.com", "しばらくしてからお試しください");
  assert.equal(r.statusCode, 429);
  assert.equal(r.headers["Access-Control-Allow-Origin"], "https://example.com");
  assert.deepEqual(JSON.parse(r.body), { message: "しばらくしてからお試しください" });
});

// ---- createRateLimiter（dev-standards#1834） ----
const { createRateLimiter } = require("./dailyRateLimit.js");

function limiterWith({ tableName = "t", ddb = makeFakeDdb(), onError } = {}) {
  return { ddb, limiter: createRateLimiter({ ddb, UpdateItemCommand, tableName, keyAttribute: "limitKey", onError }) };
}
const eventFrom = (ip) => ({ requestContext: { http: { sourceIp: ip } } });

test("createRateLimiter: IP単位の上限を、IPごとに数える", async () => {
  const { limiter } = limiterWith();
  assert.equal(await limiter.isWithinIpLimit(eventFrom("1.1.1.1"), { name: "n", ip: 2 }), true);
  assert.equal(await limiter.isWithinIpLimit(eventFrom("1.1.1.1"), { name: "n", ip: 2 }), true);
  assert.equal(await limiter.isWithinIpLimit(eventFrom("1.1.1.1"), { name: "n", ip: 2 }), false);
  // 別のIPは、別に数える
  assert.equal(await limiter.isWithinIpLimit(eventFrom("2.2.2.2"), { name: "n", ip: 2 }), true);
});

test("createRateLimiter: 全体の総量の上限は、IPに関わらず数える", async () => {
  const { limiter } = limiterWith();
  assert.equal(await limiter.isWithinGlobalLimit({ name: "alert", global: 1 }), true);
  assert.equal(await limiter.isWithinGlobalLimit({ name: "alert", global: 1 }), false);
});

test("createRateLimiter: テーブル名が空なら、制限しない（常にtrue）。関数でも文字列でも指定できる", async () => {
  const { limiter, ddb } = limiterWith({ tableName: () => undefined });
  for (let i = 0; i < 5; i++) assert.equal(await limiter.isWithinIpLimit(eventFrom("1.1.1.1"), { name: "n", ip: 1 }), true);
  assert.equal(ddb.table.size, 0);
  const { limiter: late } = limiterWith({ tableName: () => process.env.TEST_RATE_TABLE });
  process.env.TEST_RATE_TABLE = "late-table"; // 呼び出し時に評価される
  assert.equal(await late.isWithinIpLimit(eventFrom("1.1.1.1"), { name: "n", ip: 1 }), true);
  assert.equal(await late.isWithinIpLimit(eventFrom("1.1.1.1"), { name: "n", ip: 1 }), false);
  delete process.env.TEST_RATE_TABLE;
});

test("createRateLimiter: テーブルへのアクセス失敗は、記録して通す（fail-open）", async () => {
  const errors = [];
  const ddb = { send: async () => { throw new Error("ddb down"); } };
  const { limiter } = limiterWith({ ddb, onError: (...args) => errors.push(args) });
  assert.equal(await limiter.isWithinIpLimit(eventFrom("1.1.1.1"), { name: "n", ip: 1 }), true);
  assert.equal(errors.length, 1);
});

// ---- 短い窓（windowSeconds）。dev-standards#1954 ----
const base = { UpdateItemCommand, tableName: "t", keyAttribute: "k", identifier: "u#q1", limit: 10, windowSeconds: 300 };

test("windowSeconds: 窓の中で、上限まで通り、超えると断る。次の窓で数え直しになる", async () => {
  const ddb = makeFakeDdb();
  let t = Date.UTC(2026, 11, 23, 10, 0, 10); // 窓の頭から10秒
  const now = () => t;
  for (let i = 0; i < 10; i++) assert.equal(await incrementAndCheckDailyLimit({ ...base, ddb, now }), true);
  assert.equal(await incrementAndCheckDailyLimit({ ...base, ddb, now }), false);
  t += 5 * 60 * 1000; // 次の窓
  assert.equal(await incrementAndCheckDailyLimit({ ...base, ddb, now }), true);
});

test("windowSeconds: 識別子ごとに、別々に数える", async () => {
  const ddb = makeFakeDdb();
  const now = () => Date.UTC(2026, 11, 23, 10, 0, 10);
  for (let i = 0; i < 10; i++) await incrementAndCheckDailyLimit({ ...base, ddb, now });
  assert.equal(await incrementAndCheckDailyLimit({ ...base, ddb, now }), false);
  assert.equal(await incrementAndCheckDailyLimit({ ...base, identifier: "u#q2", ddb, now }), true);
});

test("windowSeconds: キーは identifier#w<秒>#<窓の番号>。TTLは、窓の長さ＋1時間（窓より短くしない）", async () => {
  const seen = [];
  const ddb = { send: async (c) => { seen.push(c.input); return {}; } };
  const nowMs = Date.UTC(2026, 11, 23, 10, 0, 10);
  const now = () => nowMs;
  await incrementAndCheckDailyLimit({ ...base, ddb, now });
  await incrementAndCheckDailyLimit({ ...base, ddb, now, ttlSeconds: 10 }); // 窓より短い指定は、窓の長さへ引き上げる
  const bucket = Math.floor(nowMs / 1000 / 300);
  assert.equal(seen[0].Key.k.S, `u#q1#w300#${bucket}`);
  assert.equal(Number(seen[0].ExpressionAttributeValues[":expiresAt"].N), Math.floor(nowMs / 1000) + 300 + 3600);
  assert.equal(Number(seen[1].ExpressionAttributeValues[":expiresAt"].N), Math.floor(nowMs / 1000) + 300);
});

test("windowSeconds: 指定しないときは、これまでどおり、日付のキーと25時間のTTL", async () => {
  const seen = [];
  const ddb = { send: async (c) => { seen.push(c.input); return {}; } };
  const nowMs = Date.UTC(2026, 11, 23, 10, 0, 10);
  await incrementAndCheckDailyLimit({ ...base, windowSeconds: undefined, ddb, now: () => nowMs });
  assert.equal(seen[0].Key.k.S, "u#q1#2026-12-23");
  assert.equal(Number(seen[0].ExpressionAttributeValues[":expiresAt"].N), Math.floor(nowMs / 1000) + 60 * 60 * 25);
});

test("secondsUntilNextWindow: 次の窓までの秒数。窓の頭では、窓の長さ", () => {
  assert.equal(secondsUntilNextWindow(300, Date.UTC(2026, 11, 23, 10, 0, 10)), 290);
  assert.equal(secondsUntilNextWindow(300, Date.UTC(2026, 11, 23, 10, 5, 0)), 300);
  assert.equal(secondsUntilNextWindow(300, Date.UTC(2026, 11, 23, 10, 4, 59, 500)), 1);
});

test("windowSeconds: 同時に50回呼んでも、上限の10回だけが通る", async () => {
  const ddb = makeFakeDdb();
  const now = () => Date.UTC(2026, 11, 23, 10, 0, 10);
  const results = await Promise.all(Array.from({ length: 50 }, () => incrementAndCheckDailyLimit({ ...base, ddb, now })));
  assert.equal(results.filter(Boolean).length, 10);
});
