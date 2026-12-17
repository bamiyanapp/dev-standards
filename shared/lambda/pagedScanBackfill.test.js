"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { pagedScanBackfill } = require("./pagedScanBackfill.js");

class FakeScan { constructor(input) { this.input = input; this.kind = "scan"; } }
class FakeUpdate { constructor(input) { this.input = input; this.kind = "update"; } }

// pages: Scan応答の配列。updateResults: item.id -> Error（条件不一致等）
function fakeDdb(pages, updateResults = {}) {
  const inputs = [];
  let i = 0;
  return {
    inputs,
    send: async (command) => {
      inputs.push(command);
      if (command.kind === "scan") return pages[i++];
      const err = updateResults[command.input.Key.id];
      if (err) throw err;
      return {};
    },
  };
}
const base = (ddb) => ({
  ddb, ScanCommand: FakeScan, UpdateCommand: FakeUpdate, tableName: "t",
  shouldSkip: (item) => item.done === true,
  buildUpdate: (item) => ({
    TableName: "t", Key: { id: item.id },
    ConditionExpression: "attribute_not_exists(newField)",
    UpdateExpression: "set newField = :v", ExpressionAttributeValues: { ":v": item.id * 10 },
  }),
  logLabel: "Backfilled newField", logger: { log: () => {} },
});

test("ページングしながら更新し、移行済みはskip、条件不一致はskippedとして数える", async () => {
  const condErr = new Error("cond"); condErr.name = "ConditionalCheckFailedException";
  const ddb = fakeDdb(
    [{ Items: [{ id: 1 }, { id: 2, done: true }], LastEvaluatedKey: { id: 2 } }, { Items: [{ id: 3 }] }],
    { 3: condErr },
  );
  assert.deepEqual(await pagedScanBackfill(base(ddb)), { updatedCount: 1, skippedCount: 1 });
  const scans = ddb.inputs.filter((c) => c.kind === "scan");
  assert.deepEqual(scans[1].input.ExclusiveStartKey, { id: 2 });
});

test("ConditionExpressionが無いbuildUpdateは例外を投げる（無条件上書き防止）", async () => {
  const ddb = fakeDdb([{ Items: [{ id: 1 }] }]);
  await assert.rejects(
    pagedScanBackfill({ ...base(ddb), buildUpdate: (item) => ({ TableName: "t", Key: { id: item.id } }) }),
    /ConditionExpression/,
  );
});

test("条件不一致以外のエラーは握りつぶさず投げる。必須引数が無ければ例外", async () => {
  const ddb = fakeDdb([{ Items: [{ id: 1 }] }], { 1: new Error("boom") });
  await assert.rejects(pagedScanBackfill(base(ddb)), /boom/);
  await assert.rejects(pagedScanBackfill({}), /ddb/);
});
