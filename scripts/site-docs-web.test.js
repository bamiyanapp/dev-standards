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
  renderIndexHtml,
  renderAiLandingHtml,
  buildPageTree,
  countPageTree,
  renderPageTreeHtml,
  loadGroups,
  groupApps,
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
  : doc.parts.map((_, index) => renderDocHtml(doc, collected, index + 1)));

test("AI駆動開発の重複を除くドキュメント・CLAUDE.md・スキル全量が対象になる", () => {
  const files = walk(path.join(repoRoot, "docs"), "docs");
  const markdown = files.filter((file) => file.endsWith(".md"));
  const examples = files.filter((file) => file.startsWith("docs/examples/"));
  const skills = walk(path.join(repoRoot, ".claude", "skills"), ".claude/skills");
  // AI駆動開発ガイド側（ai/配下）と重複する8件は載せない
  const aiDocs = markdown.filter((file) => /ai-driven-app/.test(file));
  assert.equal(aiDocs.length, 8);
  // サンプルコードは内容ページを作らず、ラインナップ索引とジャンル別文書で示す
  assert.equal(
    collected.docs.length,
    markdown.length - aiDocs.length + 1 + skills.length
  );
  const paths = new Set(collected.docs.map((doc) => doc.repoPath));
  for (const file of markdown) {
    if (aiDocs.includes(file)) assert.ok(!paths.has(file), file);
    else assert.ok(paths.has(file), file);
  }
  for (const file of examples) assert.ok(!paths.has(file), file);
  assert.ok(paths.has("CLAUDE.md"));
  for (const file of skills) assert.ok(paths.has(file), file);
  // README目次に無い文書（history配下）も落とさない
  assert.ok(collected.docs.some((doc) => doc.repoPath.startsWith("docs/history/")));
  assert.deepEqual(
    collected.categories.map((category) => category.name),
    ["入門・全体像", "AIエージェント運用", "フロントエンド", "インフラ・認証",
      "バックエンド実装パターン", "CI/CD・品質", "個人情報・秘密情報",
      "CLAUDE.mdとスキル", "サンプルコード"]
  );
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

test("サンプルコードはジャンル別ファイルで全件の所在とソースが分かる", () => {
  const category = collected.categories.find((item) => item.name === "サンプルコード");
  assert.equal(category.docs.length, 6);
  assert.equal(category.subgroups.length, 0);
  assert.deepEqual(category.docs.map((doc) => doc.repoPath), [
    "docs/sample-code-lineup.md",
    "docs/sample-code/blue-green.md",
    "docs/sample-code/css-theme.md",
    "docs/sample-code/shared-config.md",
    "docs/sample-code/templates.md",
    "docs/sample-code/other.md",
  ]);
  const html = category.docs.flatMap((doc) => docPages(doc)).join("\n");
  const files = walk(path.join(repoRoot, "docs"), "docs");
  const samplePaths = [
    ...files.filter((file) => file.startsWith("docs/examples/")),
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
    assert.ok(html.includes(`docs/sample-code/${slug}/`), slug);
  }
  // 個別の内容ページは検索索引にも入らない
  const index = renderDocsIndexHtml(collected);
  assert.ok(!index.includes('"s":"examples/'), "サンプル個別ページは無い");
  assert.ok(index.includes('"s":"sample-code-lineup"'));
  // サンプルコード自体への文書内リンクはソースへ飛ぶ
  const security = collected.docs.find(
    (item) => item.repoPath === "docs/repository-security-settings.md"
  );
  const securityHtml = docPages(security).join("\n");
  assert.ok(
    securityHtml.includes("https://github.com/bamiyanapp/dev-standards/blob/main/templates/SECURITY.md"),
    "ソースへ飛ぶ"
  );
});

test("AI駆動開発の文書へのリンクはai/配下へ置き換わる", () => {
  const doc = collected.docs.find((item) => item.repoPath === "docs/repository-contents.md");
  const html = docPages(doc).join("\n");
  assert.ok(!html.includes("docs/ai-driven-app"), "重複ページへ飛ばない");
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
  assert.ok(long.parts.length >= 3, "CLAUDE.mdは3ページ以上になる");
  assert.ok(long.tree, "3ページ以上は階層化される");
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
  const doc = collected.docs.find((item) => item.repoPath === "docs/claude-auto-pickup.md");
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
  const timeline = collected.docs.find((item) => item.repoPath === "docs/claude-timeline.md");
  const timelineHtml = docPages(timeline).join("\n");
  assert.ok(timelineHtml.includes("<code>&lt;!-- claude-timeline --&gt;</code>"));
  // 画像はボタンで包まれ、拡大表示モーダルと開閉スクリプトがある
  const asyncDoc = collected.docs.find((item) => item.repoPath === "docs/async-job-polling-pattern.md");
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


test("3ページ以上の文書はページングではなく見出し階層で辿れる", () => {
  const longDocs = collected.docs.filter((doc) => doc.parts.length >= 3);
  assert.ok(longDocs.length > 0);
  for (const doc of longDocs) {
    assert.ok(doc.tree, doc.repoPath);
    for (const node of doc.pages) {
      assert.ok(node.children.length <= DOCS_MAX_CARDS, `${doc.repoPath} ${node.path}`);
      const html = renderDocHtml(doc, collected, node.path);
      assert.ok(!html.includes(` / ${doc.parts.length}）`), `${doc.repoPath} ${node.path}`);
      assert.ok(!html.includes("ページ一覧"), `${doc.repoPath} ${node.path}`);
      assert.ok(html.includes('aria-label="パンくずリスト"'), `${doc.repoPath} ${node.path}`);
      if (node.children.length > 0) {
        assert.equal(cardCount(html), node.children.length, `${doc.repoPath} ${node.path}`);
      }
    }
    // 全階層ページを合わせると元の見出しがすべてある
    const markdown = fs.readFileSync(path.join(repoRoot, doc.repoPath), "utf-8");
    const joined = doc.pages.map((node) => node.markdown).join("\n");
    for (const line of markdown.split("\n")) {
      const heading = line.match(/^(#{1,6}) (.+)$/);
      if (heading) assert.ok(joined.includes(heading[2]), `${doc.repoPath} ${heading[2]}`);
    }
  }
  // 2ページ以下の文書は従来どおり平坦に表示する
  for (const doc of collected.docs.filter((item) => item.parts.length < 3)) {
    assert.equal(doc.tree, null, doc.repoPath);
  }
});

test("全ページツリーが実構成から作られ、トップから辿れる", () => {
  const groups = loadGroups();
  const tree = buildPageTree(groups, collected);
  const html = renderPageTreeHtml(groups, collected);
  assert.ok(html.includes(`全${countPageTree(tree)}ページ`));
  assert.ok(html.includes('aria-label="パンくずリスト"'));
  // アプリ一覧の分類とショートカット
  for (const group of groups) {
    assert.ok(html.includes(`href="../#c=${group.id}"`), group.id);
    for (const app of group.apps) {
      assert.ok(html.includes(`href="../go/${app.id}/"`), app.id);
    }
  }
  // AIガイド本文とフェーズ0〜6
  assert.ok(html.includes('href="../ai/guide/"'));
  for (let phase = 0; phase <= 6; phase += 1) {
    assert.ok(html.includes(`href="../ai/phase${phase}/"`), `phase${phase}`);
  }
  // ドキュメントの分類・小分類・文書・階層ページ・分割ページ
  for (const category of collected.categories) {
    assert.ok(html.includes(`href="../docs/category/${category.slug}/"`), category.slug);
    for (const sub of category.subgroups) {
      assert.ok(
        html.includes(`href="../docs/category/${category.slug}/${sub.slug}/"`),
        sub.slug
      );
    }
  }
  for (const doc of collected.docs) {
    assert.ok(html.includes(`href="../docs/${doc.slug}/"`), doc.slug);
    if (doc.tree) {
      for (const node of doc.pages.slice(1)) {
        assert.ok(html.includes(`href="../docs/${doc.slug}/${node.path}"`), node.path);
      }
    } else {
      for (let part = 2; part <= doc.parts.length; part += 1) {
        assert.ok(html.includes(`href="../docs/${doc.slug}/${part}/"`), `${doc.slug}/${part}`);
      }
    }
  }
  // サンプルコードとツリー自体も入る
  assert.ok(html.includes("サンプルコード"));
  assert.ok(html.includes('href="./"'));
  assert.ok(html.includes("tree/"));
  // トップ（アプリ一覧）の上部にリンクがある
  const hub = renderIndexHtml(groups);
  assert.ok(hub.includes('href="tree/"'));
  assert.ok(hub.indexOf('href="tree/"') < hub.indexOf('id="apps"'), "トップにある");
  assert.ok(hub.includes("ページツリー"));
});

test("既存ページの最下部にドキュメント一覧へのボタンがある", () => {
  const groups = groupApps({
    categories: [{ id: "life", name: "暮らし" }],
    apps: [{
      id: "example",
      category: "life",
      name: "例アプリ",
      description: "説明",
      url: "https://example.com/app/",
      repoUrl: "https://github.com/example/example",
    }],
  });
  const hub = renderIndexHtml(groups);
  assert.ok(hub.indexOf('href="docs/"') > hub.indexOf('id="apps"'));
  assert.ok(hub.includes("開発共通ドキュメント一覧"));
  const ai = renderAiLandingHtml();
  assert.ok(ai.includes('aria-label="パンくずリスト"'));
  assert.ok(ai.indexOf('href="../docs/"') > ai.indexOf("作ったアプリの一覧へ戻る"));
  assert.ok(ai.includes("開発共通ドキュメント一覧"));
});
