# Next.js静的サイト + GitHub Pages + Lambda（ログイン不要構成）パターン（3 / 4）

## E2Eテスト・カバレッジ

Playwright + monocart-reporterによるE2E・カバレッジ収集は、`reusable-ci.yml`の`frontend-e2e-test` jobの呼び出し規約に従う。スクリーンショットのJob Summary/PRコメントへの報告は既定の手順に従う。詳細は[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「1. CIワークフロー」（Electric-Chair-Arena#187）を参照。

本構成固有の追加事項は以下のとおり。

- `output: 'export'`構成では`next start`が使えない（本番ビルドはプロダクションサーバーではなく静的ファイル一式のため）。PlaywrightのwebServerには静的書き出し成果物の配信ではなく`next dev`を直接指定する
- E2EのbaseURLは前述のGitHub Pagesのbasepath算出ロジック（`next.config.mjs`と同じもの）を`playwright.config.mjs`側でも再現する。これによりCI環境でも正しいURLへアクセスできるようにする
- monocart-reporterのCDPカバレッジは既定で、Next.jsのランタイム同梱コード（`node_modules/next/src/`配下のdev-overlay等）まで拾ってしまう。そのため、実際のアプリケーションコードのカバレッジ率を大きく見誤る。`coverage.sourceFilter`で`node_modules`を除外し`src/**`のみに絞る

  ```javascript
  coverage: {
    sourceFilter: {
      '**/node_modules/**': false,
      'src/**': true,
    },
  }
  ```


## CI/CD呼び出し例

`ci.yml`（`reusable-ci.yml`呼び出し）の例を以下に示す。

```yaml
jobs:
  ci:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@<固定タグ>
    with:
      self_ref: <固定タグ> # 任意入力だが推奨。uses:のrefと同じ値にする（issue #1261で必須から任意へ変更）
      frontend_dir: frontend
      backend_dir: backend
      node_version: '24'
      enable_release: false   # semantic-releaseは非採用（プロダクト側でバージョン管理不要な場合）
      workspaces: true
      enable_standards_check: true
      enable_duplication_check: true
      duplication_threshold: 2   # 実測値に基づくラチェット値。プロダクトごとに実測して決める
      coverage_threshold: 90
      coverage_metrics: 'statements,functions,lines'
      enable_e2e_test: true
      e2e_coverage_threshold: 50   # 同上、実測値に基づくラチェット値
      e2e_coverage_metrics: 'statements,functions,lines'
      enable_mermaid_render: true
      mermaid_doc_paths: "docs/architecture.md\nREADME.md"
```

`cd.yml`のfrontendデプロイは`.github/actions/deploy-github-pages`を呼び出す。backendデプロイは`.github/actions/deploy-serverless`を呼び出す。両複合actionの詳細は[`cicd-pipeline-specification.md`](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)「2. CDワークフロー」を参照。semantic-releaseによるバージョン管理が不要なプロダクトでは、`reusable-cd.yml`自体は呼び出さず、`cd.yml`にこれらの複合actionを直接組み込む構成でよい。


## OSLS採用に伴う罠

- **npm workspaces環境でのpeerDependency競合**: `serverless-offline`はローカル開発用プラグインである。その`peerDependencies`は`serverless: ^4.0.0`を要求する。OSLS（v3系）と共存させると、npmが`serverless-offline`のpeerDependencyを満たそうとする。そのため実体の`serverless@4`パッケージを自動インストールしてしまう（`node_modules/serverless`が実在する状態になる）。これは`node_modules/.bin/serverless`等のbin解決には影響しない（実際に使われるのは`osls`側のbinで、`serverless@4`は未使用のまま残る）ため実害は無い。ただし`npm install`実行時に無関係な`serverless@4`のpostinstallスクリプト（バイナリ取得のネットワークアクセスを伴う）が走る点は許容する必要がある。root `package.json`の`overrides`でこれを完全に排除しようとすると、npm workspaces全体のlockfile再解決が必要になる。他のworkspace（frontend側）の依存解決へ意図しない副作用が及ぶリスクがある。そのため、この程度の無害な混入は許容し、無理に排除しないという判断で構わない（Electric-Chair-Arena#201）
- **Lambdaランタイムのバージョン**: OSLSの設定バリデータおよび`serverless-offline`は`nodejs18.x`等の古いランタイムを非サポートとして拒否することがある。`serverless.yml`の`provider.runtime`はサポート中の版（`nodejs24.x`等）を指定する
