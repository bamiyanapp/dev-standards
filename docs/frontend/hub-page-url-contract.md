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

## 共有用の画像（OGP）

ハブのURLをFacebookやXに貼ると、共有用の画像が出る（issue #2588）。
画像は、アプリ一覧の画面を2枚、横に並べた1200×630（1.91:1）である。
`og:image`は、`https://`で始まる絶対URLで、`og:image:width`・`og:image:height`も書く。
Facebookは、URLの`#`以降を無視する。
絞り込みのリンク（`#c=play`など）を貼っても、同じ画像・同じ題名になる。

画像は、コミットするファイル`site/og-image.png`である。
一覧が変わったら、`site/`で`node scripts/generate-og-image.js`を実行して、作り直す。
実行には、PlaywrightとChromiumが要る。
作ったら、`site/og-image.png`をコミットする。
`og:image`のURLには、画像の中身のハッシュが、`?v=`で付く。作り直すと、URLが変わり、Facebookが新しい画像を取り直す（[#2785](https://github.com/bamiyanapp/dev-standards/issues/2785)）。
公開のworkflowでは、画像を作らない。
プロダクト向けの標準は、[`ogp-sharing-pattern.md`](ogp-sharing-pattern.md)にある。

公開したあとは、Facebookの「シェアデバッガー」で、「もう一度スクレイピング」をする。
Facebookは、前の結果を覚えているため、直しても、すぐには変わらない。
画像は、URLごとに覚えられる。差し替えた画像を反映するには、URLを変える必要がある。
シェアデバッガーは、スマホのブラウザから使える。

## 共有（URLのコピーとQRコード）

一覧の各カードに「共有」ボタン、一覧の上に「このページを共有」ボタンがある（[#2594](https://github.com/bamiyanapp/dev-standards/issues/2594)）。
押すと、小さな画面（ダイアログ）が開き、QRコードと、共有するURLが出る。

- カードの「共有」が渡すURLは、アプリの公開URL（`site/apps.json`の`url`）である。短いショートカット（`go/<id>/`）は使わない
- 「このページを共有」が渡すURLは、いま開いているURLである。絞り込み中は、`#c=play`などの絞り込みのURLになる
- ログインが必要なアプリも、同じ形である。共有するのはURLだけで、中身は見えない
- JavaScriptが使えないときは、ボタンは出ない。一覧は、これまでどおり見える
- QRコードは、ブラウザの中で描く。部品（`qrcode-generator`）は、同じサイトの`qrcode.js`として置く。外部の配信（CDN）は使わない
- 「URLをコピー」は、コピーのAPI（`navigator.clipboard`）が使えるときだけ、それを使う
- iOS Safariなどで使えないときは、URLを選択した状態で出す。長押しで、コピーしてもらう。例外は投げない
- ダイアログは、閉じるボタン・背景のタップ・Escapeキーで閉じる

テストは、`scripts/site-share.test.js`である。QRコードは、描いた図を画像にして、読み取りの部品（jsQR）で読み戻す。共有したURLになることを確かめる。

