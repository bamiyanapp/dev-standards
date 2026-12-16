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

![技術要素の採用パターン (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/standard-tech-stack-1.png?beb71737bdbeb49528789ad5abe978120c826f13)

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

![標準構成を全て採用した場合の全体構成 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/standard-tech-stack-2.png?36644953fa1931a2d3f654ed5a1ee03c49f01be6)

## 個人情報の扱い（全プロジェクト共通）

「2. ログイン」の通り、フロントエンド自体は誰でも閲覧できる状態を前提とする。bamiyanapp配下のリポジトリも基本的に公開（Public）であるため、**フロントエンドが公開であることとリポジトリが公開であることは同じ前提の両面**として扱う。実在の個人（家族・顧客・ユーザー）のデータを扱うプロダクトは、コンテンツ・コード・コミット履歴・PR/Issue本文のいずれにも実在の個人情報を一切持ち込まない設計にする。個人単位のデータは実行時にAPI経由（認証済み）で取得する形にとどめ、リポジトリには置かない。詳細な原則・チェックリストは[`public-repo-no-pii-pattern.md`](public-repo-no-pii-pattern.md)を参照。

## 1. フロントエンド（全プロジェクトで採用）

React 19 + Vite + TypeScript + Bootstrap 5.3の単一パッケージ構成。詳細は[`client-only-vite-spa-pattern.md`](client-only-vite-spa-pattern.md)を参照。

横断的UIコンポーネント・共通規約: ナビゲーション・PWA関連コンポーネント・Bootstrapテーマ等のsymlink共有は[`shared-ui-components.md`](shared-ui-components.md)を参照する。共通フォント・トップページ必須表示項目（バージョン・更新日時）等の規約は[`frontend-ui-conventions.md`](frontend-ui-conventions.md)を参照する（いずれもプロダクトに応じて任意採用）。

テスト・lint: vitest + Testing Library（フロントエンド単体）、oxlint（lint）。バックエンドAPIを持つ場合はPlaywrightによる実バックエンド直結のE2Eも行う。詳細は[`client-only-vite-spa-pattern.md`](client-only-vite-spa-pattern.md)を参照。lintルール（複雑度・sonarjs等）の具体的な推奨値は[`code-quality-conventions.md`](code-quality-conventions.md)を参照。テストカバレッジ閾値・コード重複検知の目標値は[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)を参照。

## 2. ログイン（認証）: 必要な場合のみ採用

ログイン不要なプロダクトは本節を採用しない。必要な場合も、フロントエンド自体は誰でも閲覧できる状態を保ち（トップページ等での案内が必要なため）、API呼び出し単位で認証する。

| 標準構成 | 詳細ドキュメント | 検証済みプロダクト |
|---|---|---|
| Firebase Authentication（Google SSO）+ API Gateway + Lambda（OSLS）+ DynamoDB | [`lambda-api-firebase-auth-pattern.md`](lambda-api-firebase-auth-pattern.md) | uchi-stock |
| Google OAuthのIDトークンをバックエンドで直接検証 + API Gateway + Lambda（OSLS）+ DynamoDB（「3. バックエンドAPI」の標準構成と組み合わせる） | 認証ロジックは[`serverless-api-dynamodb-pattern.md`](serverless-api-dynamodb-pattern.md)「認証パターン（Cognitoを使わない）」を参照（同ドキュメントの実装例自体はAWS SAMだが、認証ロジック自体はデプロイツールと独立している） | Camp-Stock |
| LINEログイン（LIFF）+ API Gateway + Lambda（OSLS）+ DynamoDB（利用者の経路がLINEの場合） | [`line-login-liff-pattern.md`](line-login-liff-pattern.md) | uchi-stock/machiasobi |

サイトの閲覧自体（トップページ含め）を非公開にしたい場合は標準構成の対象外。[`serverless-static-site-pattern.md`](serverless-static-site-pattern.md)（Cognito + Lambda@Edgeによる全リクエスト認証ゲート）を個別に検討する。

<details>
<summary>ログインの選択肢ごとの流れ（mermaid図）</summary>

```mermaid
graph TD
    subgraph C["C. 標準外: サイト全体を非公開にする"]
        direction TB
        C1[ブラウザ] --> C2[CloudFront]
        C2 --> C3["Lambda@Edge<br/>Cognitoで全リクエストを認証"]
        C3 --> C4[S3]
    end
    subgraph B["B. Google IDトークンの直接検証（標準）"]
        direction TB
        B1[ブラウザ<br/>Googleでログイン] -->|"初回のみ: IDトークン"| B2[Lambda<br/>検証し、セッショントークンを発行]
        B2 --> B3[(DynamoDB)]
    end
    subgraph A["A. Firebase Authentication（標準）"]
        direction TB
        A1[ブラウザ<br/>Firebase SDKでログイン] -->|"毎回: ID Token"| A2[API Gateway + Lambda<br/>firebase-adminで検証]
        A2 --> A3[(DynamoDB)]
    end
```

</details>

![ログインの選択肢ごとの流れ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/standard-tech-stack-3.png?36644953fa1931a2d3f654ed5a1ee03c49f01be6)

## 3. バックエンドAPI: 必要な場合のみ採用

バックエンドAPIが不要なプロダクトは本節を採用せず、フロントエンドのみで完結させる。標準構成はOSLS + Lambda + API Gateway + DynamoDBの1つ（ログインの有無・方式とは独立に使える。「2. ログイン」の各構成はどちらもこの基盤と組み合わせられる）。ホスティング（S3 + CloudFront、「4. ホスティング」）とは別スタックとしてデプロイする。

| 標準構成 | 詳細ドキュメント |
|---|---|
| OSLS + Lambda + API Gateway + DynamoDB（REST）。WebSocketによるリアルタイム双方向通信が必要な場合は、同じOSLSサービス内にAPI Gateway WebSocket APIを追加する | 基本構成: [`nextjs-static-lambda-pattern.md`](nextjs-static-lambda-pattern.md)「全体構成」のバックエンド部分。WebSocket追加: [`serverless-spa-pattern.md`](serverless-spa-pattern.md)「バックエンド」。Firebase Authenticationとの組み合わせ実装例: [`lambda-api-firebase-auth-pattern.md`](lambda-api-firebase-auth-pattern.md)。Google IDトークン直接検証との組み合わせ（認証ロジックのみ）: [`serverless-api-dynamodb-pattern.md`](serverless-api-dynamodb-pattern.md)「認証パターン（Cognitoを使わない）」 |

バックエンド実装上の個別パターン（採用した構成に応じて任意で組み合わせる）は以下のとおり。

- Node.js `https.request`のレスポンスボディ文字化け対策: [`https-response-buffer-encoding-pattern.md`](https-response-buffer-encoding-pattern.md)
- LLM APIのdual-format JSON応答: [`llm-dual-format-response-pattern.md`](llm-dual-format-response-pattern.md)
- 静的コンテンツのDynamoDB冪等同期: [`deterministic-seed-id-pattern.md`](deterministic-seed-id-pattern.md)
- 実認証情報の無いサンドボックスからの本番データ調査・修正: [`sandboxed-agent-production-data-pattern.md`](sandboxed-agent-production-data-pattern.md)
- 日次利用回数の上限: [`daily-rate-limit-pattern.md`](daily-rate-limit-pattern.md)

<details>
<summary>バックエンドAPIの構成（RESTのみ・WebSocketを足す場合）（mermaid図）</summary>

```mermaid
graph TD
    subgraph OSLS[同じOSLSサービス]
        REST[API Gateway<br/>REST API] --> L1[Lambda<br/>業務ロジック]
        WS[API Gateway<br/>WebSocket API<br/>任意] --> L2[Lambda<br/>$connect・$disconnect・業務ルート]
    end
    Browser[ブラウザ] -->|HTTP| REST
    Browser <-->|"リアルタイム双方向<br/>（必要な場合のみ）"| WS
    L1 --> DDB[(DynamoDB)]
    L2 --> DDB
```

</details>

![バックエンドAPIの構成 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/standard-tech-stack-4.png?36644953fa1931a2d3f654ed5a1ee03c49f01be6)

### 検討済み: APIをCloudFront配下の同一オリジンで提供する構成は、標準にしない

`/api/*`のビヘイビアでAPIをCloudFront配下に置く案を検討し、標準には採らないと決めた（#1404、2026-11）。
同じ検討を繰り返さないため、理由を残す。

- 利点は、URLの埋め込み・CORS・プリフライトが要らなくなることである。
- 一方で、`/api/*`のキャッシュ設定を誤ると、他人の応答が返る事故になる。動的エンドポイントのキャッシュで、ログイン不能になった実例がある。
- 認証がCookieになるとCSRF対策が要り、短命Bearerトークンのパターンとの整理も要る。
- blue-green（stable/canary）では、フロントエンドとAPIの版の対応を、別に保つ仕組みが要る。
- WebSocketは対象外のままで、構成が二本立てになる。
- 現状の別オリジン構成は、CORSの許可オリジン制限と短命Bearerトークンで、支障なく運用できている。
- 参照側が個別に同一オリジンを選ぶのは妨げない。その場合の注意は、上の難所に従う。

## 4. ホスティング（全プロジェクトで採用）

S3 + CloudFront。ログイン・バックエンドAPIの有無によらず共通。詳細は[`static-hosting-pattern.md`](static-hosting-pattern.md)を参照。

## 5. PWA: 必要な場合のみ採用

初期ローディング表示は[`pwa-initial-loading-indicator.md`](pwa-initial-loading-indicator.md)を参照。Service Workerのキャッシュ更新・反映パターンは[`service-worker-update-pattern.md`](service-worker-update-pattern.md)を参照。ホーム画面アイコンの生成手順は[`pwa-icon-generation-pattern.md`](pwa-icon-generation-pattern.md)を参照。

## 6. CI/CD（全プロジェクトで採用）

reusable-ci.yml（lint/test/build/自動マージ）+ reusable-cd.yml（semantic-release）。詳細な入力・仕様は[`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)を参照。

<details>
<summary>CI/CDの流れ（mermaid図）</summary>

```mermaid
graph TD
    PR[PRを作成] --> CI[reusable-ci.yml<br/>lint・test・build]
    CI --> Merge[人間がマージ]
    Merge --> CD[reusable-cd.yml<br/>semantic-releaseでバージョンを決める]
    CD --> Deploy[S3 / CloudFront・Lambdaへ<br/>デプロイ]
```

</details>

![CI/CDの流れ (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/standard-tech-stack-5.png?36644953fa1931a2d3f654ed5a1ee03c49f01be6)

## 7. コミット規約・開発フロー（全プロジェクトで採用）

コミット規約はConventional Commits・commitlintに従う。詳細はリポジトリルート`commitlint.config.cjs`・`.claude/skills/git-conventions`を参照。開発フロー（Issue駆動、Git運用、コードレビュー観点等、Claude Code向け）はリポジトリルート`CLAUDE.md`・`.claude/skills/`を参照。

## 新規プロジェクトの立ち上げ手順（最短ルート）

1. **リポジトリ作成・dev-standardsの取り込み**（共通）

   ```sh
   git submodule add -b main https://github.com/bamiyanapp/dev-standards.git dev-standards
   node dev-standards/scripts/bootstrap.js
   ```

   `CLAUDE.md`を新規作成する。先頭で`@dev-standards/CLAUDE.md`をインポートする（[`reusable-workflows-reference.md`](reusable-workflows-reference.md)「参照側リポジトリでの導入」参照）。

   GitHubリポジトリのSettings > General > Pull Requestsで「Automatically delete head branches」を有効化する。この設定が無効だと、マージ済みPRのブランチが削除されずに残り続け、後から大量の不要ブランチを手動整理する手間が生じる。この設定はClaude Codeの利用するプロキシ経由でのリポジトリ設定変更がブロックされているため、人間が直接設定する必要がある。

   あわせて、[`repository-security-settings.md`](repository-security-settings.md)の基準を、リポジトリ作成時に一度確かめる。AIコーディングツールの設定ファイルを守る設定は、次の2つである（#1760）。
   - [`templates/CODEOWNERS`](../templates/CODEOWNERS)を`.github/CODEOWNERS`へコピーし、`@OWNER`を管理者のアカウントへ置き換える
   - Settings > Rules > Rulesetsで、mainのルールセットの「Require review from Code Owners」を有効にする。この設定は人間が行う。スマホのブラウザから設定できる

2. **フロントエンドの雛形を用意**

   [`client-only-vite-spa-pattern.md`](client-only-vite-spa-pattern.md)「新規プロジェクトでの始め方」に沿って構築する。現時点ではコピー可能な雛形ディレクトリは無く、ドキュメント記載の設定を手動で組み立てる。

3. **横断的UIコンポーネント・PWAパターンの適用**（「1. フロントエンド」共通規約・「5. PWA」が必要な場合のみ）

   `sync-manifest.local.json`へエントリを追加する。`node dev-standards/scripts/bootstrap.js`を再実行する。参照先は[`shared-ui-components.md`](shared-ui-components.md)・[`pwa-initial-loading-indicator.md`](pwa-initial-loading-indicator.md)である。加えて[`service-worker-update-pattern.md`](service-worker-update-pattern.md)も参照。TypeScriptプロジェクトへ導入する場合は[`client-only-vite-spa-pattern.md`](client-only-vite-spa-pattern.md)「PWA・共有UIコンポーネント導入時の注意点」も併せて参照する。

4. **「2. ログイン」が必要な場合、標準構成を導入**（不要なら本手順自体をスキップ）

   - Firebase Authenticationを使う場合: [`lambda-api-firebase-auth-pattern.md`](lambda-api-firebase-auth-pattern.md)に沿って構築する。Firebase Authentication + API Gateway + Lambda（OSLS）+ DynamoDBの構成である
   - Cognito/Firebaseを使わず、独自のバックエンドAPI（DB読み書きを伴う業務ロジック）を持つ場合を考える。手順5の「3. バックエンドAPI」標準構成（OSLS）を構築する。その上で[`serverless-api-dynamodb-pattern.md`](serverless-api-dynamodb-pattern.md)「認証パターン（Cognitoを使わない）」に沿って構築する。Google IDトークンをバックエンドで直接検証するミドルウェアを追加する

5. **「3. バックエンドAPI」が必要な場合、標準構成を導入**（手順4で導入済みの場合、または不要な場合は本手順自体をスキップ）

   [`nextjs-static-lambda-pattern.md`](nextjs-static-lambda-pattern.md)に沿ってAWS Lambda + API Gateway + DynamoDB（OSLS）を構築する。WebSocketによるリアルタイム双方向通信も必要な場合を考える。[`serverless-spa-pattern.md`](serverless-spa-pattern.md)のAPI Gateway WebSocket API追加方法も併せて参照する。フロントエンドはnpm workspaces構成にする。詳細は[`client-only-vite-spa-pattern.md`](client-only-vite-spa-pattern.md)「npm workspacesでバックエンドと組み合わせる場合」を参照。

6. **「4. ホスティング」を構築**（共通）

   [`static-hosting-pattern.md`](static-hosting-pattern.md)に沿ってS3 + CloudFrontを構築する。

7. **「6. CI/CD」を有効化**

   [`cicd-pipeline-specification.md`](cicd-pipeline-specification.md)に沿って構築する。`.github/workflows/ci.yml`・`cd.yml`から`reusable-ci.yml`・`reusable-cd.yml`を`uses:`で呼び出す。`self_ref`と、[`security-checks-default-on.md`](security-checks-default-on.md)の`enable_*`（AI設定ファイルの変更の検知を含む）を最初から有効にする。`workspaces`（バックエンドと組み合わせる場合）・`enable_release`（semantic-release運用する場合）等がある。`enable_e2e_test`（Playwright E2Eを行う場合）等、プロダクトに応じた入力を選ぶ。

8. **各種lint/test/buildが通ることを確認してから最初のPRを作成する**

## 個人情報を扱うプロダクトのための参考実装

実在の個人（家族・顧客・ユーザー）のデータを扱うプロダクトには参考実装がある。データはDBに置きAPI経由で取得し、コンテンツ・コミットへの個人情報混入を防ぐ具体的な仕組みを持つ。詳細は[`public-repo-no-pii-pattern.md`](public-repo-no-pii-pattern.md)を参照。

## この索引に無いもの

上記に当てはまらない個別の技術判断（特定の外部API連携の設計、プロダクト固有のドメインロジック等）は、この標準スタックの対象外。プロダクトごとの`infra/README.md`・`CLAUDE.md`（プロジェクト固有ルール）に記載する。

既存プロダクトの中には、上記標準構成と異なるフロントエンドフレームワーク（Electric-Chair-ArenaのNext.js構成）・ホスティング（GitHub Pages）を使うものが存在する。ログイン方式（サイト全体保護、[`serverless-static-site-pattern.md`](serverless-static-site-pattern.md)）が異なるものも存在する。examinationは元々Tailwind CSS v4 + daisyUI 5構成だったが、bamiyanapp/examination#308でBootstrap 5.3へ移行済み。これらへの遡及適用は本ドキュメントの対象外で、新規プロダクトの標準としてのみ上記構成を採用する。

新しいプロダクトで得られた知見が複数プロダクトへ再利用できると判断した場合は、既存ドキュメントへの追記または新規ドキュメント追加を検討し、本ドキュメントの一覧へ追加する。
