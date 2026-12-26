# コード品質規約（lint・stylelint・CodeQL・textlint・dependency-cruiser）（4 / 6）

## stylelint

CSSを直接記述するプロダクト（Bootstrap採用プロダクト等）では、`stylelint`を導入する。Tailwind CSS/daisyUI構成でユーティリティクラスのみを使い、独自CSSファイルをほぼ持たないプロダクトでは省略してよい。

- **共有設定**: `commitlint.config.cjs`と同様、dev-standardsルートの`stylelint.config.cjs`をsymlinkでそのまま利用する。`sync-manifest.json`にエントリ済みである。プロダクト固有のカスタマイズは想定しない
- **ベース**: `stylelint-config-standard`をそのまま適用する
- **lintスクリプト**: `stylelint --config stylelint.config.cjs "src/**/*.css"`のように、プロダクトのCSSファイルを対象に実行する。ESLintと同様、警告を許容しない運用にする場合は`--max-warnings`相当の対応が必要である。stylelintには専用オプションが無いため、`severity: "error"`で統一しwarnルールを持たない
- **dev-standards由来のsymlink（`bootstrap-theme.css`・`common-theme.css`等）は、参照側リポジトリでのlint対象から除外してよい**。これらはdev-standards側が実体を所有・lintしている（本ドキュメント作成時点で`shared/ui/*.css`に対し`npm test`内で実行）。そのため、参照側で指摘が出てもその場で修正できない（symlink先の実体を書き換えることになり、submodule経由の変更が必要なため）


## CodeQL

ESLint・stylelintが構文・スタイルレベルの静的解析であるのに対し、CodeQLはデータフロー解析により**セキュリティ脆弱性・バグパターンを検知する**、性質の異なる静的解析。全プロダクトで導入を標準とする。

- **導入方法**: `reusable-codeql.yml`を呼び出す。呼び出し方・入力パラメータ`languages`は[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)「`reusable-codeql.yml`」を参照
- **トリガー**: 参照側の`.github/workflows/codeql.yml`自体の`on:`に`push`（`base_branch`）・`pull_request`・`schedule`（週次等）を設定する。`schedule`はコード変更が無い期間もCodeQLのクエリセット自体の更新を検知するために推奨する
- **権限**: 呼び出し元ジョブに`permissions: { security-events: write, actions: read, contents: read }`を明示する。省略するとリポジトリ既定の`GITHUB_TOKEN`権限（`security-events: write`を含まない）が上限になり、SARIFのGitHub Securityタブへのアップロードが失敗する
- **マージゲートとの関係**: `reusable-ci.yml`の`merge` jobのゲートには関与しない（[`cicd-pipeline-specification.md`](../../cicd-security/cicd-pipeline-specification/README.md)参照）。CodeQLを必須チェックにするかどうかは参照側リポジトリのブランチ保護設定（Required status checks）側の責務
