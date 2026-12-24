"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { SECRET_VALUE_PATTERNS, countSecretValues, maskSecretValues } = require("./secret-value-patterns.js");

// 値は、組み立てて作る。そのまま書くと、このファイル自身がsecret-scan（gitleaks）に検知される
const OPAQUE = "aB3".repeat(8);
const SAMPLES = {
  "private-key": ["-----BEGIN RSA", "PRIVATE KEY-----"].join(" "),
  "aws-access-key-id": "AKIA" + "Z7".repeat(8),
  "github-token": "ghp_" + "aB3".repeat(12),
  "google-api-key": "AIza" + "aB3-_".repeat(7),
  "slack-token": "xoxb-" + "12ab-".repeat(4),
  "sk-key": "sk-" + "aB3".repeat(8),
  jwt: ["eyJ" + "a1".repeat(8), "b2".repeat(8), "c3".repeat(8)].join("."),
  bearer: "Bearer " + "a1".repeat(10),
  "basic-auth": "Authorization: Basic " + "a1".repeat(8),
  "line-id": "U" + "0a".repeat(16),
  "opaque-token": OPAQUE,
};

test("すべての値の形に、一致する例があり、1つの値を二重に数えない", () => {
  assert.deepEqual(Object.keys(SAMPLES).sort(), SECRET_VALUE_PATTERNS.map((p) => p.id).sort());
  for (const [id, sample] of Object.entries(SAMPLES)) {
    assert.deepEqual(countSecretValues(`{"value":"${sample}"}`), { [id]: 1 }, id);
  }
});

test("1行に複数あれば、その数を数える", () => {
  assert.deepEqual(countSecretValues(`${OPAQUE} ${SAMPLES["line-id"]} ${OPAQUE}`), { "opaque-token": 2, "line-id": 1 });
});

test("ログによく出る、秘密情報でない文字列には一致しない", () => {
  for (const line of [
    `Download action repository 'actions/checkout@v7' (SHA:${"0a".repeat(20)})`,
    `node-cache-Linux-x64-npm-${"9f".repeat(32)}`,
    "123e4567-e89b-12d3-a456-426614174000",
    "AUTHORIZATION: basic ***",
    "Authorization: Bearer ***",
    "Authorization: Bearer ${GITHUB_TOKEN}",
    "ACTIONS_ID_TOKEN_REQUEST_URL_FOR_TEST_2",
    "dist/assets/m-plus-rounded-1c-latin-700-normal-DpYetMpZ.woff2",
    "risk-assessment-for-dependencies-2026",
  ]) {
    assert.deepEqual(countSecretValues(line), {}, line);
  }
});

test("maskSecretValuesは、値だけを伏せる", () => {
  assert.equal(maskSecretValues(`test (${OPAQUE}, node 26)`), "test (***, node 26)");
});
