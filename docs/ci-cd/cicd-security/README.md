# CI/CD・セキュリティ

[CI/CD・品質](../README.md)の小分類である。

## CIと依存更新

- [`cicd-pipeline-specification/`](cicd-pipeline-specification/README.md): `reusable-ci.yml` / `reusable-cd.yml`の仕様
- [`dependency-risk-judgment.md`](dependency-risk-judgment.md): 依存更新Risk判定（issue #645）の入口。外部データソース一覧
- [`dependency-risk-judgment-renovate-logic/`](dependency-risk-judgment-renovate-logic/README.md): PR単位の適用リスク・維持リスク判定とmerge gate連携のフロー・詳細
- [`dependency-risk-judgment-periodic-scans/`](dependency-risk-judgment-periodic-scans/README.md): PRの作成を待たない定期スキャン（推移的依存のセーフティネット等）
- [`renovate-dev-standards-grouping.md`](renovate-dev-standards-grouping.md): submodule・`uses:`・`self_ref`を1つのRenovate PRにまとめる仕組みと、参照側の移行手順（#2634）
- [`security-checks-default-on/README.md`](security-checks-default-on/README.md): セキュリティ検査を既定で有効にし、外すなら理由つきopt-outとする方針と警告の仕組み
- [`authorization-test-pattern.md`](authorization-test-pattern.md): 他人のデータを読めないこと（認可の漏れ）を確かめるテストの型とレビューの観点（#1616）

## セキュリティと配備

- [`repository-security-settings/`](repository-security-settings/README.md): GitHubリポジトリのセキュリティ設定の基準とSECURITY.mdの雛形（#1618）
- [`renovate-adoption-lessons/`](renovate-adoption-lessons/README.md): Renovate導入初期に集中して発生する依存更新PRのCI失敗事例と`renovate.json`側の対処パターン
- [`renovate-automerge.md`](renovate-automerge.md): Renovateの更新PRを承認なしで自動マージする範囲・待ち日数・限界・止め方（#2082）
- [`blue-green-stage-pattern/`](blue-green-stage-pattern/README.md): S3+CloudFrontによるブルーグリーン（stable/canary）デプロイパターンである。CloudFront Functions重み付けルーティング・カナリア直列化・自動昇格を使う。DynamoDBスキーマ互換性も組み合わせる
- [`blue-green-workflow-templates/`](blue-green-workflow-templates/README.md): `blue-green-stage-pattern.md`の運用workflow用テンプレート集である。自動昇格・状態可視化・ロールバック・実機検証・手動per-stageデプロイのコピー＆調整に使う
- [Actionsの参照と権限の監査](actions-pinning-audit.md)
- [reusable-ciの分割の設計](reusable-ci-split-design.md)
