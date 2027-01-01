# 本番データの後片付けを、数えるだけから始めるパターン

不要になった本番データを消すときは、まず、数えるだけの実行で、件数を確かめる。
件数が想定どおりだと分かってから、消す実行へ進む。
本番データの削除は、取り返しがつかないためである。
opinion-map #218 の決定（2026-12-31）が出どころである。

## 既存の文書との使い分け

| やること | 読む文書 |
|---|---|
| 値を足す・直す（移行・補完） | [DynamoDBの安全なバックフィル](../../backend/api-data/dynamodb-safe-backfill-pattern.md) |
| 読み取りだけで、本番の状態を調べる | [サンドボックス型エージェントと本番データ](sandboxed-agent-production-data-pattern.md) |
| **不要なデータを消す** | この文書 |

## 原則

- 対象は、キー接頭辞で限定する。テーブル全体を対象にしない
- 名前・ハッシュ・キーを、ログとJob Summaryへ出さない。出すのは、件数だけである
- 既定は、数えるだけ（`count`）。消す（`delete`）は、明示したときだけである
- 消す実行は、自動化しない。手動で起動し、件数を確かめてから進める

## 手順

1. **数える**: 一時workflowを、`count`で手動実行する。件数を、issueのコメントへ記録する
2. **確かめる**: 件数が、想定どおりかを見る。想定と違えば、消さずに、対象の条件を見直す
3. **消す**: `delete`で、手動実行する。記録した件数を、入力として渡す。実際の件数と違えば、何も消さずに止まる
4. **再び数える**: `count`で実行し、0件であることを確かめる
5. **後片付け**: 一時workflowを、削除するPRを出す。設計文書に、消したデータの記述があれば、更新する

## 一時workflow

```yaml
name: cleanup-data
on:
  workflow_dispatch:
    inputs:
      mode:
        description: count（数えるだけ）か delete（消す）
        type: choice
        options: [count, delete]
        default: count
      prefix:
        description: 対象のキー接頭辞
        required: true
      expected_count:
        description: deleteのとき、issueに記録した件数
        required: false
permissions:
  id-token: write
  contents: read
jobs:
  cleanup:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<ピン留めしたSHA>
      - uses: aws-actions/configure-aws-credentials@<ピン留めしたSHA>
        with:
          role-to-assume: ${{ secrets.CLEANUP_ROLE_ARN }}
          aws-region: ap-northeast-1
      - name: Run
        env:
          MODE: ${{ inputs.mode }}
          PREFIX: ${{ inputs.prefix }}
          EXPECTED_COUNT: ${{ inputs.expected_count }}
          TABLE_NAME: ${{ vars.TABLE_NAME }}
        run: node scripts/cleanup.js | tee -a "$GITHUB_STEP_SUMMARY"
```

- 認証は、OIDCで行う（[AWSデプロイのOIDC化](../../infra-auth/aws-oidc-deploy-pattern.md)）。長期のキーを使わない
- 入力は、環境変数へ渡してから読む。`run`へ、直接埋め込まない

## スクリプト

```js
const { ScanCommand, BatchWriteCommand } = require("@aws-sdk/lib-dynamodb");

async function scanKeys(docClient, table, prefix) {
  const keys = [];
  let startKey;
  do {
    const r = await docClient.send(new ScanCommand({
      TableName: table,
      ProjectionExpression: "pk, sk",
      FilterExpression: "begins_with(pk, :p)",
      ExpressionAttributeValues: { ":p": prefix },
      ExclusiveStartKey: startKey,
    }));
    keys.push(...(r.Items ?? []).map(({ pk, sk }) => ({ pk, sk })));
    startKey = r.LastEvaluatedKey;
  } while (startKey);
  return keys;
}

async function deleteKeys(docClient, table, keys) {
  for (let i = 0; i < keys.length; i += 25) {
    let pending = keys.slice(i, i + 25).map((Key) => ({ DeleteRequest: { Key } }));
    while (pending.length > 0) {
      const r = await docClient.send(new BatchWriteCommand({ RequestItems: { [table]: pending } }));
      pending = r.UnprocessedItems?.[table] ?? [];
    }
  }
}

async function cleanup({ docClient, table, prefix, mode = "count", expectedCount }) {
  if (!prefix) throw new Error("prefixが空です");
  const keys = await scanKeys(docClient, table, prefix);
  console.log(`対象: ${keys.length}件`);
  if (mode !== "delete") return { count: keys.length, deleted: 0 };
  if (keys.length !== Number(expectedCount)) {
    throw new Error(`件数が違います（期待 ${expectedCount}、実際 ${keys.length}）`);
  }
  await deleteKeys(docClient, table, keys);
  return { count: keys.length, deleted: keys.length };
}

async function main() {
  const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
  const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");
  const docClient = DynamoDBDocumentClient.from(new DynamoDBClient({ region: "ap-northeast-1" }));
  const result = await cleanup({
    docClient,
    table: process.env.TABLE_NAME,
    prefix: process.env.PREFIX,
    mode: process.env.MODE,
    expectedCount: process.env.EXPECTED_COUNT,
  });
  console.log(`削除: ${result.deleted}件`);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
module.exports = { cleanup };
```

- ログへ出すのは、件数だけである。キーを出さない
- `UnprocessedItems`は、残りがなくなるまで、送り直す

## テストの観点

- `count`では、何も消えない。接頭辞に合うものだけが、数えられる
- `delete`で、期待の件数と違えば、何も消えずに止まる
- `delete`で、接頭辞に合うものだけが消え、ほかは残る
- 空の接頭辞は、拒否される
- ログに、キーの値が出ない
