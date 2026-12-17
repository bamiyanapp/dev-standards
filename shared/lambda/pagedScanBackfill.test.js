"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { pagedScanBackfill } = require("./pagedScanBackfill.js");

class ScanCommand { constructor(input) { this.input = input; } }
class UpdateCommand { constructor(input) { this.input = input; } }

// pages: Scanが返すページの配列（各ページ: { Items, LastEvaluatedKey? }）。conditionFailIds: 条件失敗にするid
function fakeDdb({ pages, conditionFailIds = [], failId = null }) {
  const calls = { scans: [], updates: [] };
  let scanIndex = 0;
  return {
    calls,
    send: async (command) => {
      if (command instanceof ScanCommand) {
        calls.scans.push(command.input);
        return pages[scanIndex++];
      }
      const id = command.input.Key.id;
      if (id === failId) throw Object.assign(new Error("boom"), { name: "ProvisionedThroughputExceededException" });
      if (conditionFailIds.includes(id)) throw Object.assign(new Error("conditional"), { name: "ConditionalCheckFailedException" });
      calls.updates.push(id);
      return {};
    },
  };
}
const run = (ddb, over = {}) => {
  const logs = [];
  const promise = pagedScanBackfill({
    ddb, ScanCommand, UpdateCommand, tableName: "t", logLabel: "Backfilled x",
    shouldSkip: (item) => item.done === true,
    buildUpdate: (item) => ({ TableName: "t", Key: { id: item.id }, ConditionExpression: "attribute_not_exists(newField)" }),
    log: (message) => logs.push(message),
    ...over,
  });
  return { promise, logs };
};

test("全ページをたどり、補完済みを除いて更新し、更新した件数を返す", async () => {
  const ddb = fakeDdb({ pages: [
    { Items: [{ id: "a" }, { id: "b", done: true }], LastEvaluatedKey: { id: "b" } },
    { Items: [{ id: "c" }] },
  ] });
  const { promise, logs } = run(ddb);
  assert.equal(await promise, 2);
  assert.deepEqual(ddb.calls.updates, ["a", "c"]);
  assert.equal(ddb.calls.scans[0].ExclusiveStartKey, undefined);
  assert.deepEqual(ddb.calls.scans[1].ExclusiveStartKey, { id: "b" });
  assert.match(logs[0], /Backfilled x for 2 item\(s\), skipped 0/);
});

test("ライブトラフィックが先に書いた（条件失敗）アイテムは、数えて続ける", async () => {
  const ddb = fakeDdb({ pages: [{ Items: [{ id: "a" }, { id: "b" }, { id: "c" }] }], conditionFailIds: ["b"] });
  const { promise, logs } = run(ddb);
  assert.equal(await promise, 2);
  assert.match(logs[0], /for 2 item\(s\), skipped 1 item\(s\)/);
});

test("条件失敗以外の例外は、投げる", async () => {
  const ddb = fakeDdb({ pages: [{ Items: [{ id: "a" }] }], failId: "a" });
  await assert.rejects(run(ddb).promise, /boom/);
});

test("空のテーブル・Itemsが無い応答でも、0件で終わる", async () => {
  assert.equal(await run(fakeDdb({ pages: [{}] })).promise, 0);
  assert.equal(await run(fakeDdb({ pages: [{ Items: [] }] })).promise, 0);
});

test("全件が補完済みなら、更新しない", async () => {
  const ddb = fakeDdb({ pages: [{ Items: [{ id: "a", done: true }] }] });
  assert.equal(await run(ddb).promise, 0);
  assert.deepEqual(ddb.calls.updates, []);
});

test("ConditionExpressionが無いbuildUpdateは例外を投げる（無条件上書き防止）", async () => {
  const ddb = fakeDdb({ pages: [{ Items: [{ id: "a" }] }] });
  await assert.rejects(
    run(ddb, { buildUpdate: (item) => ({ TableName: "t", Key: { id: item.id } }) }).promise,
    /ConditionExpression/,
  );
  assert.deepEqual(ddb.calls.updates, []);
});

test("必須引数が無ければ例外を投げる", async () => {
  await assert.rejects(pagedScanBackfill({}), /ddb/);
  const ddb = fakeDdb({ pages: [{ Items: [] }] });
  await assert.rejects(
    pagedScanBackfill({ ddb, ScanCommand, UpdateCommand, tableName: "t" }),
    /buildUpdate/,
  );
});

test("shouldSkip・logLabelの既定値とlogger指定でも動く", async () => {
  const ddb = fakeDdb({ pages: [{ Items: [{ id: "a", done: true }] }] });
  const logs = [];
  const count = await pagedScanBackfill({
    ddb, ScanCommand, UpdateCommand, tableName: "t",
    buildUpdate: (item) => ({ TableName: "t", Key: { id: item.id }, ConditionExpression: "attribute_not_exists(newField)" }),
    logger: { log: (message) => logs.push(message) },
  });
  assert.equal(count, 1);
  assert.match(logs[0], /^Backfilled for 1 item\(s\), skipped 0/);
});
