"use strict";

// site/scripts/generate.js のドキュメント全量Web再構成（issue #2311）を固定する。
// docs/配下のMarkdown・CLAUDE.md・.claude/skills/配下が、抜け漏れなく
// Webページになること、1ページのカードが11件以下で階層化されていること、
// 長い文書が4スクロール分目安以下に分割されること、リンクがサイト内で
// 完結しGitHubへ飛ばないことを確かめる。

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  collectDocs,
  renderDocsIndexHtml,
  renderDocsCategoryHtml,
  renderDocsSubcategoryHtml,
  DOCS_MAX_CARDS,
  DOC_PART_WEIGHT,
  renderDocHtml,
  renderExampleHtml,
} = require("../site/scripts/generate.js");

const repoRoot = path.resolve(__dirname, "..");

function walk(dir, base) {
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const repoPath = `${base}/${entry.name}`;
    if (entry.isDirectory()) {
      if (repoPath !== "docs/generated") found.push(...walk(path.join(dir, entry.name), repoPath));
    } else {
      found.push(repoPath);
    }
  }
  return found;
}

const collected = collectDocs();
const cardCount = (html) => (html.match(/<li class="doc-card">\n/g) || []).length;
const docPages = (doc) => (doc.tree
  ? doc.pages.map((node) => renderDocHtml(doc, collected, node.path))
  : [renderDocHtml(doc, collected)]);


// docs/配下の全ファイルは、対象文書・索引・分割ファイル・AI文書のいずれかである
function assertFileCoverage(files, aiDocs, paths) {
  for (const file of files) {
    if (aiDocs.includes(file)) {
      assert.ok(!paths.has(file), file);
    } else if (file.endsWith("/README.md") || file === "docs/README.md") {
      // 索引。分割文書の索引だけが文書として対象になる
      const dir = path.posix.dirname(file);
      const slug = path.posix.basename(dir);
      const isSplitIndex = files.some((item) =>
        new RegExp(`^${dir}/${slug}-\\d+\\.md$`).test(item));
      assert.equal(paths.has(file), isSplitIndex, file);
    } else if (file.startsWith("docs/examples/") && !file.endsWith(".md")) {
      // サンプルコードは内容ページを作らず、ジャンル別文書で示す
      assert.ok(!paths.has(file), file);
    } else if (/\/([^/]+)\/\1-\d+\.md$/.test(file)) {
      // 分割ファイルは単独の文書にはならない
      assert.ok(!paths.has(file), file);
    } else {
      assert.ok(paths.has(file), file);
    }
  }
}

