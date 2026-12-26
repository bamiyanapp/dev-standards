# コード品質規約（lint・stylelint・CodeQL・textlint・dependency-cruiser）（3 / 6）

### ESLint導入時に遭遇する問題

shock-labのoxlintからの移行（約3,000行、エラー9件）で当たった問題である。他のプロダクトでも同じ問題に当たる。

**TypeScript 7では`typescript-eslint`が起動しない（issue #1464）**

- `typescript`が7系だと、`eslint`の実行が`typescript-eslint does not support TS 7.0.`の例外で止まる。npmのpeer依存の警告とは別の、ライブラリ自身の非対応チェックである。`--legacy-peer-deps`で`npm install`を通しても解決しない
- 2026-11時点で未対応である（[typescript-eslint#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940)で追跡）
- `typescript`は7.0.0未満に保留する。共有プリセット（`default.json`、#1832）が`allowedVersions: "<7.0.0"`を持つため、プリセットを継承していれば参照側で書く必要はない
- プリセットを継承していない場合は、参照側の`renovate.json`の`packageRules`へ、次のルールを置く。`major`無効ではなく`allowedVersions`にするのは、5系から6系への更新まで止めないためである
- 固定を解く条件は、typescript-eslintとNext.jsの両方がTS 7に対応することである。プリセット側のルールを外すことで、全参照側へ一斉に反映される

```json
{ "matchPackageNames": ["typescript"], "allowedVersions": "<7.0.0" }
```

**`eslint-plugin-n`は、`engines.node`が無いと誤検知する（kingyo#163）**

- `package.json`に`engines.node`が無いと、Node.js 16以降が既定の対象範囲になる
- すると、実際は使える`fetch`・`crypto.randomUUID`等が、「未サポート」と判定される
- 例: `The 'crypto' is still an experimental feature and is not supported until Node.js 23.0.0`
- `eslint-plugin-n`（または同種の互換性チェック）を入れるときは、実行環境に合わせて`engines.node`を書く
- Lambdaなら、`serverless.yml`の`runtime`と同じ版にする。例: `runtime: nodejs24.x`なら`"node": ">=24"`

**sonarjs `recommended`で既存コードに出やすい指摘**

| 指摘 | 対処 |
|---|---|
| `sonarjs/pseudo-random` | 見た目の演出等、セキュリティと無関係な`Math.random()`は、`// eslint-disable-next-line sonarjs/pseudo-random`と理由コメントで許可する。式が複数行にまたがるときは、`Math.random()`がある行の直前へ置く。行がずれると、元の指摘と「未使用のdisable」警告が両方出る。`--max-warnings 0`では失敗する |
| `sonarjs/no-fixed-wait-in-tests` | Playwrightの`page.waitForTimeout`を使わない。`expect.poll`・`toBeVisible`等の、観測できる条件を待つ。canvasの描画が進んだことは、`canvas.toDataURL()`が初期フレームから変わるまで`expect.poll`で待てる。開閉などの動きの終わりを待つ方法は、[`test-strategy.md`](../test-strategy/README.md)にある |
| `max-lines`（300行） | 500行級のコンポーネントは、純粋な描画関数・スタイル定義・状態判定を別モジュールへ切り出す。同じPRでは挙動を変えない（純粋なコード移動に限る） |

**その他**

- `tsconfig`が`erasableSyntaxOnly: true`のとき、`constructor(private readonly x: T)`はビルドエラー（`TS1294`）になる。フィールドを明示的に宣言し、コンストラクタ本体で代入する
- `react-refresh/only-export-components`は、コンポーネントのファイルからコンポーネントでない関数・定数をexportすると警告になる。`--max-warnings 0`では失敗するため、純粋な関数は別の`.ts`へ移す

**経緯**: 以前は新規TypeScriptフロントエンドプロジェクトに`oxlint`を案内していた。その後、フロントエンドのlintもESLintへ統一する方針に変更した。詳細は[bamiyanapp/dev-standards#483](https://github.com/bamiyanapp/dev-standards/issues/483)を参照。既に`oxlint`を導入済みのプロダクトは、移行の要否・時期をプロダクト側で判断してよい。
