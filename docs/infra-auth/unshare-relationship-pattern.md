# 双方向の共有関係を、解除するパターン

家族・チーム共有のように、2人の間に双方向の関係を作るアプリの、解除の標準である。
招待の受諾で成立した関係を、利用者が自分で解除できるようにする。
uchi-stock #728 の設計が出どころである。

## 問題: 成立した共有を、やめる手段が無い

[整合性チェックリスト](../backend/api-data/serverless-api-integrity-checklist/README.md)の「招待の受諾」は、双方向の関係を、`TransactWriteItems`で1回にまとめる。
成立した関係を取り消す側の決まりが無いと、利用者は、共有をやめられない。
管理者がデータを直接消すことになる。

## 解決: 冪等な削除と、2段階の確認

### API

- 関係を解除するAPIを足す（例: `DELETE /families/{familyUserId}`）
- 認証を必須にする。デモ・ゲストの利用者は、403にする
- 双方向の2つのレコードを、`TransactWriteCommand`で同時に削除する
- 条件式は付けない。片方が既に無くても成功させ、何度呼んでも同じ結果にする（冪等）。成功は204を返す
- どちらの当事者からでも、解除できる
- 自分側のキーは、認証済みのIDから作る。リクエストの値で、両側を指定させない。他人同士の関係は、消せない

```js
async function removeFamily({ authUserId, isDemo, familyUserId }) {
  if (isDemo) return { statusCode: 403 };
  await docClient.send(new TransactWriteCommand({
    TransactItems: [
      { Delete: { TableName: tableName, Key: { PK: `USER#${authUserId}`, SK: `FAMILY#${familyUserId}` } } },
      { Delete: { TableName: tableName, Key: { PK: `USER#${familyUserId}`, SK: `FAMILY#${authUserId}` } } },
    ],
  }));
  return { statusCode: 204 };
}
```

キーの形は、例である。既存のテーブルの命名に合わせる。

### 片方向だけ残った状態

過去の不具合や、トランザクションを使う前のデータで、片方のレコードだけが残ることがある。
上のAPIは、条件なしで両方を消す。残った片方も、もう一度呼べば消える。
別の掃除の処理は、要らない。

### 画面

- 一覧の行の中に、「解除する」と「やめる」の2段階の確認を出す。`window.confirm`は使わない
- 確認の文で、影響を伝える（お互いのデータが、見られなくなる）
- 成功したら、一覧を取り直す

## テストの観点

- 解除すると、両方向のレコードが消える
- どちらの当事者から呼んでも、成功する
- 既に片方、または両方が無くても、204を返す。2回呼んでも、同じ結果になる
- 片方だけ残った状態から呼ぶと、残りが消える
- 解除のあと、互いのデータへアクセスできない（両方向で確かめる）
- デモ・ゲストの利用者は、403になる。未認証は、401になる
- 自分が当事者でない関係は、消せない
