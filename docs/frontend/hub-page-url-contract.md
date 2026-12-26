# ハブページのURLとアプリ一覧の公開の約束

各アプリからハブページ（アプリ一覧）へ飛ぶ動線は、壊れにくくする。
アプリに埋めたURLは、あとから変えられないためである。

## 用途のid

用途のidは、次の4件である。変更と削除は、約束の破棄として扱う。

| id | 用途 |
|---|---|
| `play` | 遊び・ゲーム |
| `life` | 暮らしの実用 |
| `study` | 学習 |
| `tech` | 技術・AI |

## URLの形

- 用途で絞り込む旧形は、`https://bamiyanapp.github.io/dev-standards/#play`である。
  旧形は、恒久的に読み続ける。
  アプリは、まずこの形を使う。
- 用途と技術で絞り込む新形は、`#c=play&t=react`である。
  技術だけのときは、`#c=all&t=react`である。
- 用途のidの綴りがずれると、絞り込めず「すべて」に戻る。
  手で書かず、`OtherApps`部品の`category`か、一覧データの`category`から引く。

## アプリ一覧のJSON

ハブは、整形済みの一覧を`https://bamiyanapp.github.io/dev-standards/apps.json`で配信する。
アプリは、ビルド時または実行時に取得できる。
載せる項目は、`id`・`name`・`category`・`description`・`url`・`loginRequired`・`tech`である。
用途の一覧と、技術の語彙も載せる。
コミット数と、非公開リポジトリから拾った情報は、載せない。
並びは、ハブの表示と同じである。

CSPを付けているアプリは、実行時に取得するとき、`connect-src`へハブの出どころを足す。
部品の使い方は、[`shared-ui-components/`](shared-ui-components/README.md)を見る。
