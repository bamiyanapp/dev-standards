# 静的コンテンツをDynamoDB等へ冪等に同期する: 決定的IDとランダムIDの使い分け

Markdown等の静的コンテンツをデプロイのたびにDynamoDB等のデータストアへ同期する場合、実行するたびに重複行を作らず安全に「上書き」できるようにするための設計。examinationの`scripts/seed-interview-questions.js`（[examination#77](https://github.com/bamiyanapp/examination/issues/77)）で確立した。

## 問題: シードスクリプトを何度実行しても安全にしたい

デプロイのたびにMarkdown等のソースファイルから同じ内容をデータストアへ投入する処理を書く場合を考える。素朴に「ランダムID・現在時刻ベースのID」で行を追加してしまうと、実行するたびに重複行が増え続ける。事前にテーブルを全削除してから再投入する方式は、ユーザーが後からUI経由で追加した行（シード対象外のコンテンツ）まで消してしまう。

## 解決: コンテンツ自体から決定的なIDを導出する

行の内容（一意性を担保するのに十分なフィールドの組み合わせ）からハッシュ値を計算し、それをそのままIDとして使う。

```js
const crypto = require("crypto");

// familySlug・category・questionから決定的なquestionIdを生成する。
// これにより本スクリプトは何度実行しても同じ行を上書きするだけになり
// （新規重複を作らない）、Markdownを唯一の入力源とした再実行可能な
// 移行・同期処理にできる
function buildQuestionId(familySlug, category, question) {
  return crypto.createHash("sha256").update(`${familySlug}::${category}::${question}`).digest("hex").slice(0, 32);
}
```

同じ入力（`familySlug`・`category`・`question`の組み合わせ）からは常に同じIDが生成されるため、`PutItem`を何度実行しても同じ行を上書きするだけで、新規重複は発生しない。ソース側の内容が変わればID自体も変わる（＝別レコード扱いになる）。そのため、「更新」ではなく「置き換え」の意味論になる点に注意する（更新前のIDに紐づく他データ（コメント・参照等）がある設計では別途考慮が必要）。

## ランダムID・決定的IDの使い分け

同じテーブルに、シードスクリプト由来の行とユーザー操作由来の行が混在する場合、IDの体系を意図的に分ける。

| 由来 | ID生成方式 | 理由 |
|---|---|---|
| 静的コンテンツの同期（シードスクリプト） | 決定的（コンテンツのハッシュ） | 再実行しても重複を作らない |
| ユーザー操作による追加（フォーム送信・bot経由等） | ランダム（例: `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`） | 同じ内容でも複数回登録できる必要があり、決定的にする意味が無い |

決定的IDのパターン（例: SHA-256ハッシュなら16進数文字列の固定長）が分かっていれば、「この行はシード由来か、ユーザー操作由来か」をID自体の形式から機械的に判定できる。

<details>
<summary>ID生成方式の選択フロー（mermaid図）</summary>

```mermaid
flowchart TD
    Start[行を追加する] --> Origin{追加元}
    Origin -->|シードスクリプト<br/>静的コンテンツの同期| Hash[内容からSHA-256<br/>ハッシュを計算]
    Hash --> DetId[決定的ID<br/>16進数32文字]
    DetId --> Put[PutItemで上書き<br/>再実行しても重複しない]

    Origin -->|ユーザー操作<br/>フォーム送信・bot経由等| Random[時刻+ランダム値<br/>から生成]
    Random --> RandId[ランダムID]
    RandId --> Add[新規追加<br/>同じ内容でも複数回登録可]

    Put --> Check{既存行の由来判定}
    Add --> Check
    Check -->|ID形式が32桁16進数| IsSeed[シード由来と判定]
    Check -->|それ以外| IsUser[ユーザー操作由来と判定]
```

</details>

![ID生成方式の選択フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/deterministic-seed-id-pattern.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

```js
const DETERMINISTIC_ID_PATTERN = /^[0-9a-f]{32}$/;

// 旧シードスクリプト（決定的ID導入前、時刻+ランダム値のIDだった）が投入した
// 行を削除する。createdBy="seed"かつ決定的ID形式でない行のみを対象とする
// ため、ユーザー操作由来の行（createdByが実際のユーザーID）を誤って消さない
async function removeLegacySeedRows(ddb, tableName, familySlug) {
  const result = await ddb.send(new QueryCommand({ /* ... */ }));
  const legacyItems = (result.Items || []).filter(
    (item) => item.createdBy?.S === "seed" && !DETERMINISTIC_ID_PATTERN.test(item.questionId?.S || "")
  );
  for (const item of legacyItems) {
    await ddb.send(new DeleteItemCommand({ TableName: tableName, Key: { /* ... */ } }));
  }
}
```

このように、ID体系の移行（ランダムID→決定的ID等）を行った場合を考える。`createdBy`（由来の記録）と組み合わせることで、ユーザー操作由来の行を巻き込まずに旧形式の行だけを安全にクリーンアップできる。

## 設計上の要点

- ハッシュの入力に使うフィールドは「同じ内容とみなしてよい単位」を正しく表現するものを選ぶ。examinationでは`familySlug`（家族単位で分離）・`category`（面接種別）・`question`（質問文そのもの）の組み合わせとし、同じ質問文でも家族・種別が違えば別レコードとして扱う
- `createdBy`等の「由来」を示す属性を必ず持たせる。ID体系だけでなく由来も記録しておくと、後からのデータ移行・クリーンアップ・トラブルシュートで役立つ
- ハッシュの衝突は理論上あり得るが、SHA-256の128bit切り詰め程度でも実用上のリスクは無視できる規模（家族・チーム単位の小規模データ）であれば許容してよい

## seed同期モードの分類と安全策

決定的IDは「再実行で重複を作らない」ための部品であり、既存データをどこまで上書き・削除してよいかは別の判断である。seedは次のモードに分類でき、モードごとに安全策が違う（dev-standards#1832候補23）。新しいseedを書くときは、まずどのモードかを決めてコメント・docsに明記する。

| モード | 意味 | 向く対象 | 安全策 | 実例 |
|---|---|---|---|---|
| 上書き同期（full sync） | ソース（CSV等）を正とし、全件を同期する。ソースから消えた行はDBからも消す | 静的マスタ・コンテンツで、運用者が画面から編集しないもの | 統計・ユーザー由来フィールドは引き継ぐ（上書きしない）。キーになる名前の変更は旧名→新名の対応表（karutaの`CATEGORY_RENAMES`）を同じPRで追記する。削除が起きるため、誤削除時の復旧手段（PITR・バックアップ）を先に用意する | karuta `backend/seed.js` |
| 空のときだけ（if-empty） | 対象が空の場合だけ投入し、既にあれば何もしない | 初期コンテンツ。投入後は運営画面から編集されるもの | 判定は「1件でもあれば全体をスキップ」等、部分上書きにならない単位で行う。編集済みコンテンツをデプロイで巻き戻さないことが目的である | machiasobi `backend/scripts/seed.js`（`--if-empty`） |
| insert-only | 既存アイテムは上書きせず、無いものだけ追加する | ユーザーが育てる値（レーティング等）と初期値が同居するもの | `ConditionExpression: attribute_not_exists(<キー>)`で原子的に判定する（読んでから書くと競合する）。条件不一致は正常系として数え、それ以外の失敗は握りつぶさずCDを失敗させる | Electric-Chair-Arena `backend/seed.js` |
| forceゲート付き破壊的seed | 全削除・再投入（`--clear`等）を、明示的な手動入力のときだけ実行する | テストデータ・作り直し前提のデータ | 通常のCDでは絶対に実行しない。手動workflow入力（uchi-stockの`force_seed`）のような明示ゲートを付け、既定は無効にする。本番データが混ざるテーブルでは使わない | uchi-stock（`force_seed`時のみ`seed.js --clear`） |

実行のきっかけ（毎回のCD・手動workflow・デプロイ時）もモードと合わせて決める。手動workflowでマスタデータを投入する形（Camp-Stockの`seed-items.yml`）は、投入タイミングを人間が握る代わりに、投入忘れが起きる。上書き同期・insert-onlyのように冪等なモードはCDへ組み込めるが、破壊的seedは組み込まない。

共通の注意は次のとおりである。

- どのモードでも、再実行して結果が変わらないこと（冪等性）を確認する。決定的ID・条件付き書き込みはそのための部品である
- seed由来の行には`createdBy`等の由来を記録し、ユーザー由来の行と機械的に区別できるようにする
- 投入件数・スキップ件数をログへ出し、想定と合うか確認できるようにする

## 実例

examination `infra/bot-stack/scripts/seed-interview-questions.js`が実例である。`buildQuestionId`・`removeLegacySeedRows`が該当する。詳細は[examination#77](https://github.com/bamiyanapp/examination/issues/77)を参照。
