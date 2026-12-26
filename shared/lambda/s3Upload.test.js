"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { checkUpload, issueUploadUrl, selectOrphans } = require("./s3Upload.js");

test("checkUpload: 容量超過と形式違いを落とす", () => {
  assert.throws(() => checkUpload({ contentType: "image/png", sizeBytes: 20 * 1024 * 1024 }), /10MB以内/);
  assert.throws(() => checkUpload({ contentType: "application/pdf", sizeBytes: 100 }), /形式/);
  assert.ok(checkUpload({ contentType: "image/jpeg", sizeBytes: 100 }));
});

test("issueUploadUrl: 期限付きの署名付きURLを発行する", async () => {
  const result = await issueUploadUrl({
    contentType: "image/png",
    sizeBytes: 100,
    keyFor: () => "uploads/abc.png",
    sign: async ({ key, expiresInSeconds }) => `https://example.com/${key}?expires=${expiresInSeconds}`,
  });
  assert.equal(result.key, "uploads/abc.png");
  assert.match(result.url, /expires=300/);
  assert.equal(result.expiresInSeconds, 300);
});

test("selectOrphans: 猶予を過ぎた未参照だけを選ぶ", () => {
  const now = Date.parse("2026-12-27T00:00:00Z");
  const objects = [
    { key: "a", lastModified: "2026-12-20T00:00:00Z" },
    { key: "b", lastModified: "2026-12-20T00:00:00Z" },
    { key: "c", lastModified: "2026-12-26T12:00:00Z" },
  ];
  assert.deepEqual(selectOrphans(objects, new Set(["b"]), { now }), ["a"]);
});
