import test from "node:test";
import assert from "node:assert/strict";
import { readYamlList } from "./readYamlList.js";

const YAML = `custom:
  region: ap-northeast-1
  allowedOrigins:
    - https://app.example.com # 本番
    - "http://localhost:5173"
    - 'http://localhost:4173'

    # コメント行と空行は、読み飛ばす
    - https://last.example.com
  other: value
`;

test("キー直下の一覧を、順に読む（コメント・引用符を除く）", () => {
  assert.deepEqual(readYamlList(YAML, "allowedOrigins"), ["https://app.example.com", "http://localhost:5173", "http://localhost:4173", "https://last.example.com"]);
});

test("一覧が終わったら、次のキーの手前で止まる", () => {
  assert.equal(readYamlList(YAML, "allowedOrigins").includes("value"), false);
});

test("キーが無ければ、例外を投げる（空配列同士で通らないようにする）", () => {
  assert.throws(() => readYamlList(YAML, "missing"), /missing/);
});

test("キーの直後に一覧が無ければ、空配列を返す", () => {
  assert.deepEqual(readYamlList("a:\n  b: 1\n", "a"), []);
});

test("CRLFの改行にも対応する", () => {
  assert.deepEqual(readYamlList("k:\r\n  - a\r\n  - b\r\n", "k"), ["a", "b"]);
});
