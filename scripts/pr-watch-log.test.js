"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const { candidateFiles, candidateSection, condenseLog, packLogs } = require("./pr-watch-log.js");
const { tailLog } = require("./pr-watch-steps.js");

const noise = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `noise ${from + i}`);
const run = (lines, maxBytes = 60_000) => {
  const log = lines.join("\n");
  return condenseLog(log, maxBytes, tailLog(log, maxBytes));
};

test("失敗したテスト名とエラー行を、前後3行つきで残し、それ以外は省く", () => {
  const lines = [...noise(1, 99), "✖ 足し算が合わない (3.2ms)", "AssertionError: expected 3 to equal 4", ...noise(100, 299)];
  const { text, condensed } = run(lines);
  assert.equal(condensed, true);
  const kept = text.split("\n");
  assert.ok(kept.includes("✖ 足し算が合わない (3.2ms)"));
  assert.ok(kept.includes("AssertionError: expected 3 to equal 4"));
  assert.ok(kept.includes("noise 97") && kept.includes("noise 102"), "前後3行が残る");
  assert.ok(!kept.includes("noise 96") && !kept.includes("noise 103"), "前後3行より外は省く");
  assert.ok(!kept.includes("noise 50") && !kept.includes("noise 200"), "離れた行は省く");
  assert.ok(kept.includes("…"), "省いた箇所は、区切りの行にする");
});

test("近い要点の行は、1つの範囲にまとまり、区切りが入らない", () => {
  const lines = [...noise(1, 50), "not ok 1 - a", "noise x", "not ok 2 - b", ...noise(51, 300)];
  const { text } = run(lines);
  const between = text.slice(text.indexOf("not ok 1 - a"), text.indexOf("not ok 2 - b"));
  assert.ok(!between.includes("…"));
});

test("ログの末尾30行は、必ず残る（終了時の状況を落とさない）", () => {
  const lines = [...noise(1, 10), "Error: boom", ...noise(11, 300), "Process completed with exit code 1."];
  const { text } = run(lines);
  const kept = text.split("\n");
  assert.equal(kept.at(-1), "Process completed with exit code 1.");
  assert.ok(kept.includes("noise 272") && !kept.includes("noise 271"), "末尾30行だけが残る");
});

test("上限を超えるときは、古い要点から削り、新しい要点と末尾を残す", () => {
  const early = Array.from({ length: 30 }, (_, i) => `Error: early failure ${i} ${"x".repeat(60)}`);
  const late = Array.from({ length: 5 }, (_, i) => `Error: late failure ${i}`);
  const lines = [...noise(1, 100), ...early, ...noise(101, 200), ...late, ...noise(201, 300), "Process completed with exit code 1."];
  const { text, condensed } = run(lines, 2_000);
  assert.equal(condensed, true);
  assert.ok(Buffer.byteLength(text) <= 2_000);
  assert.ok(text.includes("late failure 4"), "新しい要点は残る");
  assert.ok(!text.includes("early failure 0 "), "古い要点から削る");
  assert.ok(text.endsWith("Process completed with exit code 1."));
});

test("要点の行が無いときは、末尾の結果と同じにする", () => {
  const lines = noise(1, 300);
  const log = lines.join("\n");
  const result = condenseLog(log, 60_000, tailLog(log));
  assert.equal(result.condensed, false);
  assert.equal(result.text, tailLog(log));
});

test("絞った結果が、末尾の結果より短くならないときも、末尾の結果と同じにする", () => {
  const log = ["Error: short", "Process completed with exit code 1."].join("\n");
  const result = condenseLog(log, 60_000, tailLog(log));
  assert.equal(result.condensed, false);
  assert.equal(result.text, tailLog(log));
});

test("色の指定（ANSI）は残さない", () => {
  const lines = [...noise(1, 100), "\u001b[31m✖ 赤い失敗 (1ms)\u001b[0m", ...noise(101, 300)];
  const { text } = run(lines);
  assert.ok(text.includes("✖ 赤い失敗 (1ms)"));
  assert.ok(!text.includes("\u001b"));
});

