# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（5 / 13）

### `shared/ui/common-theme.css`

フレームワーク非依存の共通テーマ（issue #236）。共通フォント（[`frontend-ui-conventions.md`](../frontend-ui-conventions/README.md)）・フェードイン/アウトの共通ユーティリティ（`.fade-in`/`.fade-out`）を提供する。ボタン押下時の軽い触覚的フィードバックも提供する。Bootstrap・Tailwind等どのCSSフレームワークを使うプロダクトでも利用できる。Bootstrap固有のダークモード対応は含まない。それが必要な場合は下記`bootstrap-theme.css`を使う。

利用側のグローバルCSSへ`@import`する。

```css
@import "./common-theme.css";
```

「M PLUS Rounded 1c」フォント自体の読み込みは利用側の既存の資産管理方針に従う。本ファイルは`font-family`の指定のみ行う。Google Fonts CDNからの読み込みは避ける。追加のDNS解決・TLSハンドシェイクがレンダリングをブロックし、Lighthouse Performanceスコアを悪化させるためである。代わりに`@fontsource/m-plus-rounded-1c`パッケージ（400・700ウェイト）によるnpmバンドルを推奨する（karuta#1761で実機確認）。

`.fade-in`/`.fade-out`は**トグル駆動**のユーティリティである。要素をopacity: 0の状態でマウントしておき、その後任意のタイミングでクラスを付与・削除してtransitionさせる仕組みである。トースト通知等、表示⇄非表示を繰り返す用途に向いている。「要素がDOMに挿入された瞬間に1回だけ自動再生したい」（起動時のオープニング演出等）というユースケースを考える。呼び出し側の状態管理（マウント直後はopacity: 0でレンダリングし、次のレンダリングでクラスを付与する等）が別途必要になり、素直には使えない。そのような用途には`@keyframes` + `animation`ベースの独自実装が適する（`uchi-stock/kingyo`の`.app-opening-fade-in`が実例）。両者は解決する問題自体が異なるため、意図的に別実装のままとした。詳細は[uchi-stock/kingyo#140](https://github.com/uchi-stock/kingyo/issues/140)参照。


### `shared/ui/bootstrap-theme.css`

Bootstrap 5.3ベースのアプリ向け共通テーマ（issue #232）。ダークモード（`data-bs-theme="dark"`）対応・Bootstrapボタンコンポーネントのダークモード配色等、Bootstrap固有の部分を提供する。フレームワーク非依存の部分（共通フォント・フェードイン/アウト・ボタン押下時の触覚的フィードバック）は上記`common-theme.css`を`@import`している。このため**本ファイルを利用する場合は`common-theme.css`も同じディレクトリへ併せてsymlinkすること**（`@import`の相対パス解決に必要）。かるた札の意匠等プロダクト固有のスタイルは含まない。

利用側でBootstrap 5.3本体を読み込み、以下のようにグローバルCSSへ`@import`する。読み込み元は`bootstrap`パッケージによるnpmバンドルを推奨する。外部CDNは追加のDNS解決・TLSハンドシェイクがレンダリングをブロックし、Lighthouse Performanceスコアを悪化させるため避ける（karuta#1761で実機確認）。

```css
@import "./bootstrap-theme.css";
```

ダークモードの切り替え（`<html data-bs-theme="dark">`等の付与・トグルUI）自体は利用側アプリの責務であり、本ファイルはCSS側の追従のみを担う。


### `shared/ui/theme-init.js`

描画前に、保存済みのテーマを`<html>`の`data-bs-theme`へ反映する初期化スクリプトである（issue #1843）。保存値は`localStorage`の`theme`で、`light`・`dark`・`system`のいずれかである。CSP（`script-src 'self'`）でインラインスクリプトを禁止するプロダクト向けに、外部ファイルとして提供する。設定画面を持たないプロダクトは、保存値が無いため「システム」として動き、OSの配色変更にも追従する。

`sync-manifest.local.json`で公開ディレクトリ（`frontend/public/`等）へsymlinkし、`index.html`の`<head>`で通常スクリプトとして同期実行する。モジュール（`type="module"`）にすると実行が描画後へ遅れ、ちらつき防止にならない。

```html
<script src="/theme-init.js"></script>
```

配置先のパスは、配信構成（サブパス配信等）に合わせて利用側で決める。テーマの保存・切り替えUI自体は利用側アプリの責務である。


### `shared/ui/NavigationOverlay.jsx`

SPAクライアントサイドルーティングを導入しない全ページ遷移の設計で、リンククリックから実際の画面遷移までの間、読み込み中であることが分かるオーバーレイを表示する。プロダクト固有の値は無い。ただし利用側のCSSに、JSがclickイベントでvisibleクラスを付け外しする状態遷移を表現する以下のルールが必要（Bootstrapのユーティリティだけでは表現できないため）。

```css
.nav-overlay {
  display: none;
}

.nav-overlay.visible {
  display: flex;
}
```
