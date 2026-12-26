# SPA（Vite + React + Bootstrap）+ Serverless Framework独自バックエンドAPIパターン（4 / 5）

## デプロイ

`.github/actions/deploy-serverless`複合action（[#147](https://github.com/bamiyanapp/dev-standards/issues/147)）を使う。`setup-node → npm ci → デプロイコマンド実行`の定型パターンに加え、`EMFILE`対策も持つ。npm workspaces + `package.individually: true`構成ではこの問題が起きがちである。そのため、ファイルディスクリプタのソフトリミットをハードリミットまで引き上げる対策をデフォルトで内蔵している。

```yaml
- uses: bamiyanapp/dev-standards/.github/actions/deploy-serverless@v2.3.0
  with:
    working-directory: backend
    node-version: 22
    deploy-command: npx osls deploy
    workspaces: true
    aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
    aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
```

フロントエンドは`.github/actions/deploy-github-pages`（[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)参照）でGitHub Pagesへデプロイする。`workspaces: true`を指定して同様にデプロイする。両方とも`reusable-cd.yml`の`release`ジョブ（semantic-release）に`needs`させ、新バージョンがリリースされた場合のみ実行する。


## 運用: オンデマンドバックアップワークフロー

PITR（Point-in-Time Recovery、過去35日間の任意の時点への復旧用、常時有効）とは別に、追加の保険として手動実行できるオンデマンドバックアップworkflowを用意する。これはスキーマ移行・リソースインポート等の破壊的な作業の直前に「このタイミングの状態を明示的に残す」ためのものである。`workflow_dispatch`のみのため、スマートフォンのGitHub Web/モバイルアプリのActionsタブから実行できる。

```yaml
name: Backup DynamoDB Tables
run-name: Backup DynamoDB Tables (manual)

on:
  workflow_dispatch: {}

permissions:
  contents: read

jobs:
  backup:
    runs-on: ubuntu-latest
    env:
      AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
      AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
      AWS_DEFAULT_REGION: ap-northeast-1 # backend/serverless.ymlのprovider.regionと統一する
    steps:
      - name: Create on-demand backups
        run: |
          set -u

          # テーブル名はbackend/serverless.ymlのcustom.*TableNameと一致させる。
          # テーブル追加・リネーム時はこの配列も更新すること
          TABLES=(
            "<table-name-1>"
            "<table-name-2>"
          )

          TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
          FAILED=0

          echo "## DynamoDB バックアップ結果 (${TIMESTAMP})" >> "$GITHUB_STEP_SUMMARY"
          echo "" >> "$GITHUB_STEP_SUMMARY"
          echo "| テーブル | 結果 | Backup ARN |" >> "$GITHUB_STEP_SUMMARY"
          echo "|---|---|---|" >> "$GITHUB_STEP_SUMMARY"

          for TABLE in "${TABLES[@]}"; do
            BACKUP_NAME="${TABLE}-manual-${TIMESTAMP}"
            if RESULT=$(aws dynamodb create-backup \
              --table-name "$TABLE" \
              --backup-name "$BACKUP_NAME" \
              --output json 2>&1); then
              ARN=$(echo "$RESULT" | jq -r '.BackupDetails.BackupArn')
              echo "✅ ${TABLE}: ${ARN}"
              echo "| ${TABLE} | ✅ 成功 | \`${ARN}\` |" >> "$GITHUB_STEP_SUMMARY"
            else
              echo "❌ ${TABLE}: ${RESULT}" >&2
              echo "| ${TABLE} | ❌ 失敗 | ${RESULT} |" >> "$GITHUB_STEP_SUMMARY"
              FAILED=1
            fi
          done

          echo "" >> "$GITHUB_STEP_SUMMARY"
          echo "オンデマンドバックアップはPITRと異なり自動削除されないため、不要になったら手動で削除すること。" >> "$GITHUB_STEP_SUMMARY"

          if [ "$FAILED" -ne 0 ]; then
            echo "一部のテーブルでバックアップに失敗した。上記サマリーを確認すること" >&2
            exit 1
          fi
```


## 運用: CloudFormationリソースインポート（スタック分割・移管）

Serverless Framework（`osls`）は、既存のAWSリソースを新しいCloudFormationスタックの管理下へ取り込む「IMPORT」操作に対応していない。ステートフルリソース（DynamoDBテーブル等）を専用スタックへ分離する場合を考える。既存の`serverless.yml`からの分離である。[`blue-green-stage-pattern.md`](../../ci-cd/cicd-security/blue-green-stage-pattern/README.md)の導入等が該当する。この場合は、AWS CLIを直接オーケストレーションして実現する。

危険な操作（既存リソースの取り込み）を伴うため、change set作成のみを行う`preview`と、実際に実行する`execute`の二段階に分ける。

**事前準備（本workflow実行前）**:

1. 元の`serverless.yml`から対象リソースの定義を削除したPRをマージし、CDで本番へデプロイしておく。`DeletionPolicy: Retain`により物理リソースは削除されず、スタックの管理対象から外れて孤立した状態になる。CloudFormationのIMPORTは、取り込み対象の物理リソースがどのスタックにも属していないことを要求するため、この手順が必要になる
2. 新しい専用スタック定義（下記テンプレート中の`<data-stack-config>`、分離後のリソースのみを含む）を用意する

コピー＆調整用テンプレート（preview/execute workflow）: [`examples/serverless-spa-import-data-resources.yml`](../../examples/other-examples/serverless-spa-import-data-resources.yml)

change setは一定時間後に自動的に失効する。previewから時間を空けすぎた場合は再度previewから実行すること。
