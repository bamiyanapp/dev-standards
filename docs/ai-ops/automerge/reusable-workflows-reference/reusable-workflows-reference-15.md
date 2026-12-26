# reusable workflow 導入・入力リファレンス（15 / 23）

`secrets.BOT_TOKEN`（任意）を渡すと、`release` jobでのバージョン更新コミット・タグのpush、GitHub Release作成に利用される。**`base_branch`へのpushがCDワークフローのトリガーとなる**。**そのため`enable_release: true`で運用する場合は`BOT_TOKEN`の設定を推奨する**（`GITHUB_TOKEN`によるpushはCDをトリガーしない）。

`enable_release: true`で運用する場合を考える。参照側リポジトリのルート`package.json`の`devDependencies`に、`semantic-release`本体と以下のプラグインが必要（issue #1267）。`release` jobは`npm ci`のみを行い、これらをインストールしない。不足している場合、`npx semantic-release`が`Cannot find module '@semantic-release/changelog'`等で即座に失敗する。

- `semantic-release`
- `@semantic-release/changelog`
- `@semantic-release/commit-analyzer`
- `@semantic-release/exec`
- `@semantic-release/git`
- `@semantic-release/github`
- `@semantic-release/npm`
- `@semantic-release/release-notes-generator`

## `reusable-codeql.yml`

参照側の `.github/workflows/codeql.yml` から呼び出す。`uses: bamiyanapp/dev-standards/.github/workflows/reusable-codeql.yml@v1.0.0` ＋ `with:` で値を指定する。`@main`のような未固定のブランチ参照は避け、タグで固定すること。参照側の`codeql.yml`自体の`on:`に`push`・`pull_request`・`schedule`（週次等の定期実行、コード変更が無い期間もクエリセット更新を検知するため推奨）を設定する。指定できる入力は以下の通り。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `languages` | CodeQLで解析する言語をJSON配列形式で指定する（例: `'["javascript-typescript"]'`）。GitHub Actions matrixとしてlanguageごとに展開される | `'["javascript-typescript"]'` |

CodeQLを必須チェックにするかどうかは参照側リポジトリのブランチ保護設定（Required status checks）側の責務である。このワークフロー自体は`reusable-ci.yml`の`merge` jobのマージ処理に関与しない。


## `reusable-backup-dynamodb.yml`

DynamoDBテーブルのオンデマンドバックアップを手動実行で取得する。参照側は`workflow_dispatch`トリガーを持つ薄いワークフローからこのワークフローを呼び出す構成にする（例: `.github/workflows/backup-dynamodb.yml`）。

```yaml
on:
  workflow_dispatch: {}

jobs:
  backup:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-backup-dynamodb.yml@v1.0.0
    with:
      table_names: '["my-table-a", "my-table-b"]'
    secrets:
      AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
      AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `table_names` | バックアップ対象のDynamoDBテーブル名をJSON配列形式で指定する | （必須） |
| `aws_region` | テーブルが存在するAWSリージョン | `ap-northeast-1` |
| `role_to_assume` | OIDCで引き受けるIAMロールのARN。指定するとアクセスキーを使わない（[`aws-oidc-deploy-pattern.md`](../../../infra-auth/aws-oidc-deploy-pattern.md)） | （空） |

認証は、次のどちらかを選ぶ。`role_to_assume`を指定する（OIDC）か、`secrets.AWS_ACCESS_KEY_ID`・`secrets.AWS_SECRET_ACCESS_KEY`を渡す（長期キー）。どちらも無ければ、最初のstepで失敗する。両方あれば、OIDCを優先して警告する。OIDCのときは、呼び出し側のjobに`permissions: { contents: read, id-token: write }`が要る。このworkflowは`permissions`を宣言せず、呼び出し側の権限を引き継ぐため、長期キーの呼び出しは無変更で動く。結果はテーブルごとの成功/失敗・Backup ARNを表形式でJob Summaryへ出力する。オンデマンドバックアップはPITRと異なり自動削除されないため、不要になったら手動で削除すること。
