# 依存更新Risk判定：定期リスクチェック

本ドキュメントは、依存更新PRの作成を待たずに動作する定期スキャンの仕組みを扱う。本仕組み全体の位置関係・外部データソース一覧は[`dependency-risk-judgment.md`](../dependency-risk-judgment.md)を参照する。PR単位で動作する判定ロジック（`dependency-risk-summary` job本体）は[`dependency-risk-judgment-renovate-logic.md`](../dependency-risk-judgment-renovate-logic/README.md)を参照する。

本文は長さのため、見出し単位で4件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 4：Renovateの提案に依存しない推移的依存のセーフティネット（[#1094](https://github.com/bamiyanapp/dev-standards/issues/1094)・[#1095](https://github.com/bamiyanapp/dev-standards/issues/1095)）](dependency-risk-judgment-periodic-scans-01.md)
- [2 / 4：3つの定期スキャン系セーフティネットの関係（issue #1174）](dependency-risk-judgment-periodic-scans-02.md)
- [3 / 4：推奨するcron頻度と、導入状況（[#1369](https://github.com/bamiyanapp/dev-standards/issues/1369)）](dependency-risk-judgment-periodic-scans-03.md)
- [4 / 4：複数lockfileの指定](dependency-risk-judgment-periodic-scans-04.md)
