# APIの型を、契約ファイル1か所にまとめるパターン

APIの応答・要求の型を、サーバーと画面で、二重に書かない。
型だけを置く契約ファイルを1か所に作り、両方がそこから読む。
opinion-map #211 の決定が出どころである。

## 問題: 二重の型は、直し忘れで、ずれる

サーバーと画面で、同じ応答の型を、別々に書いていた。
項目を足したとき、片方を直し忘れる。型検査は通るが、画面が、古い形を前提に動く。

## 契約ファイル

応答と要求の形だけを置く、型だけのファイルを1か所に作る（例: `contract.ts`）。

```ts
// contract.ts: APIの応答と要求の形だけを置く。実行時のコードは入れない
export type ItemResponse = {
  id: string;
  name: string;
  quantity: number;
};

export type CreateItemRequest = {
  name: string;
  quantity: number;
};
```

実行時のコードが混ざっていないことは、機械で確かめる。

```sh
# 出力が無ければ合格。実行時に残る宣言（const・function・class・enum）を探す
grep -nE '^export (const|let|var|function|class|enum)' src/contract.ts
```

## 保存する記録の型は、動かさない

データベースへ保存する記録の型は、契約へ移さない。
APIに出さない項目（所有者のID・削除の印等）を含むからである。

- 記録の型は、サーバーの中に置く。画面へ見せない
- 記録から応答への変換で、出す項目を、1つずつ明示する

```ts
import type { ItemResponse } from "./contract";

type ItemRecord = ItemResponse & { ownerId: string; deletedAt?: string };

export function toResponse(record: ItemRecord): ItemResponse {
  return { id: record.id, name: record.name, quantity: record.quantity };
}
```

契約に項目を足すと、`toResponse`が型エラーになる。
直し忘れは、コンパイルの時点で見つかる。

## 画面側: 読み直して、再exportするだけ

画面側は、契約ファイルから`import type`で読み、再exportする。

```ts
import type { ItemResponse, CreateItemRequest } from "../../server/contract";
export type { ItemResponse, CreateItemRequest };
```

- `import type`は、コンパイル後に消える。実行時の読み込みが増えない
- 画面側に、同じ型を、もう一度書かない

## 移行の進め方

- 範囲ごとにPRを分ける。例: 参加者向け・分析等の記録・管理者向け
- 進める途中で、2か所の型が、実際に違っていることがある。サーバーの実装で、どちらが正しいかを確かめる。画面が間違っていたら、不具合として記録する

## 完了条件

各PRで、次が通ること。

- 型検査
- テスト
- lint
- アーキテクチャ検査
- ビルド
- E2E

## 実例

- opinion-map #211: サーバーと画面で二重に書かれていたAPIの型を、契約ファイルにまとめた
