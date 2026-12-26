# 依存更新Risk判定：Renovateの判断ロジック

PR単位の適用リスク・維持リスク判定とmerge gate連携のフロー・詳細。

本文は長さのため、見出し単位で9件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 9：Risk Summaryの投稿（enable_dependency_risk_summary）](dependency-risk-judgment-renovate-logic-01.md)
- [2 / 9：update type・直接/間接判定（dependency-update-info.js）](dependency-risk-judgment-renovate-logic-02.md)
- [3 / 9：Supply Chainチェック（[#648](https://github.com/bamiyanapp/dev-standards/issues/648) Phase 3）](dependency-risk-judgment-renovate-logic-03.md)
- [4 / 9：SBOM（Software Bill of Materials）](dependency-risk-judgment-renovate-logic-04.md)
- [5 / 9：deprecated（サポート終了）検知（[#945](https://github.com/bamiyanapp/dev-standards/issues/945)）](dependency-risk-judgment-renovate-logic-05.md)
- [6 / 9：Risk Summaryコメントでの常時表示（[#1086](https://github.com/bamiyanapp/dev-standards/issues/1086)）](dependency-risk-judgment-renovate-logic-06.md)
- [7 / 9：適用リスク](dependency-risk-judgment-renovate-logic-07.md)
- [8 / 9：維持リスク](dependency-risk-judgment-renovate-logic-08.md)
- [9 / 9：merge gateとの連携（enable_dependency_risk_gating）](dependency-risk-judgment-renovate-logic-09.md)
