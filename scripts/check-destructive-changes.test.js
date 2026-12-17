"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseServerlessPrintOutput, findDestructiveChanges, parseArgs, run } = require("./check-destructive-changes.js");

function table(props = {}) {
  return {
    Type: "AWS::DynamoDB::Table",
    Properties: {
      TableName: "items",
      KeySchema: [{ AttributeName: "pk", KeyType: "HASH" }],
      AttributeDefinitions: [{ AttributeName: "pk", AttributeType: "S" }],
      ...props,
    },
  };
}
const config = (resources) => ({ resources: { Resources: resources } });

test("parseServerlessPrintOutput: ANSIと前後のノイズを取り除いてJSONを読む", () => {
  const output = "\u001b[32mresolving...\u001b[0m\n{\"resources\":{\"Resources\":{}}}\n";
  assert.deepEqual(parseServerlessPrintOutput(output), { resources: { Resources: {} } });
  assert.throws(() => parseServerlessPrintOutput("no json here"), /JSONが見つかりません/);
});

test("findDestructiveChanges: 変更なし・新規追加のみは空", () => {
  assert.deepEqual(findDestructiveChanges(config({ Items: table() }), config({ Items: table() })), []);
  assert.deepEqual(findDestructiveChanges(config({}), config({ Items: table() })), []);
  assert.deepEqual(findDestructiveChanges({}, {}), []);
});

test("findDestructiveChanges: DynamoDBテーブルの削除・TableName・KeySchema・AttributeDefinitions変更を検出する", () => {
  const prev = config({ Items: table() });
  assert.match(findDestructiveChanges(prev, config({}))[0], /削除されています/);
  assert.match(findDestructiveChanges(prev, config({ Items: table({ TableName: "items2" }) }))[0], /TableName/);
  assert.match(
    findDestructiveChanges(prev, config({ Items: table({ KeySchema: [{ AttributeName: "id", KeyType: "HASH" }] }) }))[0],
    /KeySchema/
  );
  assert.match(
    findDestructiveChanges(prev, config({ Items: table({ AttributeDefinitions: [{ AttributeName: "pk", AttributeType: "N" }] }) }))[0],
    /AttributeDefinitions/
  );
});

test("findDestructiveChanges: DynamoDB以外の削除とType変更も検出する", () => {
  const bucket = { Type: "AWS::S3::Bucket", Properties: {} };
  assert.match(findDestructiveChanges(config({ Assets: bucket }), config({}))[0], /AWS::S3::Bucket/);
  assert.match(findDestructiveChanges(config({ Assets: bucket }), config({ Assets: table() }))[0], /置き換え/);
  // 同Typeの通常のプロパティ変更は対象外
  assert.deepEqual(
    findDestructiveChanges(config({ Assets: bucket }), config({ Assets: { Type: "AWS::S3::Bucket", Properties: { VersioningConfiguration: { Status: "Enabled" } } } })),
    []
  );
});

test("parseArgs: 既定値と上書き、不明な引数はエラー", () => {
  assert.deepEqual(parseArgs([]), { dir: "backend", config: "serverless.yml", base: "HEAD", strict: false });
  assert.deepEqual(parseArgs(["--dir", "infra", "--base", "origin/main", "--strict"]), {
    dir: "infra",
    config: "serverless.yml",
    base: "origin/main",
    strict: true,
  });
  assert.throws(() => parseArgs(["--unknown"]), /不明な引数/);
  assert.throws(() => parseArgs(["--dir"]), /値が未指定/);
});

// run()をfake execで回す。dirは一時ディレクトリを使い、一時ファイルの後始末も確かめる
function runWith({ current, previous, env = {}, argv = [], execError } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "destructive-"));
  const errors = [];
  const exec = (command, args) => {
    if (execError) throw execError;
    if (command === "git") return "previous-yaml";
    const configName = args[args.indexOf("--config") + 1];
    return JSON.stringify(configName.includes(".old.") ? previous : current);
  };
  const code = run(["--dir", dir, ...argv], { exec, log: () => {}, errorLog: (m) => errors.push(m), env });
  const leftovers = fs.readdirSync(dir);
  fs.rmSync(dir, { recursive: true, force: true });
  return { code, errors, leftovers };
}

test("run: 破壊的変更があれば1、FORCE_DEPLOY=trueなら警告して0、一時ファイルは残らない", () => {
  const changed = { current: config({}), previous: config({ Items: table() }) };
  const blocked = runWith(changed);
  assert.equal(blocked.code, 1);
  assert.match(blocked.errors.join("\n"), /破壊的変更が検出されました/);
  assert.deepEqual(blocked.leftovers, []);
  assert.equal(runWith({ ...changed, env: { FORCE_DEPLOY: "true" } }).code, 0);
  assert.equal(runWith({ current: config({ Items: table() }), previous: config({ Items: table() }) }).code, 0);
});

test("run: 解決失敗は既定で警告して0、--strictでは1", () => {
  const execError = new Error("serverless not found");
  assert.equal(runWith({ execError }).code, 0);
  assert.equal(runWith({ execError, argv: ["--strict"] }).code, 1);
});
