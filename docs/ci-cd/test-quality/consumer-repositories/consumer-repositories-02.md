# 参照側リポジトリ一覧（2 / 3）

## 一覧

| リポジトリ | 参照方法 | 備考 |
|---|---|---|
| [bamiyanapp/dev-standards](https://github.com/bamiyanapp/dev-standards) | 自己参照（dogfooding） | 本リポジトリ自身。`.github/workflows/cd.yml`が相対パスで`reusable-cd.yml`を参照 |
| [bamiyanapp/karuta](https://github.com/bamiyanapp/karuta) | submodule + reusable workflow | もっとも古くからの参照側リポジトリ。`docs/`各所で個別issueへの参照が多数存在する |
| [bamiyanapp/Camp-Stock](https://github.com/bamiyanapp/Camp-Stock) | submodule + reusable workflow | キャンプ道具管理アプリ |
| [bamiyanapp/examination](https://github.com/bamiyanapp/examination) | submodule + reusable workflow | 家族向けナレッジベース（小学校の受験対策）。`app/`配下の複数React（Vite）アプリ構成 |
| [bamiyanapp/uchi-stock](https://github.com/bamiyanapp/uchi-stock) | submodule + `reusable-ci.yml`のみ（`cd.yml`は独自運用） | 家庭用品の在庫管理アプリ。Firebase Authentication + API Gateway/Lambda(OSLS) + DynamoDB構成（[`lambda-api-firebase-auth-pattern.md`](../../../infra-auth/lambda-api-firebase-auth-pattern/README.md)参照） |
| [uchi-stock/kingyo](https://github.com/uchi-stock/kingyo) | submodule + reusable workflow | 金魚すくい体験アプリ。`bamiyanapp/uchi-stock`とは別リポジトリ（GitHub Org自体が`uchi-stock`）。ログイン不要のバックエンドAPI（OSLS + Lambda + API Gateway + DynamoDB）構成。`cd.yml`にS3 + CloudFrontへのデプロイjobがあり、公開URLはREADME.mdの「アプリ一覧」表を参照 |
| [bamiyanapp/Electric-Chair-Arena](https://github.com/bamiyanapp/Electric-Chair-Arena) | submodule + reusable workflow（`deploy-github-pages`複合action使用） | 電気イスゲームAI対戦。Next.js静的エクスポート＋GitHub Pages配信＋OSLSのバックエンドAPI（Lambda、Gemini API連携）構成。[`standard-tech-stack.md`](../../../intro/standard-tech-stack/README.md)の標準フロントエンド（Vite+React+Bootstrap）とは異なりNext.jsを採用（[`nextjs-static-lambda-pattern.md`](../../../infra-auth/nextjs-static-lambda-pattern/README.md)参照） |
| [bamiyanapp/hanko-master-kentei](https://github.com/bamiyanapp/hanko-master-kentei) | submodule + `reusable-ci.yml` + 独自`cd.yml`（`deploy-github-pages`/`deploy-serverless`複合action使用） | ハンコ捺印の作法をテーマにした風刺Webアプリ。Next.js静的エクスポート＋GitHub Pages配信＋OSLSのバックエンドAPI構成。Electric-Chair-Arenaと同様、標準フロントエンド（Vite+React+Bootstrap）とは異なりNext.jsを採用 |
| [bamiyanapp/shock-lab](https://github.com/bamiyanapp/shock-lab) | submodule + reusable workflow（`deploy-github-pages`複合action使用） | 車両サスペンション物理シミュレータ。認証・バックエンドAPIが一切不要な完全クライアントサイド構成（React 19 + Vite + TypeScript、単一`frontend/`パッケージ、GitHub Pagesのプロジェクトページへ直接デプロイ）。[`client-only-vite-spa-pattern.md`](../../../frontend/client-only-vite-spa-pattern/README.md)のベースとなったリポジトリ |
| [uchi-stock/opinion-map](https://github.com/uchi-stock/opinion-map) | submodule + `reusable-ci.yml`（`deploy.yml`は独自運用） | イベントの意見を匿名で集め、AIで整理する地図。React + Vite、バックエンドはOSLS + Lambda + API Gateway + DynamoDB、配信はS3 + CloudFront。広聴AI（OSS）を分析のたびにFargateで一回だけ動かす。管理画面はGoogleログイン（[`lambda-api-firebase-auth-pattern.md`](../../../infra-auth/lambda-api-firebase-auth-pattern/README.md)とは別の独自方式）。参加者はログイン不要 |
| [uchi-stock/youtube-radar](https://github.com/uchi-stock/youtube-radar) | submodule + `reusable-ci.yml`/`reusable-cd.yml`/`reusable-codeql.yml`（`deploy-serverless`複合action使用） | お気に入りのYouTubeチャンネルの新着動画をAIが要約し、LINEへ通知するアプリ。バックエンドはLambda（EventBridge Schedule）+ DynamoDB、frontendはS3 + CloudFront。公開URLはスタック出力から動的に決まるため、`site/apps.json`には未掲載 |
