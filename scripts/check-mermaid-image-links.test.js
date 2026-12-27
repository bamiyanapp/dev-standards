"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { countImageLinksForFile, countBlocksBySourceFile, findMismatches, manifestFor, registeredPaths } = require("./check-mermaid-image-links.js");

test("countImageLinksForFile: 単一図（無番号）のリンクを数える", () => {
  const markdown = "![Architecture (rendered)](https://raw.githubusercontent.com/x/y/docs-diagrams/latest/foo.png)";
  assert.equal(countImageLinksForFile(markdown, "foo"), 1);
});

test("countImageLinksForFile: 複数図（連番）のリンクを数える", () => {
  const markdown = [
    "![A (rendered)](https://raw.githubusercontent.com/x/y/docs-diagrams/latest/foo-1.png)",
    "![B (rendered)](https://raw.githubusercontent.com/x/y/docs-diagrams/latest/foo-2.png)",
  ].join("\n\n");
  assert.equal(countImageLinksForFile(markdown, "foo"), 2);
});

test("countImageLinksForFile: 無関係な他ファイルのリンクはカウントしない", () => {
  const markdown = "![other](https://raw.githubusercontent.com/x/y/docs-diagrams/latest/foobar.png)";
  assert.equal(countImageLinksForFile(markdown, "foo"), 0);
});

test("countImageLinksForFile: クエリ文字列付き（キャッシュバスティング）のリンクも数える", () => {
  const markdown = "![A](https://raw.githubusercontent.com/x/y/docs-diagrams/latest/foo-1.png?v=abc123)";
  assert.equal(countImageLinksForFile(markdown, "foo"), 1);
});

test("countImageLinksForFile: リンクが無ければ0を返す", () => {
  assert.equal(countImageLinksForFile("本文のみ", "foo"), 0);
});

test("countBlocksBySourceFile: sourceFileごとのエントリ数を集計する", () => {
  const manifest = [
    { sourceFile: "docs/a.md", index: 1, fileName: "a.png" },
    { sourceFile: "docs/b.md", index: 1, fileName: "b-1.png" },
    { sourceFile: "docs/b.md", index: 2, fileName: "b-2.png" },
  ];
  const counts = countBlocksBySourceFile(manifest);
  assert.equal(counts.get("docs/a.md"), 1);
  assert.equal(counts.get("docs/b.md"), 2);
});

test("findMismatches: ブロック数とリンク数が一致する場合は空配列を返す", () => {
  const manifest = [
    { sourceFile: "docs/a.md", index: 1, fileName: "a.png" },
    { sourceFile: "docs/b.md", index: 1, fileName: "b-1.png" },
    { sourceFile: "docs/b.md", index: 2, fileName: "b-2.png" },
  ];
  const files = {
    "docs/a.md": "![A](https://x/docs-diagrams/latest/a.png)",
    "docs/b.md": "![B1](https://x/docs-diagrams/latest/b-1.png)\n![B2](https://x/docs-diagrams/latest/b-2.png)",
  };
  const mismatches = findMismatches(manifest, { readFileImpl: (p) => files[p] });
  assert.deepEqual(mismatches, []);
});

test("findMismatches: ブロック数より画像リンク数が少ないファイルを検出する（issue #1101の再現ケース）", () => {
  const manifest = [
    { sourceFile: "docs/ci-cd/cicd-security/cicd-pipeline-specification/cicd-pipeline-specification-01.md", index: 1, fileName: "cicd-pipeline-specification-01-1.png" },
    { sourceFile: "docs/ci-cd/cicd-security/cicd-pipeline-specification/cicd-pipeline-specification-01.md", index: 2, fileName: "cicd-pipeline-specification-01-2.png" },
    { sourceFile: "docs/ci-cd/cicd-security/cicd-pipeline-specification/cicd-pipeline-specification-01.md", index: 3, fileName: "cicd-pipeline-specification-01-3.png" },
  ];
  const files = {
    "docs/ci-cd/cicd-security/cicd-pipeline-specification/cicd-pipeline-specification-01.md": "![Architecture](https://x/docs-diagrams/latest/cicd-pipeline-specification-01.png)",
  };
  const mismatches = findMismatches(manifest, { readFileImpl: (p) => files[p] });
  // stale（無番号のまま残った旧リンク）も`<baseName>.png`としてマッチするため1件と数える。
  // 3個のブロックに対し1件しかないため不一致として検出される
  assert.deepEqual(mismatches, [
    { sourceFile: "docs/ci-cd/cicd-security/cicd-pipeline-specification/cicd-pipeline-specification-01.md", blockCount: 3, linkCount: 1 },
  ]);
});

