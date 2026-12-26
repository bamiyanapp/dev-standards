# コード品質規約（lint・stylelint・CodeQL・textlint・dependency-cruiser）（6 / 6）

## アーキテクチャ違反検知（dependency-cruiser）

npm workspacesモノレポ（`frontend/`・`backend/`が同一リポジトリ）を採用するプロダクトでは、`dependency-cruiser`を導入する（issue #523）。

- **共有設定**: `commitlint.config.cjs`・`stylelint.config.cjs`・`textlint.config.cjs`と同様の方式である。dev-standardsルートの`dependency-cruiser.config.cjs`をsymlinkでそのまま利用する（`sync-manifest.json`にエントリ済み）。プロダクト固有のカスタマイズは想定しない
- **検知対象**: 循環依存と、`frontend/`↔`backend/`間の越境import（frontend側からbackend内部モジュールへの直接import等）の2種類
- **単一パッケージ構成では該当しない**: frontend/backendの単一パッケージ構成（[`client-only-vite-spa-pattern.md`](../../../frontend/client-only-vite-spa-pattern/README.md)）を考える。この構成では越境importルールの対象パスが存在しない。循環依存の検知のみが有効に働く
- **CIへの組み込み**: `reusable-ci.yml`の`enable_architecture_check: true`を指定するだけでよい。`architecture-check` jobがnpx経由でdependency-cruiser本体・typescriptを取得し実行するため、devDependenciesへの追加は不要。詳細は[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)「`reusable-ci.yml`」を参照。[`cicd-pipeline-specification.md`](../../cicd-security/cicd-pipeline-specification/README.md)「1. CIワークフロー」も参照
- **TypeScriptプロジェクトでの解析漏れ対策**（issue #1269）: dependency-cruiserは、実行環境にtypescriptが無い場合を考える。この場合`.ts`/`.tsx`を解析せず、JS系ファイルのみを読む。検知漏れのまま「有効化しただけで安心する」事故を防ぐため、`architecture-check` jobはtypescriptを明示的に取得して実行する。加えて、対象ディレクトリに`.ts`/`.tsx`が存在する場合を考える。解析結果に1件も含まれないときは`::warning::`を出す


## 参考実装

上記の値は、karutaの以下のファイルで実運用中（本ドキュメント作成時点）。

- `frontend/eslint.config.js`・`backend/eslint.config.js`（複雑度・sonarjs・no-unused-vars）
- `stylelint.config.cjs`（dev-standardsルート）はsymlink経由でkarutaへ導入する。`shared/ui/*.css`はdev-standards自身の`npm test`で検証する
- `.github/workflows/codeql.yml`（`reusable-codeql.yml`呼び出し、`push`/`pull_request`/週次`schedule`トリガー）
- `textlint.config.cjs`（dev-standardsルート）。dev-standards自身も参照側リポジトリと同じ`reusable-ci.yml`の`enable_text_lint`・`text_lint_paths`（`text-lint` job）経由で検証する。対象は`docs/**/*.md`・`README.md`・`CLAUDE.md`・`.claude/skills/**/*.md`。CIの実行経路を一本化するため、`npm test`側の重複実行は行わない（`npm run lint:text`はローカルでの手動実行用に残す）。参照側リポジトリでの実際の有効化例: karuta issue #1179・[PR #1180](https://github.com/bamiyanapp/karuta/pull/1180)で同じ`enable_text_lint`・`text_lint_paths`を導入済み）
