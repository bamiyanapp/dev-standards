# CI/CD Pipeline Specification（共通）

本ドキュメントは `.github/workflows/reusable-ci.yml` / `reusable-cd.yml` が提供する共通 CI/CD パイプラインの仕様を示す。

frontend/backend のビルド・デプロイ手順（デプロイ先、固有の環境変数など）はプロダクトごとに異なるため対象外である。参照側リポジトリの [`cicd-pipeline-specification.md`](README.md) に記載する。


## Architecture

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
graph TD
    A[PR] --> B[CI Workflow: reusable-ci.yml];
    B --> C[package-test / frontend-e2e-test];
    C -->|Success| D[merge job: base_branchへSquash merge];
    D --> E[CD Workflow: reusable-cd.yml];
    E --> F[release job: base_branch上でSemantic Release実行];
    F --> G[（プロダクト固有）Deploy jobs];
    A -.-> H[CodeQL Workflow: reusable-codeql.yml];
    H -.-> I[analyze job: SARIFをSecurityタブへアップロード];
```

（mermaid記法のソースは畳み込んで維持する。理由・運用は[文書形式の規約](../../../intro/documentation-format-conventions.md)の該当節を参照）

</details>
<!-- jscpd:ignore-end -->

![Architecture (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/cicd-pipeline-specification-01.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)


## 1. CI ワークフロー (`reusable-ci.yml`)
- **トリガー**: 参照側 `ci.yml` の `on` 設定に従う（通常 `base_branch` へのプッシュ、全プルリクエスト）
- **実行内容**:
  - `commitlint`: コミットメッセージがConventional Commits形式に従っているか検証する。`pull_request`イベントではPRタイトル自体も含む（Squash merge時にmainへ残る唯一のコミットの件名になるため）
  - `unit-test-targets`: 単体テストの対象を決める。`packages`が空のときは、`frontend_dir`・`backend_dir`を`packages`の形に変換する
  - `package-test`: 対象の一覧を`strategy.matrix`で展開する。`packages`が空のときは、Lint・Vitest（カバレッジ集計付き）を行い、frontendはビルドもする。指定したときは、lint/test（`--if-present`）・任意のbuildを行う
  - 上記いずれのテストjobも、`coverage_threshold`（グローバルまたは`packages`内の要素ごと）が0より大きい場合を考える。この場合のみ「Check coverage threshold」ステップを実行する。閾値が0（既定）の場合はこのステップ自体を実行しない。このステップは`check-coverage-threshold`複合アクションで`coverage/coverage-summary.json`を読む。Job Summaryへカバレッジ表を表示し、閾値未満の指標があった場合はジョブを失敗させる。**`coverage_threshold`の開発共通標準の目標値は80%以上**（[bamiyanapp/dev-standards#425](https://github.com/bamiyanapp/dev-standards/issues/425)）。`e2e_coverage_threshold`（後述）・`duplication_threshold`と同種の方針である。新規に有効化するリポジトリは実測値が無い導入直後は`0`（ゲート無効・レポート表示のみ）から開始してよい。ただし実測後にその値のまま据え置いて固定化しない。テストケースを追加してカバレッジ自体を引き上げつつ、段階的に閾値を80%へ近づけることを目指す。既存で低い閾値を運用しているリポジトリも、直ちに80%へ上げる必要は無い。段階的な引き上げ方針を各リポジトリのIssueで管理する。

    この複合アクションは完全修飾パス＋固定タグで参照する。例: `uses: bamiyanapp/dev-standards/.github/actions/check-coverage-threshold@v1.6.1`。相対パス参照・動的ref解決はいずれもGitHub Actionsの制約（`uses:`は静的に解決可能な値のみ）に反する。そのため失敗する。dev-standardsの新しいリリースのたびに、この参照タグを手動で最新へ更新する必要がある。action.ymlの入力を追加・変更した場合は、このrefの更新も同じ変更セットで必ず行う。古いタグを放置すると新しい入力が無視され、判定がフォールバックする。検討した代替案・実際に起きた障害の詳細は[過去経緯](../../test-quality/cicd-pipeline-specification-history/README.md#check-coverage-threshold複合アクション参照方式の3段階の失敗)を参照する。
