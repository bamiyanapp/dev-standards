# CI/CD Pipeline Specification 過去経緯

[`cicd-pipeline-specification.md`](../../cicd-security/cicd-pipeline-specification/README.md)本体をスリムにするための切り出しである。過去の失敗・教訓・検証経緯をここへ置く。現在の仕様を理解する上で必須ではない内容である（[#1107](https://github.com/bamiyanapp/dev-standards/issues/1107)）。

本文は長さのため、見出し単位で3件のファイルへ分割して置く。順に読むと元の文書になる。

- [1 / 3：check-coverage-threshold複合アクション参照方式の3段階の失敗](cicd-pipeline-specification-history-01.md)
- [2 / 3：カバレッジ計測の非決定性対策（--no-isolate・--no-file-parallelism・--no-flush-bytecode）](cicd-pipeline-specification-history-02.md)
- [3 / 3：run-nameにイベント種別を明示するようになった経緯](cicd-pipeline-specification-history-03.md)
