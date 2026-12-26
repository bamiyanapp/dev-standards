# CloudFront配信のセキュリティヘッダー標準（3 / 3）

## 参照側の現状

各参照側の`serverless.yml`等で、`ResponseHeadersPolicyId`の関連付けの有無を確認した結果である（issue #1407）。標準構成で配信する参照側は、同じ状態の可能性が高い。

| リポジトリ | 状況 | 追跡 |
|---|---|---|
| bamiyanapp/karuta | 未適用（`infra/serverless.yml`のディストリビューションに関連付け無し） | karuta#2189 |
| bamiyanapp/examination | 未適用（`infra/site-stack/serverless.yml`の全ビヘイビアに関連付け無し） | examination#719 |
| 上記以外の[`consumer-repositories.md`](../../../ci-cd/test-quality/consumer-repositories/README.md)記載のリポジトリ | 未確認（このセッションからアクセスできない） | 無し |

未確認のリポジトリは、アクセスできるセッションが`enable_security_headers_check`を`warn`で有効にして確認する。GitHub Pages配信（CloudFrontを使わない構成）は、本書の対象外である。

## Viteがフォントを`data:`で埋め込む場合

Viteは、既定で4KB未満のアセットを`data:`で埋め込む（`build.assetsInlineLimit`）。
`@fontsource`のように文字の範囲ごとに分かれたフォントでは、小さいファイルがCSSに埋め込まれる。
このとき、`font-src 'self'`に違反する。
該当の文字が画面に出ないと、そのフォントは読み込まれない。
そのため、E2Eの違反検知では見つからないことがある。

CSPに`data:`を足す必要は無い。
`data:`を許すと、埋め込み経由の読み込み全般を許すことになるためである。
代わりに、フォントだけを埋め込まない設定にする。

```ts
build: {
  assetsInlineLimit: (filePath) => (/\.woff2?$/.test(filePath) ? false : undefined),
},
```

フォント以外の小さいアセットは、従来どおり埋め込まれる。
設定のあとは、生成物のCSSに`data:font`が残っていないことを確かめる。

## 設定漏れのCI検知（`enable_security_headers_check`）

`ResponseHeadersPolicyId`の関連付けが無いCloudFrontディストリビューションを、CIで警告する（issue #1407 段階3）。同じ方式の静的検査として、`enable_dynamodb_protection_check`がある（[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)参照）。

- `DefaultCacheBehavior`と、`CacheBehaviors`の各要素が対象である。一部のパスだけ関連付けが無い場合は、そのパスを示す
- 入力は、`enable_security_headers_check`・`security_headers_files`・`security_headers_mode`である。`self_ref`も必要である
- 導入時は、既存の参照側が違反になりうる。`security_headers_mode`の既定は`warn`である。是正後に`fail`へ切り替える
- 除外するときは、リソースの`Metadata.DevStandardsSecurityHeadersExempt`へ理由を書く。理由の無い除外は、違反になる
- `!Ref`などのタグと、Serverless Frameworkの変数は、解決しない。構造だけを読む
