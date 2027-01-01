# 大量一覧の性能計測と描画上限

件数が増える一覧画面を、測ってから直すための型である。
測らずに最適化しない。
想定の件数を作って測り、目安を超えた所だけ、軽い対策を入れる。
opinion-mapで、意見100・500・1500件を測る形に決めた例を一般化した。

## 進め方

1. 測る件数と目安をイシューに書く（測る前に決める）
2. 大量データの状態を作る入口を足す
3. スマホ設定で測り、結果をイシューへ書く
4. 目安を超えた項目にだけ対策を入れ、同じ条件で測り直す

全項目が目安の内なら、何も直さず、結果を残して終える。

## 大量データを作るテスト用の入口

デモ版などに、URLの指定で架空データを作る入口を足す。
例は`?seed=1500`である。
本番ビルドには入れない。
実行時の判定だけで隠すと、コードが本番の配布物に残る。
ビルド時に定数になる条件で分け、動的importで読み込む。

```js
// main.jsx。描画の前に呼ぶ
async function prepareData() {
  // Viteがビルド時に定数へ置き換えるため、本番ビルドではこの分岐ごと消える
  if (import.meta.env.MODE === "demo") {
    const count = Number(new URLSearchParams(window.location.search).get("seed"));
    if ([100, 500, 1500].includes(count)) {
      const { seedLargeData } = await import("./demo/seedLargeData.js");
      seedLargeData(count);
    }
  }
}
```

デモ版は`vite build --mode demo`で作る。
`.env.production`は読まれないため、必要な環境変数は`.env.demo`に書く。

入口を作るときは、次を守る。

- データは架空にする。実在の個人情報と、本番データの写しを使わない
- 本番のAPIやデータベースへ書き込まない
- 乱数を使うなら種を固定し、毎回同じデータにする
- 本文の長さとまとまりごとの偏りを、実際に近づける。上限の長さの項目も混ぜる
- 件数は、今の想定・その数倍・上限の3段階を目安にする

本番ビルドに入っていないことは、CIで確かめる。
生成データのidに固有の接頭辞（例は`zz-large-seed-`）を付け、配布物を検索する。

```sh
npm run build
test -d dist || exit 1
if grep -rq "zz-large-seed" dist; then
  echo "テスト用の入口が本番ビルドに入っている"
  exit 1
fi
```

## 測り方

### 表示時間とスクロール

PlaywrightのChromiumをスマホ設定にし、CPUを4分の1の速さに絞る。
対象はデモ版のビルドで、`vite preview`で配信する。開発サーバーでは測らない。
`?seed=`の入口は画面側にデータを作るため、この値に通信の時間は入らない。
`--repeat-each=5`で各件数を5回測り、中央値を使う。
一覧が内側の要素でスクロールする画面では、`window`でなくその要素を動かす。

```js
import { test, devices } from "@playwright/test";

test.use({ ...devices["Pixel 7"] });

for (const count of [100, 500, 1500]) {
  test(`一覧の性能 ${count}件`, async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    await page.goto(`/?seed=${count}`);
    await page.getByTestId("list-item").first().waitFor();
    const shownMs = await page.evaluate(() => performance.now());

    const scroll = await page.evaluate(async () => {
      let last = await new Promise(requestAnimationFrame);
      let slow = 0;
      let worst = 0;
      for (let i = 0; i < 120; i += 1) {
        window.scrollBy(0, 100);
        const now = await new Promise(requestAnimationFrame);
        worst = Math.max(worst, now - last);
        if (now - last > 50) slow += 1;
        last = now;
      }
      return { slow, worst };
    });
    console.log(JSON.stringify({ count, shownMs, ...scroll }));
  });
}
```

描画上限を入れた後は、「もっと見る」を押してから項目が増えるまでの時間も測る。

CIの値は、実機の値ではない。
件数どうし、対策の前後を比べる値として使う。
体感は、公開したデモ版をiPhoneで開いて確かめる。
`?seed=1500`を付けて開き、表示の待ちと引っかかりの有無を書く。

### 応答サイズ

非圧縮と圧縮後の両方を記録する。
配信先があるAPIは、CIから次で確かめる。
`Content-Encoding`が無ければ、圧縮されていない。