test("ファイル:行:列 の形の行も、要点として残す", () => {
  const lines = [...noise(1, 100), "scripts/foo.js:12:5 problem here", ...noise(101, 300)];
  const { text } = run(lines);
  assert.ok(text.split("\n").includes("scripts/foo.js:12:5 problem here"));
});

test("packLogs: 実行ごとに見出しをつけ、絞ったときだけ注記を足し、元と渡したバイト数を返す", () => {
  const long = [...noise(1, 100), "Error: boom", ...noise(101, 300)].join("\n");
  const short = "AssertionError: tiny";
  const { log, before, after } = packLogs(
    [
      { name: "CI", id: 11, log: long },
      { name: "Lint", id: 12, log: short },
    ],
    60_000,
    tailLog,
  );
  assert.match(log, /=== CI（実行 11）===\n（失敗ログを絞って渡した。全文は gh run view 11 --log-failed）\n/);
  assert.match(log, /=== Lint（実行 12）===\nAssertionError: tiny$/, "短いログは、注記をつけず、そのまま渡す");
  assert.equal(before, Buffer.byteLength(long) + Buffer.byteLength(short));
  assert.ok(after < before, "絞ったので、渡す量は、元より少ない");
});

const present = (...paths) => ({ exists: (path) => paths.includes(path) });

test("候補: path:行:列 と at ... (path:行:列) から、出てきた順に取れる", () => {
  const log = ["scripts/a.js:10:5 - error no-undef", "    at run (scripts/b.js:3:9)", "    at node:internal/modules/cjs/loader:1228:14"].join("\n");
  assert.deepEqual(candidateFiles(log, present("scripts/a.js", "scripts/b.js")), ["scripts/a.js", "scripts/b.js"]);
});

test("候補: 実行環境の絶対パスは相対パスになり、node_modules とリポジトリの外は除く", () => {
  const log = [
    "/home/runner/work/repo/repo/scripts/a.js:1:2",
    "file:///home/runner/work/repo/repo/scripts/b.js:3:4",
    "node_modules/x/y.js:3:4",
    "/usr/lib/node/z.js:5:6",
    "../out/w.js:1:1",
  ].join("\n");
  const checked = [];
  const exists = (path) => (checked.push(path), true);
  assert.deepEqual(candidateFiles(log, { exists }), ["scripts/a.js", "scripts/b.js"]);
  assert.deepEqual(checked, ["scripts/a.js", "scripts/b.js"], "除いたパスは、存在の確認にも出さない");
});

test("候補: 失敗したテストのファイルから、対応する本体が、存在するときだけ足される", () => {
  const log = "✖ scripts/foo.test.js (3.2ms)\nnot ok 2 - scripts/bar.test.js";
  assert.deepEqual(
    candidateFiles(log, present("scripts/foo.test.js", "scripts/foo.js", "scripts/bar.test.js")),
    ["scripts/foo.test.js", "scripts/foo.js", "scripts/bar.test.js"],
  );
  const noise = "info: scripts/baz.test.js をスキップ";
  assert.deepEqual(candidateFiles(noise, present("scripts/baz.test.js")), [], "テストの結果の行でなければ、拾わない");
});

test("候補: 存在しないパスは除き、重複は1つにし、最大8件で切る", () => {
  const paths = Array.from({ length: 10 }, (_, i) => `src/f${i}.js`);
  const log = [...paths, paths[0], "ghost.js:1:1"].map((path) => (path.includes(":") ? path : `${path}:1:1`)).join("\n");
  assert.deepEqual(candidateFiles(log, present(...paths)), paths.slice(0, 8));
  assert.deepEqual(candidateFiles(log, { ...present(...paths), max: 3 }), paths.slice(0, 3));
});

test("候補: パスが出ないログでは、空になり、渡す文には何も足さない", () => {
  assert.deepEqual(candidateFiles("AssertionError: expected 3 to equal 4\n2026-12-29T00:47:33Z", present()), []);
  assert.equal(candidateSection([]), "");
  assert.match(candidateSection(["a.js", "b.js"]), /関係しそうなファイル[\s\S]*- a\.js\n- b\.js$/);
});
