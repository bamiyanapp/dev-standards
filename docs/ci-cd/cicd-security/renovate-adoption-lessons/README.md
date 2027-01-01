# Renovate導入初期の脆弱性と対処方針

Renovateを新規導入した直後のリポジトリでは、しばらくの間CIが依存更新PRで頻繁に失敗する時期が発生しやすい。本ドキュメントは、karutaリポジトリでのRenovate導入（issue #285、2026-07-05）直後の約1〜2ヶ月間に実際に発生した事象を事例として整理する。そのうえで、他の参照側リポジトリが同じ時期を通過する際の対処方針を共通知見としてまとめる。

本文は長さのため、見出し単位で4件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 4：なぜ導入直後に集中して問題が起きるのか](renovate-adoption-lessons-01.md)
- [2 / 4：3. ランタイム・外部サービス要件との不整合](renovate-adoption-lessons-02.md)
- [3 / 4：固定を追加するときの書き方（issue #1374）](renovate-adoption-lessons-03.md)
- [4 / 4：dev-standardsの参照を1つのPRにまとめる](renovate-adoption-lessons-04.md)
