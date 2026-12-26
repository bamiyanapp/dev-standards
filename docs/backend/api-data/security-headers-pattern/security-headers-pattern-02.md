# CloudFront配信のセキュリティヘッダー標準（2 / 3）

## デプロイ後に、本番のヘッダーを実測する

静的な検査（`enable_security_headers_check`）は、IaCの関連付けを見る。
動的エンドポイントの別ビヘイビアの付け漏れや、デプロイの失敗は、レスポンスを見ないと分からない。
composite action `verify-security-headers`を、デプロイ後のステップで呼ぶ。

```yaml
      - uses: bamiyanapp/dev-standards/.github/actions/verify-security-headers@v2.x.y
        with:
          self_ref: v2.x.y
          urls: |
            https://example.com/
            https://example.com/assets/app.js
            https://example.com/api/health
```

- 検査するヘッダーは、CSP・HSTS（max-ageが180日以上）・`nosniff`・Referrer-Policy・X-Frame-OptionsまたはCSPの`frame-ancestors`である
- 結果は、Job Summaryへ表で出る。スマホから確認できる
- 既定は`mode: warn`で、失敗にしない。デプロイ後の失敗は、ロールバックの判断を要するためである
- `reusable-cd.yml`は、リリースだけを担う。デプロイは参照側のworkflowが行うため、入力ではなくactionとして提供する


## previewサーバーにも同じCSPを付ける

E2Eが、本番と同じ制約で動くようにするため、`vite preview`にも同じCSPを付ける。CSPの文字列は、インフラ（`ResponseHeadersPolicy`）とpreviewサーバーで、1か所に定義して共有する。例えば、`csp.js`に文字列を置き、`serverless.yml`（`${file(./csp.js)}`）と`vite.config.js`の`preview.headers`が、同じ値を読む。


## CSP違反のE2E検知（`shared/e2e/cspFixture.js`）

開発環境がスマートフォンのみで、ブラウザの開発者ツールで違反を目視できない。そのため、CSP違反を自動で検知する。`cspFixture.js`は、各テストの実行中に`securitypolicyviolation`イベントを監視する。違反が1件でもあれば、テストを失敗させる（issue #1407 段階2）。

```js
import { test, expect } from './cspFixture.js'; // symlink先
```

`coverageFixture.js`と併用する場合は、`mergeTests`で合わせる。

```js
import { mergeTests } from '@playwright/test';
import { test as csp } from './cspFixture.js';
import { test as coverage, expect } from './coverageFixture.js';
export const test = mergeTests(csp, coverage);
```

- previewサーバーに、本番と同じCSPを付ける（上の節）。付けていないと、E2Eでは違反が出ない
- 失敗メッセージに、違反した指令・遮断先・場所を出す。CSPを緩める前に、そのスクリプトや通信先が必要かを確認する
- Report-Onlyの違反も集める。本番へ強制する前に、違反を見つけられる
- 違反を許す正当な理由があるテストは、`test.use({ allowCspViolations: true })`で無効にできる
- 違反を集める部品（`cspWatcher.js`）は、`@playwright/test`に依存しない。単体テストがある


## 設定漏れのCI検知（`enable_security_headers_check`）

`ResponseHeadersPolicyId`の関連付けが無いCloudFrontディストリビューションを、CIで警告する（issue #1407 段階3）。同じ方式の静的検査として、`enable_dynamodb_protection_check`がある（[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)参照）。

- `DefaultCacheBehavior`と、`CacheBehaviors`の各要素が対象である。一部のパスだけ関連付けが無い場合は、そのパスを示す
- 入力は、`enable_security_headers_check`・`security_headers_files`・`security_headers_mode`である。`self_ref`も必要である
- 導入時は、既存の参照側が違反になりうる。`security_headers_mode`の既定は`warn`である。是正後に`fail`へ切り替える
- 除外するときは、リソースの`Metadata.DevStandardsSecurityHeadersExempt`へ理由を書く。理由の無い除外は、違反になる
- `!Ref`などのタグと、Serverless Frameworkの変数は、解決しない。構造だけを読む
