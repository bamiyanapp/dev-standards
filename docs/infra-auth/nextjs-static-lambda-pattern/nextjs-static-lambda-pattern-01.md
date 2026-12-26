# Next.js静的サイト + GitHub Pages + Lambda（ログイン不要構成）パターン

ログインを必要としない小規模なWebプロダクト（不特定多数への公開・大規模スケールは想定しない）を対象とする。[`serverless-static-site-pattern.md`](../serverless-static-site-pattern/README.md)（S3 + CloudFront + Cognito構成）よりも軽量に構築するための構成である。

コードそのものの共有（symlink化）ではなく、**技術選定・設計判断の共有**が目的。実際の完全な実装例はElectric-Chair-Arenaのリポジトリ全体を参照する。


## 全体構成

| レイヤー | 技術 |
|---|---|
| フロントエンド | Next.js（App Router）+ Tailwind CSS v4。`output: 'export'`で静的サイトとして書き出す（サーバーサイド機能・API Routesは使わない） |
| フロントエンドのモノレポ構成 | npm workspaces（ルート直下に単一の`package-lock.json`）でfrontend/backendを1リポジトリにまとめる |
| フロントエンドのデプロイ | GitHub Pages。専用ブランチへのpublish（`peaceiris/actions-gh-pages`）ではなく、GitHub Actionsネイティブのpages機能（`actions/upload-pages-artifact` + `actions/deploy-pages`）を`.github/actions/deploy-github-pages`複合actionで呼び出す |
| バックエンド | AWS Lambda + API Gateway（HTTP API）+ DynamoDB |
| バックエンドのIaC・デプロイ | OSLS（`osls`パッケージ）。Serverless Framework本家ではない。`.github/actions/deploy-serverless`複合actionで呼び出せる |
| テスト | Vitest + Testing Library（frontend/backend共通のユニットテスト）、Playwright + monocart-reporter（E2E、CDPカバレッジ収集） |
| 認証 | 無し。ログインが必要な場合は[`serverless-static-site-pattern.md`](../serverless-static-site-pattern/README.md)（S3 + CloudFront + Cognito構成）を選ぶこと |


## [`serverless-static-site-pattern.md`](../serverless-static-site-pattern/README.md)との使い分け

| 観点 | 本パターン（Electric-Chair-Arena） | S3 + CloudFront + Cognito構成（examination） |
|---|---|---|
| ログイン | 不要 | 必要（Google OAuth） |
| フロントエンドのホスティング | GitHub Pages（無料、リポジトリ内で完結） | S3 + CloudFront（独自ドメイン・CDN・アクセス制御が必要な場合） |
| フロントエンドのビルド構成 | Next.js、npm workspacesモノレポ | Vite、ページごとに独立ビルド |
| バックエンド | Lambda + API Gateway + DynamoDB（OSLS） | 同左（構成は共通）。詳細は[`serverless-static-site-pattern.md`](../serverless-static-site-pattern/README.md)「別オリジンのバックエンドAPIが必要な場合」参照 |
| 向いているケース | 不特定多数がアクセスしてよい、ログイン管理のインフラコストを避けたい小規模プロダクト | 家族・チーム等の限定公開で、閲覧制限が必須のプロダクト |

両者は排他的ではない。GitHub Pages配信を採用しつつ、ログインが必要になった場合はCognito等を別途組み合わせることもできる。ただしその場合はLambda@Edgeによる全リクエストゲートが使えない（GitHub PagesはCloudFrontではない）ため、フロントエンド側での認証状態管理が別途必要になる点に注意する。
