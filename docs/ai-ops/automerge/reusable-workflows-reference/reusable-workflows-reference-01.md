# reusable workflow 導入・入力リファレンス

[`cicd-pipeline-specification.md`](../../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)はCI/CDパイプラインの仕様（各ジョブの実行内容・Architecture）を扱う。これに対し本ドキュメントは、参照側リポジトリでの**導入手順**を扱う。加えて、`reusable-ci.yml` / `reusable-cd.yml` / `reusable-codeql.yml`の**全入力パラメータのリファレンス**も扱う。不要なブランチをまとめて削除する`reusable-cleanup-branches.yml`は、手動実行の薄いワークフローから呼び出す。まず`dry_run: true`（既定）で候補を確認し、次に`dry_run: false`で削除する。呼び出し例・入力・削除する条件は、[`cleanup-branches-pattern.md`](../../../intro/cleanup-branches-pattern.md)を参照する。
