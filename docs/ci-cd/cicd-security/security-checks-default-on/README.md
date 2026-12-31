# セキュリティ検査の「既定で有効」方針

セキュリティ検査は、既定で有効にする。外す場合は、理由を明示する。
検査9件は、`reusable-ci.yml`を取り込むだけで有効になる（[#2649](https://github.com/bamiyanapp/dev-standards/issues/2649)）。
未有効の警告は、読み取り専用の`standards-warnings`ジョブが既定で出す（[#2648](https://github.com/bamiyanapp/dev-standards/issues/2648)）。
自動修復コミットが要る`standards-check`だけは、opt-inのままである。

本文は長さのため、見出し単位で3件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 3：対象の検査と警告の挙動](security-checks-default-on-01.md)
- [2 / 3：warnモードの期限・除外・workflowの構文](security-checks-default-on-02.md)
- [3 / 3：workflowの脆弱性・npm・新規プロジェクト](security-checks-default-on-03.md)
