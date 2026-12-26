# 単一パッケージReactアプリ構成（Vite + TypeScript + Bootstrap、`client-only-vite-spa-pattern`）

dev-standards標準のフロントエンド構成である（[`standard-tech-stack.md`](../../intro/standard-tech-stack/README.md)「1. フロントエンド」参照）。単一`frontend/`パッケージ（React 19 + Vite + TypeScript + Bootstrap 5.3）で、ログイン・バックエンドAPIの要否を問わず全プロダクトに適用する。

ログイン・バックエンドAPIが不要なプロダクトはそのまま`frontend/`単体で完結する。ログインが必要な場合は「2. ログイン」、独自バックエンドAPI（WebSocketによるリアルタイム双方向通信を含む）が必要な場合は「3. バックエンドAPI」の標準構成と組み合わせる。後者の場合、`frontend/`は単独パッケージではなくnpm workspacesの一部として構成する（後述「npm workspacesでバックエンドと組み合わせる場合」参照）。


## アーキテクチャ

- 単一`frontend/`パッケージ（React 19 + Vite + **TypeScript**）。バックエンドAPIを持たない場合を考える。`reusable-ci.yml`の`packages`入力で指定する。`[{"dir":"frontend","build":true}]`のような形式である（[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)参照）。バックエンドAPIと組み合わせる場合は後述「npm workspacesでバックエンドと組み合わせる場合」を参照
- **UIフレームワークはBootstrap 5.3を標準とする**。`index.html`のCDN `<link>`で読み込む（npmパッケージとして導入してもよい）。共通フォント・ダークモード対応・ボタン押下フィードバック等がある。これらは`shared/ui/bootstrap-theme.css`（[`shared-ui-components.md`](../shared-ui-components/README.md)）をsymlinkして`@import`する
- **ホスティングはS3 + CloudFront**（[`static-hosting-pattern.md`](../../infra-auth/static-hosting-pattern.md)）に統一する。バックエンドAPIの有無・ログインの有無によらずホスティング方式は変わらない
- バックエンドAPI・認証基盤を持たない場合、データはすべてクライアント側（メモリ・URLクエリパラメータ・localStorage）で完結する


## デプロイの要点

ホスティング（S3 + CloudFrontのインフラ構築・キャッシュヘッダー戦略・デプロイ手順）は[`static-hosting-pattern.md`](../../infra-auth/static-hosting-pattern.md)を参照する。CloudFrontは独自ドメイン直下（または任意のパス）で配信できる。そのため、GitHub Pagesのプロジェクトページのようなリポジトリ名サブパスへの対応（`vite.config.ts`の`base`調整）は基本的に不要である（サイトルート配信を既定とする）。


## TypeScript構成

`tsconfig.app.json`・`tsconfig.node.json`・`vite.config.ts`・`.oxlintrc.json`の共通部分は、共有プリセットとして配布している。詳細は[`vite-spa-shared-presets.md`](../vite-spa-shared-presets.md)を参照する。tsconfigは、ベースを`extends`で継承する形を標準とする。

`tsconfig.json`をproject referencesで分割する。`tsconfig.app.json`（アプリ本体）・`tsconfig.node.json`（`vite.config.ts`自体の型検査用）である。

```json
// tsconfig.json
{
  "files": [],
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.node.json" }
  ]
}
```

`tsconfig.app.json`側で有効にしておくと良いオプション。

- `noUnusedLocals` / `noUnusedParameters`: 未使用変数・引数を検知する。ESLintの`@typescript-eslint/no-unused-vars`と役割が重複しない範囲の型レベルチェックである
- `erasableSyntaxOnly`: TypeScript独自の実行時表現（enum等）を禁止し、型注釈が完全にコンパイル時に消去できることを強制する
- `verbatimModuleSyntax` + `moduleDetection: "force"`: import/exportの扱いをESMに厳密化する
- `moduleResolution: "bundler"`: Viteのモジュール解決に合わせる

`build`スクリプトは`tsc -b && vite build`として、型検査を先に走らせる。
