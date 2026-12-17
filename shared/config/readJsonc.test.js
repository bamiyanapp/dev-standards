import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readJsonc } from "./readJsonc.js";

function withTempFile(content, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "read-jsonc-"));
  const file = path.join(dir, "config.json");
  fs.writeFileSync(file, content);
  try {
    return fn(file);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("readJsonc: コメントの無いJSONをそのまま読む", () => {
  withTempFile('{"a": 1}', (file) => assert.deepEqual(readJsonc(file), { a: 1 }));
});

test("readJsonc: 行コメントとブロックコメントを除いて読む", () => {
  const content = ['{', '  // 行コメント', '  /* ブロック', '     コメント */', '  "a": "https://example.com"', '}'].join("\n");
  withTempFile(content, (file) => assert.deepEqual(readJsonc(file), { a: "https://example.com" }));
});
