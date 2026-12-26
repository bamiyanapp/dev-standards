# Next.js静的サイト + GitHub Pages + Lambda（ログイン不要構成）パターン（4 / 4）

## 必要なGitHub Secrets / Variablesの例

| 名前 | 用途 |
|---|---|
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | GitHub ActionsからLambda/API Gateway/DynamoDBを操作するIAMユーザーの認証情報（`deploy-serverless`複合actionへ渡す）（Organizationで設定済み。参照側での個別登録は不要。[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「共通の環境変数」参照） |
| （GitHub Pages用の追加Secretsは不要） | `deploy-github-pages`複合actionは`GITHUB_TOKEN`のみで動作する |


## 初回セットアップ時によくある失敗

- **GitHub Pages Sourceの未切り替え**: `deploy-github-pages`複合actionへ初めて切り替えた直後に起きる。リポジトリのSettings > Pages > SourceをGitHub Web UIから手動で「GitHub Actions」へ変更するまで`deploy-frontend` jobが失敗し続ける。これはコード側では解決できない一度限りの手動作業として、PR本文・完了報告に明記しておく
- **jscpd/E2Eカバレッジの閾値設定**: `duplication_threshold`・`e2e_coverage_threshold`はプロダクトごとの実測値に依存する。そのため、他プロダクトの値をそのまま流用しない。CI実行を複数回行い、安定した実測値に対しラチェット方式（実測値より少し厳しい値）で設定する
- **basePath関連の404**: 前述のGitHub Pagesの罠を参照


## 実例

Electric-Chair-Arena（`bamiyanapp/Electric-Chair-Arena`）が本パターンの完全な実装例。関連issue: #189（GitHub Pagesデプロイ移行）、#201（OSLS移行）、#187（Playwright E2E導入）、#228（basePath起因のE2E失敗修正）。
