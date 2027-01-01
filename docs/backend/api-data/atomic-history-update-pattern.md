# 履歴と集計の原子更新パターン

履歴レコードの追加と、現在値・集計の更新を、1つのトランザクションにまとめる。
条件の付け方と、失敗の変換を、標準にする。
uchi-stock #721 の設計が出どころである。

## 問題: 2段階の書き込みは、途中で止まる

「履歴を書く」と「現在値を更新する」を、別々の書き込みにすると、次の問題が起きる。

- 片方だけ成功すると、履歴と現在値がずれる
- 同じキーの履歴を、上書きしてしまう
- 存在しない対象へ、更新が入り、空の対象が作られる
- 在庫の下限（0未満にしない）を、守れない

[整合性チェックリスト](serverless-api-integrity-checklist/README.md)の「複数の書き込みは`TransactWriteItems`で1回にまとめる」の、具体的な条件設計である。

## 解決: 条件つきの1トランザクションと、失敗の変換

### 条件の付け方

| 書き込み | 条件 | 防ぐもの |
|---|---|---|
| 履歴の`Put` | `attribute_not_exists(PK)` | 同じキーの上書き |
| 現在値の`Update` | `attribute_exists(PK)` | 存在しない対象の生成 |
| 現在値の`Update`（下限があるとき） | `currentStock >= :q`を、同じ`Update`の条件に足す | 下限を割る更新 |

どの書き込みにも、`ReturnValuesOnConditionCheckFailure: "ALL_OLD"`を付ける。
失敗したときに、対象が存在したかどうかを、判別できる。

```js
const { TransactWriteCommand } = require("@aws-sdk/lib-dynamodb");

async function recordConsumption({ docClient, tableName, itemId, historyKey, quantity, pace }) {
  const command = new TransactWriteCommand({
    TransactItems: [
      { Put: {
          TableName: tableName,
          Item: { PK: `ITEM#${itemId}`, SK: historyKey, type: "consume", quantity },
          ConditionExpression: "attribute_not_exists(PK)",
          ReturnValuesOnConditionCheckFailure: "ALL_OLD",
      } },
      { Update: {
          TableName: tableName,
          Key: { PK: `ITEM#${itemId}`, SK: "META" },
          UpdateExpression: "SET currentStock = currentStock - :q, pace = :pace",
          ConditionExpression: "attribute_exists(PK) AND currentStock >= :q",
          ExpressionAttributeValues: { ":q": quantity, ":pace": pace },
          ReturnValuesOnConditionCheckFailure: "ALL_OLD",
      } },
    ],
  });
  try {
    await docClient.send(command);
  } catch (error) {
    throw toApiError(error);
  }
}
```

### 失敗の変換

`TransactionCanceledException`の`CancellationReasons`は、`TransactItems`と同じ順に並ぶ。
どの書き込みが、条件に失敗したかを見て、APIの応答へ変換する。

```js
function toApiError(error) {
  if (error.name !== "TransactionCanceledException") return error;
  const [history, item] = error.CancellationReasons ?? [];
  if (history?.Code === "ConditionalCheckFailed") return { statusCode: 409, code: "KEY_CONFLICT" };
  if (item?.Code === "ConditionalCheckFailed") {
    return item.Item ? { statusCode: 409, code: "INSUFFICIENT" } : { statusCode: 404, code: "NOT_FOUND" };
  }
  return error;
}
```

| 失敗した書き込み | 意味 | 応答 |
|---|---|---|
| 履歴の`Put` | キーの衝突 | サーバーが作ったキーは、少し進めて、1回だけ再試行する。クライアントが指定したキーは、409 |
| 現在値の`Update`（`Item`が無い） | 対象が無い | 404 |
| 現在値の`Update`（`Item`がある） | 条件の不足（下限など） | 409 |

## 派生値の再計算

消費ペースなどの派生値は、トランザクションの前に、読み取って計算する。
今回のレコードを、メモリ上で加えて算出し、`Update`へ渡す。
トランザクションは、更新後の値を返さない。成功したあとで、取得し直して応答する。

## フロントエンドの、複数リクエスト

消費→購入のように、複数のリクエストを続けて送るときは、途中で失敗することがある。

- 成功した分の入力は、取り除く（初期の状態へ戻す）。再送で、二重に登録しない
- 409のときは、最新の値を取り直すよう、案内する

## テストの観点

- 同じキーの履歴は、上書きされず、409になる（サーバーが作ったキーは、1回だけ再試行する）
- 存在しない対象への更新は、404になり、対象が作られない
- 下限を割る更新は、409になり、履歴も書かれない
- 成功したときは、履歴と現在値の、両方が更新される
- 片方の条件が外れたとき、もう片方も書かれない

## 実例

- uchi-stock #721: 在庫の更新（履歴`Put`と品目`Update`）を、2段階の書き込みから、1つのトランザクションへ移した
