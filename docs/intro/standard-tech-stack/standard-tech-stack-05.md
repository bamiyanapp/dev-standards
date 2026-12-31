# 標準技術スタック（新規プロジェクトのクイックスタート）（5 / 5）

`sync-manifest.local.json`へエントリを追加する。`node dev-standards/scripts/bootstrap.js`を再実行する。参照先は[`shared-ui-components.md`](../../frontend/shared-ui-components/README.md)・[`pwa-initial-loading-indicator.md`](../../frontend/pwa-initial-loading-indicator.md)である。加えて[`service-worker-update-pattern.md`](../../frontend/service-worker-update-pattern.md)も参照。TypeScriptプロジェクトへ導入する場合は[`client-only-vite-spa-pattern.md`](../../frontend/client-only-vite-spa-pattern/README.md)「PWA・共有UIコンポーネント導入時の注意点」も併せて参照する。

4. **「2. ログイン」が必要な場合、標準構成を導入**（不要なら本手順自体をスキップ）

   - Firebase Authenticationを使う場合: [`lambda-api-firebase-auth-pattern.md`](../../infra-auth/lambda-api-firebase-auth-pattern/README.md)に沿って構築する。Firebase Authentication + API Gateway + Lambda（OSLS）+ DynamoDBの構成である
   - Cognito/Firebaseを使わず、独自のバックエンドAPI（DB読み書きを伴う業務ロジック）を持つ場合を考える。手順5の「3. バックエンドAPI」標準構成（OSLS）を構築する。その上で[`serverless-api-dynamodb-pattern.md`](../../infra-auth/serverless-api-dynamodb-pattern/README.md)「認証パターン（Cognitoを使わない）」に沿って構築する。Google IDトークンをバックエンドで直接検証するミドルウェアを追加する

5. **「3. バックエンドAPI」が必要な場合、標準構成を導入**（手順4で導入済みの場合、または不要な場合は本手順自体をスキップ）

   [`nextjs-static-lambda-pattern.md`](../../infra-auth/nextjs-static-lambda-pattern/README.md)に沿ってAWS Lambda + API Gateway + DynamoDB（OSLS）を構築する。WebSocketによるリアルタイム双方向通信も必要な場合を考える。[`serverless-spa-pattern.md`](../../infra-auth/serverless-spa-pattern/README.md)のAPI Gateway WebSocket API追加方法も併せて参照する。フロントエンドはnpm workspaces構成にする。詳細は[`client-only-vite-spa-pattern.md`](../../frontend/client-only-vite-spa-pattern/README.md)「npm workspacesでバックエンドと組み合わせる場合」を参照。

6. **「4. ホスティング」を構築**（共通）

   [`static-hosting-pattern.md`](../../infra-auth/static-hosting-pattern.md)に沿ってS3 + CloudFrontを構築する。

7. **「6. CI/CD」を有効化**

   [`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)に沿って構築する。`.github/workflows/ci.yml`・`cd.yml`から`reusable-ci.yml`・`reusable-cd.yml`を`uses:`で呼び出す。`self_ref`と、[`security-checks-default-on/README.md`](../../ci-cd/cicd-security/security-checks-default-on/README.md)の`enable_*`（AI設定ファイルの変更の検知を含む）を最初から有効にする。`workspaces`（バックエンドと組み合わせる場合）・`enable_release`（semantic-release運用する場合）等がある。`enable_e2e_test`（Playwright E2Eを行う場合）等、プロダクトに応じた入力を選ぶ。

8. **各種lint/test/buildが通ることを確認してから最初のPRを作成する**

## 個人情報を扱うプロダクトのための参考実装

実在の個人（家族・顧客・ユーザー）のデータを扱うプロダクトには参考実装がある。データはDBに置きAPI経由で取得し、コンテンツ・コミットへの個人情報混入を防ぐ具体的な仕組みを持つ。詳細は[`public-repo-no-pii-pattern.md`](../../privacy-ops/public-repo-no-pii-pattern.md)を参照。


## この索引に無いもの

上記に当てはまらない個別の技術判断（特定の外部API連携の設計、プロダクト固有のドメインロジック等）は、この標準スタックの対象外。プロダクトごとの`infra/README.md`・`CLAUDE.md`（プロジェクト固有ルール）に記載する。

既存プロダクトの中には、上記標準構成と異なるフロントエンドフレームワーク（Electric-Chair-ArenaのNext.js構成）・ホスティング（GitHub Pages）を使うものが存在する。ログイン方式（サイト全体保護、[`serverless-static-site-pattern.md`](../../infra-auth/serverless-static-site-pattern/README.md)）が異なるものも存在する。examinationは元々Tailwind CSS v4 + daisyUI 5構成だったが、bamiyanapp/examination#308でBootstrap 5.3へ移行済み。これらへの遡及適用は本ドキュメントの対象外で、新規プロダクトの標準としてのみ上記構成を採用する。

新しいプロダクトで得られた知見が複数プロダクトへ再利用できると判断した場合は、既存ドキュメントへの追記または新規ドキュメント追加を検討し、本ドキュメントの一覧へ追加する。
