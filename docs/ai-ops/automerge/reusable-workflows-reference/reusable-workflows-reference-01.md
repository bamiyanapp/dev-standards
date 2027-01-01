# reusable workflow 導入・入力リファレンス

[`cicd-pipeline-specification.md`](../../../ci-cd/cicd-security/cicd-pipeline-specification/README.md)はCI/CDパイプラインの仕様（各ジョブの実行内容・Architecture）を扱う。これに対し本ドキュメントは、参照側リポジトリでの**導入手順**を扱う。加えて、`reusable-ci.yml` / `reusable-cd.yml` / `reusable-codeql.yml`の**全入力パラメータのリファレンス**も扱う。不要なブランチをまとめて削除する`reusable-cleanup-branches.yml`は、手動実行の薄いワークフローから呼び出す。まず`dry_run: true`（既定）で候補を確認し、次に`dry_run: false`で削除する。呼び出し例・入力・削除する条件は、[`cleanup-branches-pattern.md`](../../../intro/cleanup-branches-pattern.md)を参照する。

## このリファレンスが扱う範囲

入力の正は、[`reusable-workflow-contract.json`](../../../generated/reusable-workflow-contract.json)（自動生成）である。
本リファレンスは、CI・CD・検査・運用の再利用workflowの入力を、読みやすくまとめたものである。
次の再利用workflowは、本リファレンスに載せていない。
役割と使い方は、それぞれの文書を読む。
入力は、上の契約のJSONで確かめる。

| workflow | 読む文書 |
| --- | --- |
| `reusable-claude-pickup.yml` | [自動着手の全体設計](../../auto-pickup/claude-auto-pickup-architecture.md) |
| `reusable-claude-repick.yml` | [自動着手の運用](../../auto-pickup/claude-auto-pickup/claude-auto-pickup-04.md) |
| `reusable-claude-pr-watch.yml` | [PRの監視](../../auto-pickup/claude-pr-watch.md) |
| `reusable-claude-recover.yml` | [止まった分の自動復旧](../../auto-pickup/claude-auto-pickup-breaker.md) |
| `reusable-claude-resume.yml` | [質問への回答で再開する](../../auto-pickup/claude-auto-pickup-resume.md) |
| `reusable-claude.yml` | [Claude Codeのworkflow](../../../intro/claude-code-github-actions/claude-code-github-actions-01.md) |
| `reusable-consumer-check.yml` | [リポジトリの構成](../../../intro/repository-contents/repository-contents-05.md) |
| `reusable-merge-on-approval.yml` | [承認で自動マージするパターン](../merge-on-approval-pattern.md) |
| `reusable-scope-approval-record.yml` | [承認済みの変更範囲](../approved-scope-merge-pattern.md) |

再利用workflowを足したら、本リファレンスか、この表のどちらかへ載せる。
載せ忘れは、`scripts/reusable-workflow-docs-coverage.test.js`が失敗して知らせる。
