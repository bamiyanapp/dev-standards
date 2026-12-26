# 標準技術スタック（新規プロジェクトのクイックスタート）

新しいプロダクトを立ち上げる際、ゼロから技術選定・雛形作成をせずに最短で始められるよう、実プロダクトで検証済みの構成を要素（関心事）ごとの「標準構成」としてまとめる。個々の要素は既にdev-standards配下に個別ドキュメント・雛形として存在するため、本ドキュメントはそれらを一望できる索引と、着手手順のチェックリストを兼ねる。

対象は、いずれも小規模なWebプロダクト（大規模スケールは想定しない）。**各要素は独立して採用可否を判断する**。ログイン・バックエンドAPI等、プロダクトに不要な要素はその節ごと採用しない。必要な要素のみ、以下の標準構成に従って導入する。


## 選定の考え方

フロントエンド・ホスティングは全プロダクト共通の標準構成を使う。ログイン・バックエンドAPIはそれぞれ独立に要否を判断し、必要な場合のみ該当する節の標準構成を採用する（ログインの要否・方式は、バックエンドAPIの基盤選択に影響しない）。

<details>
<summary>技術要素の採用パターン（mermaid図）</summary>

```mermaid
graph TD
    Start[新規プロジェクト] --> FE[1. フロントエンド<br/>全プロジェクト共通]
    Start --> Host[4. ホスティング<br/>全プロジェクト共通]
    Start --> CICD[6. CI/CD<br/>全プロジェクト共通]
    Start --> LoginQ{2. ログインが<br/>必要か}
    Start --> ApiQ{3. バックエンドAPIが<br/>必要か}
    Start --> PwaQ{5. PWAが<br/>必要か}

    LoginQ -->|不要| SkipLogin[本節を採用しない]
    LoginQ -->|必要| LoginChoice[Firebase Authentication<br/>または<br/>Google IDトークン直接検証]

    ApiQ -->|不要| SkipApi[フロントエンドのみで完結]
    ApiQ -->|必要| ApiBase[OSLS + Lambda +<br/>API Gateway + DynamoDB]

    LoginChoice -.独立に組み合わせ可能.-> ApiBase

    PwaQ -->|不要| SkipPwa[本節を採用しない]
    PwaQ -->|必要| PwaImpl[初期ローディング・<br/>Service Worker更新パターン]
```

</details>

![技術要素の採用パターン (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/standard-tech-stack-01-1.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

<details>
<summary>標準構成を全て採用した場合の全体構成（mermaid図）</summary>

```mermaid
graph TD
    User[ブラウザ]
    User -->|静的ファイルを取得| CF[CloudFront]
    CF --> S3[S3<br/>React SPA]
    User -->|"API呼び出し<br/>（トークン付き）"| APIGW[API Gateway<br/>REST / WebSocket]
    APIGW --> Lambda[Lambda<br/>OSLSでデプロイ]
    Lambda --> DDB[(DynamoDB)]
    User -.->|ログイン| IdP[IdP<br/>Firebase または Google]
    GHA[GitHub Actions<br/>reusable-ci / cd] -.->|デプロイ| CF
    GHA -.->|デプロイ| Lambda
```

</details>

![標準構成を全て採用した場合の全体構成 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/standard-tech-stack-01-2.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)


## 個人情報の扱い（全プロジェクト共通）

「2. ログイン」の通り、フロントエンド自体は誰でも閲覧できる状態を前提とする。bamiyanapp配下のリポジトリも基本的に公開（Public）であるため、**フロントエンドが公開であることとリポジトリが公開であることは同じ前提の両面**として扱う。実在の個人（家族・顧客・ユーザー）のデータを扱うプロダクトは、コンテンツ・コード・コミット履歴・PR/Issue本文のいずれにも実在の個人情報を一切持ち込まない設計にする。個人単位のデータは実行時にAPI経由（認証済み）で取得する形にとどめ、リポジトリには置かない。詳細な原則・チェックリストは[`public-repo-no-pii-pattern.md`](../../privacy-ops/public-repo-no-pii-pattern.md)を参照。


## 1. フロントエンド（全プロジェクトで採用）

React 19 + Vite + TypeScript + Bootstrap 5.3の単一パッケージ構成。詳細は[`client-only-vite-spa-pattern.md`](../../frontend/client-only-vite-spa-pattern/README.md)を参照。

横断的UIコンポーネント・共通規約: ナビゲーション・PWA関連コンポーネント・Bootstrapテーマ等のsymlink共有は[`shared-ui-components.md`](../../frontend/shared-ui-components/README.md)を参照する。共通フォント・トップページ必須表示項目（バージョン・更新日時）等の規約は[`frontend-ui-conventions.md`](../../frontend/frontend-ui-conventions/README.md)を参照する（いずれもプロダクトに応じて任意採用）。

テスト・lint: vitest + Testing Library（フロントエンド単体）、oxlint（lint）。バックエンドAPIを持つ場合はPlaywrightによる実バックエンド直結のE2Eも行う。詳細は[`client-only-vite-spa-pattern.md`](../../frontend/client-only-vite-spa-pattern/README.md)を参照。lintルール（複雑度・sonarjs等）の具体的な推奨値は[`code-quality-conventions.md`](../../ci-cd/test-quality/code-quality-conventions/README.md)を参照。テストカバレッジ閾値・コード重複検知の目標値は[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)を参照。