test("findMismatches: 複数ファイルのうち不一致のものだけを返す", () => {
  const manifest = [
    { sourceFile: "docs/a.md", index: 1, fileName: "a.png" },
    { sourceFile: "docs/b.md", index: 1, fileName: "b.png" },
  ];
  const files = {
    "docs/a.md": "![A](https://x/docs-diagrams/latest/a.png)",
    "docs/b.md": "リンク無し",
  };
  const mismatches = findMismatches(manifest, { readFileImpl: (p) => files[p] });
  assert.deepEqual(mismatches, [{ sourceFile: "docs/b.md", blockCount: 1, linkCount: 0 }]);
});

test("manifestFor: 図が1個なら<名前>.png、複数なら<名前>-N.pngとする（CIの描画と同じ規則）", () => {
  const files = {
    "docs/a.md": "```mermaid\ngraph TD\n```\n",
    "docs/b/c.md": "```mermaid\ngraph TD\n```\n\n本文\n\n```mermaid\nflowchart LR\n```\n",
  };
  const manifest = manifestFor(["docs/a.md", "docs/b/c.md"], { readFileImpl: (p) => files[p] });
  assert.deepEqual(manifest, [
    { sourceFile: "docs/a.md", index: 1, fileName: "a.png" },
    { sourceFile: "docs/b/c.md", index: 1, fileName: "c-1.png" },
    { sourceFile: "docs/b/c.md", index: 2, fileName: "c-2.png" },
  ]);
});

test("manifestFor: 図の無いファイルは、manifestに入れない", () => {
  const manifest = manifestFor(["docs/a.md"], { readFileImpl: () => "本文だけ" });
  assert.deepEqual(manifest, []);
});

test("registeredPaths: ci.ymlのmermaid_doc_pathsを、改行・カンマ区切りで取り出す", () => {
  const yaml = [
    "jobs:",
    "  ci:",
    "    uses: ./.github/workflows/reusable-ci.yml",
    "    with:",
    '      enable_mermaid_render: true',
    '      mermaid_doc_paths: "docs/a.md\\ndocs/b/c.md, docs/d.md"',
  ].join("\n");
  assert.deepEqual(registeredPaths(yaml), ["docs/a.md", "docs/b/c.md", "docs/d.md"]);
});

test("registeredPaths: 入力が無ければ空にする", () => {
  assert.deepEqual(registeredPaths("jobs:\n  ci:\n    uses: x\n"), []);
});

test("登録された図の文書は、画像リンクの数が合う（分割で名前が変わったときに、手元で気づく・#2269）", () => {
  const { registeredPaths: paths, manifestFor: build, findMismatches: find } = require("./check-mermaid-image-links.js");
  const root = require("node:path").resolve(__dirname, "..");
  const yaml = require("node:fs").readFileSync(require("node:path").join(root, ".github/workflows/ci.yml"), "utf8");
  const manifest = build(paths(yaml).map((p) => require("node:path").join(root, p)));
  assert.ok(manifest.length > 0, "登録された図が1つも見つからない");
  assert.deepEqual(find(manifest), []);
});

test("CIは、依存を入れずに、このスクリプトを実行する。js-yamlが無い環境でも、読み込める（参照側のCIを壊さない）", () => {
  const { spawnSync } = require("node:child_process");
  const code = `
    const Module = require("module");
    const load = Module._load;
    Module._load = function (request, ...rest) {
      if (request === "js-yaml") throw new Error("js-yamlは、CIの環境に無い");
      return load.call(this, request, ...rest);
    };
    const m = require("./scripts/check-mermaid-image-links.js");
    if (typeof m.findMismatches !== "function") process.exit(2);
  `;
  const result = spawnSync(process.execPath, ["-e", code], { cwd: require("node:path").resolve(__dirname, ".."), encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
});
