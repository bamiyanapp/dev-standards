# Firebase Authentication + API Gateway/Lambda(OSLS) + DynamoDBによるバックエンドAPIパターン（4 / 4）

## デプロイ運用（`reusable-cd.yml`を使わない場合）

`reusable-cd.yml`は「`base_branch`→`release_branch`の同期・`release_branch`上でのリリース」を前提とした構成である。semantic-releaseを`base_branch`（`main`）に対して直接実行する運用（`.releaserc.cjs`の`branches: ["main"]`）を選ぶプロダクトでは前提が一致しない。この場合`cd.yml`はプロダクト固有のワークフローとして自前で維持し、`reusable-ci.yml`のみを利用する。

- semantic-releaseの実行・CHANGELOG生成をする。GitHub Pagesへのフロントエンドデプロイ（[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)の`deploy-github-pages`複合action）がある。Lambdaへのバックエンドデプロイ（`osls deploy`）もある。それぞれ独立したjobとして`cd.yml`に定義する
- Lambdaデプロイ前にDynamoDBの破壊的変更チェック・バックアップを行う運用にする場合を考える。`FORCE_DEPLOY`のような手動フラグで例外的に強行できるようにしておく。これにより、意図した破壊的変更（テーブル構造の変更等）まで機械的にブロックしてしまう事故を避けられる。チェック自体は `scripts/check-destructive-changes.js` が共通実装である（#1832 候補7）。`serverless print` で現在と比較元（既定は `HEAD`、`--base` で変更可能）の設定を解決する。DynamoDBテーブルの削除・`TableName`・`KeySchema`・`AttributeDefinitions` の変更を検出する。それ以外のリソースの削除・Type変更も検出し、デプロイを止める。設定の解決に失敗した場合は既定で警告して続行するため、安全側に倒す場合は `--strict` を付ける。バックアップはこのスクリプトの対象外で、別途行う


## 必要なGitHub Secretsの例

| 名前 | 用途 |
|---|---|
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | GitHub ActionsからAWSリソースを操作するIAMユーザーの認証情報（Organizationで設定済み。参照側での個別登録は不要。[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「共通の環境変数」参照） |
| `FIREBASE_SERVICE_ACCOUNT` | Firebaseサービスアカウントキー（JSON文字列）。Lambda環境変数として渡す |
| `VITE_USER_POOL_ID`等 | フロントエンドのFirebase設定値（プロジェクトIDやAPIキー等、Viteの`VITE_`prefix環境変数としてビルド時に埋め込む） |


## 実例

uchi-stock（`bamiyanapp/uchi-stock`）の`backend/`（`handler.js`・`serverless.yml`）が本パターンの実装例である。`.github/workflows/cd.yml`も同様に実装例である。
