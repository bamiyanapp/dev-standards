# 共通フォントのセルフホスト

共通フォント（M PLUS Rounded 1c）を、npmの`@fontsource`で同梱する手順である。
Google FontsのCDNから読み込む作りを、新しい製品で作らないための標準である。
フォントの選定は、[フロントエンド共通UI規約](frontend-ui-conventions/frontend-ui-conventions-01.md)にある。

## 組み込み方

- `@fontsource/m-plus-rounded-1c`を、依存へ加える
- アプリのエントリで、標準の太さ（400・700）をimportする。例は`import '@fontsource/m-plus-rounded-1c/400.css'`と、`700.css`である
- CSSの`font-family`へ、`"M PLUS Rounded 1c"`を設定する
- HTMLの`<link>`（`preconnect`を含む）と、CSSの`@import`で書いたGoogle Fontsの読み込みを、削除する
- CSPに`fonts.googleapis.com`・`fonts.gstatic.com`の許可があれば、削除する。同梱したフォントは、自分のオリジンから配信される
- 小さいフォントファイルが、`data:`で埋め込まれることがある。`font-src`の書き方は、[セキュリティヘッダーのパターン](../backend/api-data/security-headers-pattern/README.md)を参照する
- 読み込みを減らす考え方は、[描画をブロックするリソースのパターン](render-blocking-resources-pattern.md)を参照する

## CDN読み込みの検査

`enable_cdn_fonts_check`が、HTML・CSS・JS/TSに、Google FontsのCDNの読み込みが残っていないかを検査する。
新しい製品は、最初から`enable_cdn_fonts_check: true`にして始める。
既存の製品は、次の順で有効にする。

1. `enable_cdn_fonts_check: true`で始める。`cdn_fonts_mode`の既定は`warn`で、CDNの読み込みがあっても失敗にしない
2. 検知が0件になるまで、CDNの読み込みを、同梱へ置き換える
3. 0件になったら、`cdn_fonts_mode: fail`へ切り替える

`cdn_fonts_paths`で、検査対象のパスを絞れる。
除外する行には、`dev-standards-allow-cdn-fonts`（理由を添える）と書く。
テスト（`*.test.*`・`*.spec.*`）とe2eディレクトリは、検査しない。

入力の一覧は、[再利用workflowの入力リファレンス](../ai-ops/automerge/reusable-workflows-reference/README.md)にある。
最初から有効にする方針は、[セキュリティ検査の既定の有効化](../ci-cd/cicd-security/security-checks-default-on/README.md)にある。
