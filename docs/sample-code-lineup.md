# サンプルコードのラインナップ

参照側へコピー・継承・symlinkして使うサンプルコードの一覧である。
内容そのものは各ファイルが正で、ここでは何があるかだけを示す。
使うときは、表のパスにあるファイルを参照側へ取り込む。

## ブルーグリーン運用

詳細は[`blue-green-workflow-templates.md`](blue-green-workflow-templates.md)と
[`blue-green-stage-pattern.md`](blue-green-stage-pattern.md)を参照する。

| パス | 用途 |
| --- | --- |
| `docs/examples/blue-green-canary-status.yml` | 運用状態の可視化ワークフロー |
| `docs/examples/blue-green-deploy-backend-stage.yml` | バックエンドの手動per-stageデプロイ |
| `docs/examples/blue-green-deploy-frontend-stage.yml` | フロントエンドの手動per-stageデプロイ |
| `docs/examples/blue-green-deploy-infra.yml` | 共有インフラの初期デプロイ（S3とCloudFront） |
| `docs/examples/blue-green-promote-canary-standalone.yml` | カナリア自動昇格のスタンドアロン版 |
| `docs/examples/blue-green-rollback-to-stable.yml` | 管理者によるstableへのロールバック |
| `docs/examples/blue-green-set-canary-weight.yml` | カナリア重みの手動変更 |
| `docs/examples/blue-green-verify-bg-routing.yml` | ルーティングの実機検証 |
| `docs/examples/blue-green-verify-stage-data-sharing.yml` | ステージ間のデータ共有検証 |
| `docs/examples/blue-green-viewer-request.js` | CloudFront Functionsのviewer-request関数 |
| `docs/examples/blue-green-viewer-response.js` | CloudFront Functionsのviewer-response関数 |

## 共通CSS・テーマ

詳細は[`shared-ui-components.md`](shared-ui-components.md)を参照する。

| パス | 用途 |
| --- | --- |
| `shared/ui/common-theme.css` | 共通フォントと基本テーマ |
| `shared/ui/bootstrap-theme.css` | Bootstrap向けのテーマ上書き |
| `shared/ui/theme-init.js` | テーマ初期化（表示前のちらつき防止） |

## 共通設定

詳細は[`eslint-shared-config.md`](eslint-shared-config.md)を参照する。

| パス | 用途 |
| --- | --- |
| `shared/config/eslint.config.shared.js` | ESLint共通設定の入口 |
| `shared/config/eslint.shared-rules.js` | ESLint共通ルールの本体 |
| `shared/config/oxlintrc.base.json` | oxlint共通設定の土台 |
| `shared/config/tsconfig.app.base.json` | アプリ向けTypeScript共通設定 |
| `shared/config/tsconfig.node.base.json` | Node向けTypeScript共通設定 |
| `shared/e2e/playwright.config.base.js` | Playwright共通設定の土台 |
| `default.json` | Renovate共有プリセット |

## 雛形・テンプレート

詳細は[`repository-security-settings.md`](repository-security-settings.md)を参照する。

| パス | 用途 |
| --- | --- |
| `templates/CODEOWNERS` | 新規リポジトリへコピーするCODEOWNERS |
| `templates/SECURITY.md` | 新規リポジトリへコピーするSECURITY.md |
| `.github/ISSUE_TEMPLATE/auto-pickup.md` | 自動着手イシューのテンプレート |
| `.github/actions/github-pages-migration-page/templates/index.html` | GitHub Pages移行案内ページ |
| `.github/actions/github-pages-migration-page/templates/sw.js` | 移行案内ページ用のService Worker |

## その他のサンプルコード

| パス | 用途 |
| --- | --- |
| `docs/examples/pwa-initial-loading-indicator.html` | PWA起動時の白画面対策（静的ローディング表示） |
| `docs/examples/serverless-spa-import-data-resources.yml` | CloudFormationリソースインポートのテンプレート |
