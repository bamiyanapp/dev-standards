// 一時: 結合ジョブの検証用（bamiyanapp/dev-standards#1884）。検証後に、ディレクトリごと削除する
const test = require("node:test");
const assert = require("node:assert/strict");

const endpoint = process.env.DYNAMODB_ENDPOINT;
const call = (target, body) =>
  fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-amz-json-1.0",
      "X-Amz-Target": `DynamoDB_20120810.${target}`,
      "X-Amz-Date": "20260101T000000Z",
      Authorization: "AWS4-HMAC-SHA256 Credential=dummy/20260101/us-east-1/dynamodb/aws4_request, SignedHeaders=host, Signature=x",
    },
    body: JSON.stringify(body),
  });

test("環境変数が渡っている", () => {
  assert.equal(endpoint, "http://localhost:8000");
  assert.equal(process.env.AWS_ENDPOINT_URL_DYNAMODB, "http://localhost:8000");
  assert.equal(process.env.AWS_REGION, "us-east-1");
  assert.equal(process.env.AWS_ACCESS_KEY_ID, "dummy");
});

test("条件付き書き込みは、2回目が失敗する（偽物では見えない動作）", async () => {
  const create = await call("CreateTable", {
    TableName: "tbl", BillingMode: "PAY_PER_REQUEST",
    AttributeDefinitions: [{ AttributeName: "pk", AttributeType: "S" }],
    KeySchema: [{ AttributeName: "pk", KeyType: "HASH" }],
  });
  assert.equal(create.status, 200, await create.clone().text());
  const put = () => call("PutItem", {
    TableName: "tbl", Item: { pk: { S: "a" } }, ConditionExpression: "attribute_not_exists(pk)",
  });
  const first = await put();
  assert.equal(first.status, 200, await first.clone().text());
  const second = await put();
  assert.equal(second.status, 400);
  assert.match((await second.json()).__type, /ConditionalCheckFailedException/);
});
