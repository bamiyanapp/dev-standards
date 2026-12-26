# 検証スキーマの共有

画面側とサーバー側で、入力の検証の決まりを共有する方法である。

## 比較と決定

| 候補 | 評価 |
|---|---|
| zod | 表現力は高い。ただし、全ての参照側に依存が増える |
| JSON Schemaとajv | 言語をまたげる。ただし、道具と書き方が増える |
| 既存の`validation.js`の拡張 | 依存が増えない。配布の制約に合う |

決定は、既存の`validation.js`の拡張である。
共有部品はsymlinkで配り、依存は製品側が持つ。
依存の無い形が、その制約に合うためである。
Pythonのプロジェクトは、コードを共有できない。
スキーマの内容（項目・上限・必須）だけを、文書で揃える。

## 使い方

スキーマは、製品側の共有できる場所に1つ置く。
画面側とサーバー側の、両方から読む。

```js
const { defineSchema } = require("dev-standards/shared/lambda/validation.js");

const validateEntry = defineSchema({
  name: { type: "string", required: true, max: 100 },
  count: { type: "number", min: 0, integer: true },
  memo: { type: "string", max: 1000 },
});
```

検証の失敗は、`ValidationError`になる。
エラー文言には、入力値そのものを含めない。
