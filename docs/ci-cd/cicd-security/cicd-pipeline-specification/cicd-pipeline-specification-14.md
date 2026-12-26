# CI/CD Pipeline Specification（共通）（14 / 20）

## 3. CodeQL ワークフロー (`reusable-codeql.yml`)
- **トリガー**: 参照側 `codeql.yml` の `on` 設定に従う（`push`・`pull_request`に加え、`schedule`での定期実行を推奨）
- **実行内容**:
  - `analyze`は`languages`入力で指定した言語ごとに`matrix`展開する（既定は`["javascript-typescript"]`）。`github/codeql-action/init` → `github/codeql-action/analyze` を実行する。結果はSARIFとしてGitHub Securityタブへアップロードする。JavaScript/TypeScriptはインタプリタ言語のため、コンパイル言語向けのautobuildステップは不要
- **`reusable-ci.yml`とは独立したワークフローとして提供する理由**:
  - CodeQLはコード変更が無い期間もクエリセット自体の更新を検知するため、`schedule`トリガーでの定期実行が公式に推奨されている。`schedule`トリガーは呼び出し元（参照側の`.github/workflows/codeql.yml`）の`on:`に設定する必要があり、`workflow_call`先のこのワークフロー自体では設定できない
  - `reusable-ci.yml`の`merge` job（squash merge実行）に組み込むと、CodeQLの実行時間がPRのマージ可否に直結してしまう。CodeQLを必須チェックにするかどうかは各参照側リポジトリのブランチ保護設定（Required status checks）側の責務とし、このワークフロー自体はマージ処理に関与しない

入力パラメータ（`languages`）は docs/ai-ops/automerge/reusable-workflows-reference/README.md を参照。
