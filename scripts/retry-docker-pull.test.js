"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const script = path.join(__dirname, "retry-docker-pull.sh");

/** 指定した回数だけ失敗する、偽の docker を使って実行する */
function run(failures, errorText = "toomanyrequests: Data limit exceeded") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "retry-pull-"));
  const count = path.join(dir, "count");
  const summary = path.join(dir, "summary");
  fs.writeFileSync(
    path.join(dir, "docker"),
    `#!/usr/bin/env bash\necho x >> "${count}"\nif [ "$(wc -l < "${count}")" -le ${failures} ]; then echo "${errorText}" >&2; exit 1; fi\n`,
    { mode: 0o755 },
  );
  const result = spawnSync("bash", [script, "example/image:1"], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, RETRY_WAITS: "0 0", GITHUB_STEP_SUMMARY: summary },
  });
  const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
  const calls = read(count).trim().split("\n").length;
  const out = { status: result.status, stdout: result.stdout, summary: read(summary), calls };
  fs.rmSync(dir, { recursive: true, force: true });
  return out;
}

test("1回目で取得できたら、再試行しない", () => {
  const r = run(0);
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.calls, 1);
});

test("2回目で取得できたら、成功する", () => {
  const r = run(1);
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.calls, 2);
});

test("3回とも失敗したら、取得量の上限が原因だと、ログとSummaryに書く", () => {
  const r = run(3);
  assert.strictEqual(r.status, 1);
  assert.strictEqual(r.calls, 3);
  assert.match(r.stdout, /::error::.*toomanyrequests/);
  assert.match(r.summary, /3回とも失敗.*toomanyrequests/);
});

test("上限ではない失敗は、上限とは書かない", () => {
  const r = run(3, "manifest unknown");
  assert.strictEqual(r.status, 1);
  assert.doesNotMatch(r.summary, /toomanyrequests/);
});
