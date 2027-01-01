# 共有リソースの、操作ごとの権限と連動削除のパターン

共有されたリソースへの操作は、操作ごとに、許可する範囲が違う。
追加・編集は、共有者にも許可し、削除は、所有者だけにする。
この権限を、画面の表示とAPIの認可の、両方へそろえる。
uchi-stock #720 の設計が出どころである。

## 問題: 権限が、画面とAPIでずれる

家族の在庫を表示中に、品目を追加・削除すると、エラーも出ず、意図と違う結果になる。

- 画面に削除のボタンが出るのに、APIが拒否する。または、その逆になる
- 存在しない対象への削除が、成功（204）に見える
- 親を消しても、子の履歴が残り、行き先のない記録になる

## 権限表

操作ごとの権限を、1つの表にして、画面とAPIの両方の元にする。

| 操作 | 所有者 | 共有者 | 第三者 |
|---|---|---|---|
| 参照 | 可 | 可 | 不可（403） |
| 追加 | 可 | 可 | 不可（403） |
| 編集 | 可 | 可 | 不可（403） |
| 削除 | 可 | **不可（403）** | 不可（403） |

- 追加は、共有者にも許可する。作るときは、**対象の所有者のリソース**として作る
- 追加の履歴は、所有者と操作者を分けて記録する（[履歴レコードの所有者と操作者](../backend/api-data/history-owner-actor-pattern.md)）
- 画面は、権限が無い表示中には、削除のボタンを出さない。表示の可否は、APIと同じ表から決める

## 削除の作り方

- 他人の対象を指定された削除は、403にする
- 存在しない対象の削除は、成功（204）にしない。条件つきの削除（`attribute_exists`）で、404にする
- 削除に成功したあと、子の履歴を、すべて消す

`ownerUserId`は、リクエストが指定する、対象の所有者である。
この値の確認だけでは、足りない。自分のIDと、他人の`itemId`を組み合わせて送れるためである。
そのため、親のキーに、所有者のIDを含める。他人の品目は、キーが一致せず、404になる。
子のキーは`ITEM#`と`itemId`で作るため、`itemId`は、全利用者で重ならない値にする。

```js
async function deleteItemWithChildren({ docClient, tableName, ownerUserId, authUserId, itemId }) {
  if (ownerUserId !== authUserId) return { statusCode: 403 }; // 削除は所有者のみ
  try {
    await docClient.send(new DeleteCommand({
      TableName: tableName,
      Key: { PK: `USER#${ownerUserId}`, SK: `ITEM#${itemId}` },
      ConditionExpression: "attribute_exists(PK)",
    }));
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return { statusCode: 404 };
    throw error;
  }
  let startKey;
  do {
    const page = await docClient.send(new QueryCommand({
      TableName: tableName,
      KeyConditionExpression: "PK = :pk",
      ExpressionAttributeValues: { ":pk": `ITEM#${itemId}` },
      ExclusiveStartKey: startKey,
    }));
    const keys = (page.Items ?? []).map(({ PK, SK }) => ({ PK, SK }));
    for (let i = 0; i < keys.length; i += 25) {
      const chunk = keys.slice(i, i + 25).map((Key) => ({ DeleteRequest: { Key } }));
      await docClient.send(new BatchWriteCommand({ RequestItems: { [tableName]: chunk } }));
    }
    startKey = page.LastEvaluatedKey;
  } while (startKey);
  return { statusCode: 204 };
}
```

- `BatchWriteCommand`は、1回に25件までである。25件ずつに分ける
- `Query`は、ページを分けて読む（`LastEvaluatedKey`）
- IAMに、`dynamodb:BatchWriteItem`を足す
- `BatchWriteCommand`は、処理しきれなかった分を、`UnprocessedItems`で返すことがある。本番では、残りを再送する

### 子の削除が途中で止まったとき

親の削除は、先に成功している。子の削除が途中で止まると、子が残る。
同じAPIを呼び直しても、親が無いため、404になり、残りを消せない。
残った子は、親が無いものとして読み飛ばすか、別の掃除の処理で消す。

[整合性チェックリスト](../backend/api-data/serverless-api-integrity-checklist/README.md)の「親削除時の子レコード」は、子→親の順を勧める。
本パターンは、親の条件つき削除で404を判定してから、子を消すため、順が逆になる。
やり直しで子を消せることを優先する場合は、チェックリストの順にする。その場合も、所有者の確認と404の判定を、子を消す前に行う。

## テストの観点

- 権限表の各マス（操作 × 所有者・共有者・第三者）が、表のとおりの応答になる
- 画面の削除ボタンの表示と、APIの認可が、一致する
- 存在しない対象の削除は、404になり、204にならない
- 自分の`ownerUserId`と、他人の`itemId`を組み合わせた削除は、404になり、他人の親子が残る
- 子の履歴が、すべて消える。26件以上でも、25件ずつに分かれて消える
- ページをまたぐ件数でも、すべて消える
- デプロイの定義に、`dynamodb:BatchWriteItem`がある

認可のテストの書き方は、[認可テストのパターン](../ci-cd/cicd-security/authorization-test-pattern.md)を参照する。

## 実例

- uchi-stock #720: 家族の在庫を表示中の、品目の追加・削除が、エラーも出さず、意図と違う結果になっていた
