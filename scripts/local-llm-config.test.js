"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { DEFAULT_FILE, validateConfig } = require("./local-llm-config.js");

const HASH = "a".repeat(64);
const filled = {
  model: { url: "https://example.com/model.gguf", sha256: HASH },
  engine: { url: "https://example.com/engine.tar.gz", sha256: HASH.replace(/a/g, "b") },
};

function run(config) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "llm-config-")), "c.json");
  fs.writeFileSync(file, JSON.stringify(config));
  return spawnSync("node", [path.join(__dirname, "local-llm-config.js"), "export", file], { encoding: "utf8" });
}

test("設定ファイルは、全て空（未設定）か、全て正しい形のどちらかである", () => {
  const verdict = validateConfig(JSON.parse(fs.readFileSync(DEFAULT_FILE, "utf8")));
  assert.deepEqual(verdict.reasons, []);
});

test("validateConfig: 全て正しければ ok、全て空なら未設定", () => {
  assert.equal(validateConfig(filled).ok, true);
  const empty = { model: { url: "", sha256: "" }, engine: { url: "", sha256: "" } };
  assert.deepEqual({ ok: validateConfig(empty).ok, unset: validateConfig(empty).unset }, { ok: false, unset: true });
});

test("validateConfig: 一部だけ・http・記号入りのURL・短いハッシュは、不正にする", () => {
  const cases = [
    { ...filled, engine: { url: "", sha256: "" } },
    { ...filled, model: { ...filled.model, url: "http://example.com/m.gguf" } },
    { ...filled, model: { ...filled.model, url: "https://example.com/m.gguf; rm -rf /" } },
    { ...filled, model: { ...filled.model, url: "https://example.com/$(id)" } },
    { ...filled, model: { ...filled.model, sha256: "abc" } },
    { ...filled, model: { ...filled.model, sha256: HASH.toUpperCase() } },
    {},
  ];
  for (const config of cases) {
    const verdict = validateConfig(config);
    assert.equal(verdict.ok, false, JSON.stringify(config));
  }
});

test("export: 正しければ GITHUB_OUTPUT 用の行を出し、未設定・不正は1で終わる", () => {
  const ok = run(filled);
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /^model_url=https:\/\/example\.com\/model\.gguf$/m);
  assert.match(ok.stdout, new RegExp(`^engine_sha256=${"b".repeat(64)}$`, "m"));
  const unset = run({ model: { url: "", sha256: "" }, engine: { url: "", sha256: "" } });
  assert.equal(unset.status, 1);
  assert.match(unset.stderr, /未設定/);
  const bad = run({ ...filled, model: { ...filled.model, sha256: "abc" } });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /不正/);
});