// 分類・小分類の索引は、どの索引も11件以下である（分割文書の目次を除く）
function assertIndexSizes() {
  for (const category of collected.categories) {
    const indexes = category.subgroups.length > 0 && category.slug !== "skills"
      ? [...new Set(category.subgroups.map((sub) => sub.indexPath
        || `docs/${category.slug}/${sub.slug}/README.md`))]
      : [`docs/${category.slug}/README.md`];
    for (const indexPath of indexes) {
      const markdown = fs.readFileSync(path.join(repoRoot, indexPath), "utf-8");
      // グループ見出しで分けた索引は、見出しごとに11件以下であればよい
      const sections = markdown.split(/^## /m);
      for (const section of sections) {
        const entries = section.split("\n").filter((line) => /^- \[/.test(line));
        assert.ok(entries.length <= DOCS_MAX_CARDS, indexPath);
      }
    }
  }
}

test("AI駆動開発の重複を除くドキュメント・CLAUDE.md・スキル全量が対象になる", () => {
  const files = walk(path.join(repoRoot, "docs"), "docs");
  const skills = walk(path.join(repoRoot, ".claude", "skills"), ".claude/skills");
  // AI駆動開発ガイド側（docs/ai/配下、Webではai/配下）と重複する8件は載せない
  const aiDocs = files.filter((file) => file.startsWith("docs/ai/") && file.endsWith(".md")
    && !file.endsWith("/README.md"));
  assert.equal(aiDocs.length, 8);
  const paths = new Set(collected.docs.map((doc) => doc.repoPath));
  assertFileCoverage(files, aiDocs, paths);
  assert.ok(paths.has("CLAUDE.md"));
  assert.ok(paths.has("SECURITY.md"));
  assert.ok(paths.has("THIRD_PARTY_NOTICES.md"));
  for (const file of walk(path.join(repoRoot, ".clinerules"), ".clinerules")) {
    assert.ok(paths.has(file), file);
  }
  for (const file of skills) assert.ok(paths.has(file), file);
  // 分割文書は索引を入口として1件に数え、分割ページ数と一致する
  const split = collected.docs.filter((doc) => doc.repoPath.endsWith("/README.md"));
  assert.ok(split.length > 0, "分割文書がある");
  for (const doc of split) assert.ok(doc.parts.length > 1, doc.repoPath);
  assert.deepEqual(
    collected.categories.map((category) => category.name),
    ["入門・全体像", "AIエージェント運用", "フロントエンド", "インフラ・認証",
      "バックエンド実装パターン", "CI/CD・品質", "個人情報・秘密情報",
      "CLAUDE.mdとスキル", "サンプルコード"]
  );
  assertIndexSizes();
});

test("一覧・分類・小分類のどのページもカード11件以下で、全件へ辿れる", () => {
  assert.equal(DOCS_MAX_CARDS, 11);
  const index = renderDocsIndexHtml(collected);
  assert.equal(cardCount(index), collected.categories.length);
  assert.ok(cardCount(index) <= DOCS_MAX_CARDS);
  assert.ok(index.includes('id="doc-search"'));
  assert.ok(index.includes('aria-label="パンくずリスト"'));
  assert.ok(!index.includes("ページ送り"), "ページングはしない");
  for (const doc of collected.docs) {
    assert.ok(index.includes(`"s":"${doc.slug}"`), doc.slug);
  }
  assert.ok(!/href="https?:\/\/([^/]*\.)?github\.com\//.test(index));
  for (const category of collected.categories) {
    const html = renderDocsCategoryHtml(category);
    assert.ok(cardCount(html) <= DOCS_MAX_CARDS, category.name);
    assert.ok(html.includes('aria-label="パンくずリスト"'), category.name);
    assert.ok(!html.includes("ページ送り"), category.name);
    if (category.subgroups.length > 0) {
      assert.equal(cardCount(html), category.subgroups.length, category.name);
      for (const sub of category.subgroups) {
        assert.ok(html.includes(`href="${sub.slug}/"`), sub.slug);
        const subHtml = renderDocsSubcategoryHtml(category, sub);
        assert.equal(cardCount(subHtml), sub.docs.length, sub.name);
        assert.ok(cardCount(subHtml) <= DOCS_MAX_CARDS, sub.name);
        assert.ok(subHtml.includes('aria-label="パンくずリスト"'), sub.name);
        for (const doc of sub.docs) {
          assert.ok(subHtml.includes(`/${doc.slug}/"`), doc.slug);
        }
      }
    } else {
      assert.equal(cardCount(html), category.docs.length, category.name);
      for (const doc of category.docs) {
        assert.ok(html.includes(`/${doc.slug}/"`), doc.slug);
      }
    }
  }
});

test("検索結果は先頭だけに切り捨てず、分類・小分類ごとに全件出す", () => {
  const index = renderDocsIndexHtml(collected);
  assert.ok(index.includes("分類ごとに表示"));
  assert.ok(!index.includes("先頭") && !index.includes("hits.slice"));
  // 分類・小分類はそれぞれ11件以下なので、検索のまとまりも11件以下になる
  for (const category of collected.categories) {
    if (category.subgroups.length === 0) {
      assert.ok(category.docs.length <= DOCS_MAX_CARDS, category.name);
    }
    for (const sub of category.subgroups) {
      assert.ok(sub.docs.length <= DOCS_MAX_CARDS, sub.name);
    }
  }
});

test("サンプルコードはジャンル別ファイルで全件の所在とソースが分かる", () => {
  const category = collected.categories.find((item) => item.name === "サンプルコード");
  assert.equal(category.docs.length, 6);
  assert.equal(category.subgroups.length, 0);
  assert.deepEqual(category.docs.map((doc) => doc.repoPath), [
    "docs/examples/sample-code-lineup.md",
    "docs/examples/blue-green.md",
    "docs/examples/css-theme.md",
    "docs/examples/shared-config.md",
    "docs/examples/templates.md",
    "docs/examples/other.md",
  ]);
  const html = category.docs.flatMap((doc) => docPages(doc)).join("\n");
  const files = walk(path.join(repoRoot, "docs"), "docs");
  const samplePaths = [
    ...files.filter((file) => file.startsWith("docs/examples/") && !file.endsWith(".md")),
    "shared/ui/common-theme.css", "shared/ui/bootstrap-theme.css",
    "shared/ui/theme-init.js", "shared/config/eslint.config.shared.js",
    "shared/config/eslint.shared-rules.js", "shared/config/oxlintrc.base.json",
    "shared/config/tsconfig.app.base.json", "shared/config/tsconfig.node.base.json",
    "shared/e2e/playwright.config.base.js", "default.json",
    "templates/CODEOWNERS", "templates/SECURITY.md",
    ".github/ISSUE_TEMPLATE/auto-pickup.md",
    ".github/actions/github-pages-migration-page/templates/index.html",
    ".github/actions/github-pages-migration-page/templates/sw.js",
  ];
  assert.equal(samplePaths.length, 28);
  for (const file of samplePaths) {
    assert.ok(html.includes(file), file);
    // 表のパスのリンクからソースへ行ける
    assert.ok(
      html.includes(`href="https://github.com/bamiyanapp/dev-standards/blob/main/${file}"`),
      `${file} のソースリンク`
    );
  }
  // 索引からジャンル別ページへ辿れる
  for (const slug of ["blue-green", "css-theme", "shared-config", "templates", "other"]) {
    assert.ok(html.includes(`docs/${slug}/`), slug);
  }
  // 個別の内容ページは検索索引にも入らない
  const index = renderDocsIndexHtml(collected);
  assert.ok(!index.includes('"s":"examples/'), "サンプル個別ページは無い");
  assert.ok(index.includes('"s":"sample-code-lineup"'));
  // サンプルコード自体への文書内リンクはソースへ飛ぶ
  const security = collected.docs.find(
    (item) => item.repoPath === "docs/ci-cd/cicd-security/repository-security-settings/README.md"
  );
  const securityHtml = docPages(security).join("\n");
  assert.ok(
    securityHtml.includes("https://github.com/bamiyanapp/dev-standards/blob/main/templates/SECURITY.md"),
    "ソースへ飛ぶ"
  );
});

test("AI駆動開発の文書へのリンクはai/配下へ置き換わる", () => {
  const doc = collected.docs.find((item) => item.repoPath === "docs/intro/repository-contents/README.md");
  const html = docPages(doc).join("\n");
  assert.ok(!html.includes("docs/ai/ai-driven-app"), "重複ページへ飛ばない");
  assert.ok(/href="(\.\.\/)+ai\//.test(html), "ai/配下へ飛ぶ");
});

test("各ドキュメントページは本文を再構成し、GitHubへ飛ばない", () => {
  for (const doc of collected.docs) {
    const pages = doc.kind === "example"
      ? [renderExampleHtml(doc)]
      : docPages(doc);
    for (const html of pages) {
      assert.ok(html.includes(doc.title), doc.repoPath);
      assert.ok(html.includes('name="viewport" content="width=device-width, initial-scale=1"'), doc.repoPath);
      // サンプルコードのソースへのリンクだけはGitHubへ飛ぶ
      const withoutSampleSource = html.replace(
        /href="https:\/\/github\.com\/bamiyanapp\/dev-standards\/blob\/main\/(?:docs\/examples\/|shared\/|templates\/|\.github\/|default\.json)[^"]*"/g, ""
      );
      assert.ok(!/href="https?:\/\/([^/]*\.)?(github\.com|githubusercontent\.com)\//.test(withoutSampleSource), doc.repoPath);
      assert.ok(html.includes("開発共通ドキュメント一覧"), doc.repoPath);
      assert.ok(html.includes('aria-label="パンくずリスト"'), doc.repoPath);
    }
  }
});

test("長い文書は4スクロール分目安以下に分割され、見出しが欠けない", () => {
  for (const doc of collected.docs) {
    for (const part of doc.parts) {
      // 単位の連結で生じる空行分だけ目安を超えることがある
      assert.ok(part.weight <= DOC_PART_WEIGHT + 5, `${doc.repoPath} ${part.weight}`);
    }
  }
  const long = collected.docs.find((doc) => doc.repoPath === "CLAUDE.md");
  assert.ok(long.parts.length >= 2, "CLAUDE.mdは分割が必要になる");
  assert.ok(long.tree, "分割が必要な文書は階層化される");
  const pages = docPages(long);
  // 数値のページ送りではなく、構成カードとパンくずで辿る
  assert.ok(pages[0].includes("この文書の構成"));
  assert.ok(!pages.join("\n").includes(` / ${long.parts.length}）`));
  assert.ok(pages[1].includes("上位の構成へ戻る"));
  // 全ページ合わせると元の見出しがすべてある
  const markdown = fs.readFileSync(path.join(repoRoot, "CLAUDE.md"), "utf-8");
  const headings = [...markdown.matchAll(/^#{2,3} ([^\r\n]+)$/gm)].map((match) => match[1].replace(/[`*]/g, ""));
  for (const heading of headings) {
    assert.ok(pages.some((html) => html.includes(heading)), heading);
  }
});

test("文書内のリンクはサイト内ページへ置き換わり、見出しへ飛べる", () => {
  const doc = collected.docs.find((item) => item.repoPath === "docs/ai-ops/auto-pickup/claude-auto-pickup/README.md");
  const pages = docPages(doc);
  const html = pages.join("\n");
  // 他の文書への相対リンクは、ドキュメントページへのリンクになる
  assert.ok(/href="(\.\.\/)+docs\/[a-z0-9-]+\//.test(html));
  // 構成カードと見出しアンカー（階層先のページへ飛ぶ）
  assert.ok(pages[0].includes("この文書の構成"));
  assert.ok(html.includes('id="着手してよい条件"'));
  // コードはコピーボタン付きで全文をコピーできる
  assert.ok(html.includes('data-copy="copy-'));
  assert.ok(html.includes("navigator.clipboard.writeText"));
  // スキルへのリンクはスキルページへ飛ぶ
  const claude = collected.docs.find((item) => item.repoPath === "CLAUDE.md");
  const claudeHtml = docPages(claude).join("\n");
  assert.ok(/href="(\.\.\/)+docs\/skills\//.test(claudeHtml), "スキルページへ飛ぶ");
});

test("HTMLコメントの目印は表示されず、画像はタップでモーダル拡大できる", () => {
  for (const doc of collected.docs) {
    const pages = doc.kind === "example"
      ? [renderExampleHtml(doc)]
      : docPages(doc);
    for (const html of pages) {
      assert.ok(!html.includes("jscpd:ignore"), doc.repoPath);
    }
  }
  // コードスパンの中のコメント記法は説明として見せる
  const timeline = collected.docs.find((item) => item.repoPath === "docs/ai-ops/auto-pickup/claude-timeline.md");
  const timelineHtml = docPages(timeline).join("\n");
  assert.ok(timelineHtml.includes("<code>&lt;!-- claude-timeline --&gt;</code>"));
  const asyncDoc = collected.docs.find((item) => item.repoPath === "docs/infra-auth/async-job-polling-pattern.md");
  const asyncHtml = docPages(asyncDoc).join("\n");
  assert.ok(asyncHtml.includes('class="doc-img-btn"'));
  assert.ok(asyncHtml.includes('を拡大表示">'));
  assert.ok(asyncHtml.includes('<dialog class="image-modal" id="image-modal"'));
  assert.ok(asyncHtml.includes("imageModal.showModal()"));
  // 文字が読めるよう表示幅のおおよそ2倍（元画像が大きい図は最大3倍）まで
  // 拡大し、はみ出す分はモーダルの中でスクロールして見る
  assert.ok(asyncHtml.includes('class="image-modal-scroll"'));
  assert.ok(asyncHtml.includes("Math.max(shown * 2, Math.min(natural, shown * 3))"));
  // ピンチでズーム調整できる。1本指スクロールは残し、2本指の距離で
  // 画像幅を変える（ブラウザ側にピンチを奪わせない）
  assert.ok(asyncHtml.includes("touch-action: pan-x pan-y;"));
  assert.ok(!asyncHtml.includes("pinch-zoom"));
  assert.ok(asyncHtml.includes('modalScroll.addEventListener("pointerdown"'));
  assert.ok(asyncHtml.includes('modalScroll.addEventListener("pointermove"'));
  assert.ok(asyncHtml.includes("pinchStartWidth * (pointerDistance() / pinchStartDistance)"));
  assert.ok(asyncHtml.includes('imageModal.addEventListener("gesturestart"'));
});

// 見出しでグループ分けした小分類は、設定の並びの位置に置く（issue #2642）
test("見出しグループの小分類は、設定した小分類の順に並ぶ", () => {
  const category = collected.categories.find((item) => item.slug === "ai-ops");
  const parents = category.subgroups.map((sub) => sub.parentSlug || sub.slug);
  assert.deepEqual([...new Set(parents)], ["auto-pickup", "automerge", "cost-model"]);
  assert.equal(category.subgroups[0].name, "イシューの自動着手・仕組み");
});
