# 外部CDNの重要レンダリングパスCSS/フォントを避けるパターン

フロントエンドの`<head>`で、スタイルシートやWebフォントを外部CDN（Google Fonts・cdn.jsdelivr.net等）から読み込むWebアプリは多い。読み込みには`<link rel="stylesheet">`を使う。こうしたWebアプリには共通の課題がある。karuta（[bamiyanapp/karuta](https://github.com/bamiyanapp/karuta)）#1761の調査が実例である。Bootstrap・特定のCSSフレームワークに限らない一般的な性能パターンであり、`shared/ui/bootstrap-theme.css`を使わないプロダクトにも適用できる。

## 問題: 外部CDNの`<link rel="stylesheet">`がレンダリングをブロックする

ブラウザは`<head>`内の`<link rel="stylesheet">`を、ページのレンダリングを開始する前に取得し終える必要があると扱う（レンダリングブロッキング）。読み込み元が自ドメイン外の外部CDNの場合、取得には以下が追加でかかる。

- DNS解決（自ドメインとは別ホストのため、ブラウザが未解決なら必要）
- TLSハンドシェイク（HTTPS接続の確立）
- リクエスト・レスポンスの往復（RTT）

これらは`preconnect`で多少短縮できるが、根本的には無くならない。karuta#1761の実機調査（Lighthouse `render-blocking-resources`監査）を行った。その結果、Google Fonts CDN・Bootstrap CDNの2つのスタイルシートだけで推定1,880msのレンダリング遅延が発生していた。この遅延が原因で、First Contentful Paint・Largest Contentful Paintのスコアが大きく下がっていた。

## 解決: npmパッケージとしてバンドルする

同じCSS・フォントの内容であっても、ビルド時に自分のバンドルへ含めてしまえば、外部ホストへの往復自体が発生しない。

- CSSフレームワーク（Bootstrap等）: `npm install`する。エントリポイントで`import 'bootstrap/dist/css/bootstrap.min.css'`のようにimportする。CDN（`<link href="https://cdn.jsdelivr.net/...">`）は削除する
- Webフォント（Google Fonts等）: [`@fontsource`](https://fontsource.org/)系パッケージ（例: `@fontsource/m-plus-rounded-1c`）を使う。必要なウェイトのみ（例: `400.css`・`700.css`）をimportする。CDN（`<link href="https://fonts.googleapis.com/...">`）は削除する

`@fontsource`パッケージは全Unicodeサブセット（cyrillic・greek・hebrew等）のフォントファイルをビルド成果物に含める。しかしCSSの`unicode-range`により、ブラウザは実際に使用する文字範囲のサブセットのみを遅延取得する。ビルド成果物のファイル数が増えること自体は、実際のダウンロード量の増加を意味しない。

karuta#1761では、この切り替えにより`render-blocking-resources`の推定遅延が1,880ms→1,050ms（残りは自前のCSSバンドル分のみ）に改善した。

## 既知の限界: ローカル検証環境とCI実行環境でスコアの改善幅が一致しないことがある

karuta#1762で実機検証した。その結果、ローカル（サンドボックス環境）でのLighthouse実行ではPerformanceスコアが0.70→0.80に改善した。一方、実際のGitHub Actions CI環境での実行では顕著な改善が見られなかった。CPUスロットリング・ネットワーク条件が変わるためと考えられる。Lighthouseのシミュレート設定である。ローカルとCI実行環境のマシンスペックによって変わる。render-blocking-resources自体の改善は環境に依存しない事実である。しかし**Performanceスコアという合成指標の絶対値は、測定環境に強く依存する**ことに注意する。閾値による自動マージ判定を導入する際は、必ずCI実行環境での実測値を基準に閾値を決めること。対象は`enable_lighthouse_ci_gating`である。詳細は[`cicd-pipeline-specification.md`](../ci-cd/cicd-security/cicd-pipeline-specification/README.md)を参照する。

## 検知（`enable_cdn_fonts_check`）

Google FontsのCDNの読み込みが残っていないかは、`reusable-ci.yml`の`enable_cdn_fonts_check`で検知できる。`fonts.googleapis.com`・`fonts.gstatic.com`を参照する行を、警告として出す。導入時は`cdn_fonts_mode: warn`で始める。移行が済んだら、`fail`へ切り替える。同梱であれば、CI・E2E・本番で同じフォントが使われ、スクリーンショットの見た目も、デプロイ後と一致する。

## セキュリティ面の理由と方針（[#1372](https://github.com/bamiyanapp/dev-standards/issues/1372)）

HTMLにCDNのURLを直接書くと、脆弱性の管理の外に置かれる。
CDN経由のライブラリは、npmで同梱する。禁止が方針である。

- Renovateは、`package.json`を起点にする。HTMLのCDNのURLは、更新PRの対象にならない
- 依存更新のRisk判定と、定期フルスキャンも、同じである。公開された脆弱性を、検知できない
- `integrity`属性（SRI）が無いと、CDN側で内容が差し替えられても、ブラウザが検知できない
- `standards-check`が、HTMLの`<script src>`・`<link href>`が、主なCDNを指していないかを警告する
- 警告のみで、CIは失敗しない。既存の参照側が、段階的に移行できる
- どうしてもCDNが要る場合は、その行か直前の行に、`dev-standards-allow-cdn`と、理由を書く
- Google FontsのCDNは、上の`enable_cdn_fonts_check`が見る