```sh
curl -sS -D - -o /dev/null -H "Accept-Encoding: br, gzip" \
  -w "受信バイト数: %{size_download}\n" "$API_URL"
```

非圧縮の大きさは、`Accept-Encoding`の指定を外して同じコマンドで測る。
APIが無い場合は、生成データのJSONを`node:zlib`で圧縮して大きさを見る。

## 結果の書き方

条件と数値を、イシューのコメントに残す。
条件が違う値は比べられないため、毎回書く。

### 記録例

以下の数値は、書き方を示すための架空の値である。

> **計測結果（2027-01-10、コミット`abc1234`）**
>
> 条件: CIのChromium、Pixel 7設定、CPU 4倍の遅延、5回の中央値
>
> | 件数 | 表示まで | 50ms超のフレーム（120中） | 最長フレーム | 応答（非圧縮→圧縮後） |
> |---|---|---|---|---|
> | 100 | 0.8秒 | 0 | 24ms | 42KB→9KB |
> | 500 | 1.6秒 | 3 | 70ms | 210KB→41KB |
> | 1500 | 4.3秒 | 19 | 180ms | 630KB→118KB |
>
> 実機（iPhone、デモ版、1500件）: 表示まで数秒待つ。スクロールは時々引っかかる。
>
> 目安: 表示2.5秒以内、50ms超のフレームは6以下
>
> 判定: 1500件で、表示時間とフレームが目安を超えた。圧縮は有効だった。
>
> 次の対応: まとまりごとに最初の20件だけ描き、同じ条件で測り直す。

目安の初期値は次とし、プロダクトに合わせて変える。

| 項目 | 目安 |
|---|---|
| 表示まで | 2.5秒以内 |
| 50ms超のフレーム | 120中6以下（5%） |
| 「もっと見る」を押してから増えるまで | 0.2秒以内 |

## 対策の候補

次の順に試し、目安に収まった所で止める。

### 1. 圧縮を確認する

画面の作りを変えずに、転送量を減らせる。

- CloudFront: 自動圧縮（Compress objects automatically）と、キャッシュポリシーのgzip・Brotliを有効にする
- API GatewayのREST API: `minimumCompressionSize`を設定する
- API GatewayのHTTP API: 圧縮の設定が無い。CloudFrontを前に置くか、関数側で圧縮する

圧縮は転送を速くするが、描画の時間は減らさない。

### 2. まとまりごとに最初のN件だけ描く

分類などのまとまりごとに、最初のN件を描き、「もっと見る」で足す。

```jsx
const STEP = 20;

function Group({ items }) {
  const [limit, setLimit] = useState(STEP);
  const rest = items.length - limit;
  return (
    <section>
      <ul>
        {items.slice(0, limit).map((item) => (
          <li key={item.id} data-testid="list-item">{item.text}</li>
        ))}
      </ul>
      {rest > 0 && (
        <button type="button" onClick={() => setLimit(limit + STEP)}>
          もっと見る（残り{rest}件）
        </button>
      )}
    </section>
  );
}
```

見え方が変わるため、入れる前に依頼者へ確認する。
次も確かめる。

- 件数の表示と集計は、描いた分でなく全件から出す
- 検索と絞り込みは、全件を対象にする
- 描いていない項目は、ブラウザのページ内検索に掛からない
- 直接のリンクや投稿の直後に見せる項目は、上限の外でも表示する
- まとまりの数が多いと総数は減らないため、まとまり側の上限も検討する

## ページ分けは設計判断へ戻す

サーバーから分けて取得する形（ページ分け）は、軽い対策ではない。
次のいずれかに当たる場合は、実装に入らない。

- 圧縮と描画上限を入れても、目安を超える
- 想定の件数が、測った上限を超える見込みである
- 応答がサーバー側の上限の半分を超える（Lambdaの同期応答は6MBまで）
- APIの形・データベースの問い合わせ・並び順・検索・集計の変更が要る

当たる場合は、計測結果と理由をイシューに書き、設計判断を待つ。
選択肢は、利用者への影響の言葉で書く。
例は「古い意見は、次のページを開くと見られる」である。
仮想スクロールなど、描画方式を作り替える対策も同じ扱いにする。

データベース側の全件取得の注意は、次を参照する。
[`serverless-api-hardening-checklist/`](../backend/api-data/serverless-api-hardening-checklist/README.md)である。
