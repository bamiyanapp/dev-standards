# 共有用の画像・情報（OGP）の書き方

URLをFacebookやXに貼ったとき、題名・説明・画像を、意図した形で出すための決まり。
ハブページの実装（issue #2588）を元にした、プロダクト向けの標準である。

## 背景（気づいた経緯）

toio-Racing-LabのURLをFacebookに貼ったとき、サムネイル画像が出なかった（利用者の報告・2026-12-30）。
toioの公開ページのHTMLに、`og:image`を含む共有用の情報が、1つも無かった。
共有用の画像も無く、あるのは、アイコン（最大512×512の正方形）だけだった。
同じ漏れは、ほかの製品にも、ありうる。そのため、標準として書く。

## 問題: 書かないと、最初の画像が切り取られて出る

OGPを書かないと、Facebookは、ページ内の最初の画像（アプリのアイコンなど）を選ぶ。
Facebookのカードは横長（1.91:1）である。
正方形に近い画像は、枠に合わせて切り取られる。
題名と説明も、意図しないものになる。

## 解決: `<head>`に、タグを直接書く

Facebookのクローラーは、ページのJavaScriptを動かさない前提で書く（公式の記載は、未確認）。
この前提では、Reactなどで後から差し込んだタグは、読まれない。
ビルド前のHTML（Viteなら`index.html`）に、書く。

次の一式を、コピーして使う。`{...}`は、プロダクトに合わせて置き換える。

```html
<meta name="description" content="{説明}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{サイト名}">
<meta property="og:title" content="{題名}">
<meta property="og:description" content="{説明}">
<meta property="og:url" content="{公開URL（https://で始まり、末尾は/）}">
<meta property="og:image" content="{公開URL}og-image.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{画像の説明}">
<meta name="twitter:card" content="summary_large_image">
```

次を守る。

- `og:url`と`og:image`は、`https://`で始まる絶対URLにする。公式は、絶対URLを求めている
- `og:image:width`と`og:image:height`を書く。最初の共有から、画像が表示されやすくなる
- タグは、HTMLの先頭から1MB以内に書く。サーバーは、`gzip`か`deflate`で返す
- `twitter:card`は、`summary_large_image`にする（Xで横長の画像を出す）
- 画像のファイルは、公開物に入れる（Viteなら`public/`）。ビルドで、公開URLの直下に出るようにする。
- ページが複数あるときは、ページごとに、題名・説明・URLを変える。画像は、共通でよい

## 画像: 1200×630の横長にする

画像は、横長の1200×630ピクセル（1.91:1）を推奨する。
1.91:1から離れた画像は、切り取られるおそれがある。
形式はPNGかJPEGにする。大きさの決まりは、次の表のとおり。

| 項目 | 値 | 区分 |
|---|---|---|
| 最小の大きさ | 200×200 | 公式の要件 |
| 大きい画像で表示される最小 | 600×315（未満は、小さく表示される） | 公式の記載 |
| 高解像度向けの大きさ | 1200×630以上 | 公式の推奨 |
| 比率 | 1.91:1に近づける（フィードで切り取られない） | 公式の推奨 |
| ファイルの上限 | 8MB | 公式の要件 |
| ファイルの目安 | 1MB以下 | この標準の目安 |

中身は、アプリの画面を、スマホ幅で撮ったものにする。
1枚でも、2枚を横に並べても、よい。
ハブページは、一覧の上の部分と、別のカテゴリの部分を、2枚並べている。

## 画像の作り方（コミットするファイルにする）

画像は、ビルドのたびに作らない。
作ったPNGを、コミットする。
画面が大きく変わったときだけ、作り直す。
公開のworkflowに、ブラウザを動かす処理を、足さずに済む。

作り方は、Playwrightで、スマホ幅の画面を撮り、1200×630のキャンバスに並べる。
変えるのは、撮る画面（URL）・撮る位置・枚数だけである。
ハブの実装は、[`site/scripts/generate-og-image.js`](../../site/scripts/generate-og-image.js)にある。
次の流れで、そのまま使える。

1. 手元で、公開物をHTTPで配信する（`file://`は使わない。公開と動きが変わる）
2. 幅390pxのスマホで開き、フォントの読み込みを待つ
3. 撮りたい位置ごとに、`clip`を指定して撮る（高さは、枠の比率で決める）
4. 1200×630の背景の上に、`flex`で並べ、`screenshot`で1枚にする
5. 出力を、公開物に入るフォルダへ、`og-image.png`として保存し、コミットする

## テスト: 宣言と実ファイルの大きさを一致させる

宣言（1200×630）と実ファイルがずれると、Facebookが、切り取るおそれがある。
PNGの幅と高さを読んで、テストで守る。

```js
const data = fs.readFileSync("public/og-image.png");
assert.deepEqual([...data.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
assert.equal(data.readUInt32BE(16), 1200); // 幅
assert.equal(data.readUInt32BE(20), 630); // 高さ
```

あわせて、ビルド後のHTMLに、上のタグが全てあることも、テストで守る。
ハブの例は、[`scripts/site-og-image.test.js`](../../scripts/site-og-image.test.js)にある。

## 落とし穴

- Facebookは、URLの`#`以降を無視する（公式の記載は、未確認）。絞り込みのリンク（`#c=play`など）は、同じ表示になる。変えたい場合は、ページを分ける
- Facebookは、題名や説明の前の結果を覚えている。直したあとは、「公開後の確認」の手順で取得し直す
- 画像は、URLごとに覚えられる。差し替えるときは、URLを変える（例: `og-image.png?v=2`）。同じURLのままでは、変わらない。ハブは、画像の中身のハッシュを`?v=`に付け、作り直すと自動で変わる
- 古い画像のURLは、消さない。過去の投稿が、参照していることがある
- 非公開のURL（ログインが要るページ）は、Facebookが読めず、画像が出ない

## 公開後の確認（スマホで足りる）

1. 公開されたURLを、Facebookの「シェアデバッガー」に入れる
2. 「もう一度スクレイピング」を押す
3. 画像・題名・説明が、意図どおりで、画像が切り取られていないことを見る

シェアデバッガーは、スマホのブラウザから使える。
`https://developers.facebook.com/tools/debug/`

自動で確かめるときは、Facebookのクローラーの名乗り（`facebookexternalhit/1.1`）で取得し、`og:image`・幅・高さが返ることを見る。

## 根拠（公式の記載との照合）

2027-01-01に、次の公式ページと照合した。

- [Images in Link Shares](https://developers.facebook.com/documentation/sharing/webmasters/images): 大きさ・比率・上限・画像のキャッシュ
- [A Guide to Sharing for Webmasters](https://developers.facebook.com/documentation/sharing/webmasters): タグ・画像の形式
- [Link Sharing FAQ](https://developers.facebook.com/documentation/sharing/webmasters/faq): 絶対URL・小さい画像の表示
- [Meta Web Crawlers](https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers): クローラーの名乗り・1MB以内・圧縮

JavaScriptと`#`の扱いは、上のページで確かめられていない。
X（`twitter:card`）は、公式の記載と照合していない。

## 関連

- [`hub-page-url-contract.md`](hub-page-url-contract.md): ハブページの実装と、画像の作り直し方
- 採用したプロダクト: toio AI Racing Lab（uchi-stock/toio-Racing-Lab#671）
