# CI/CD Pipeline Specification 過去経緯

[`cicd-pipeline-specification.md`](../../cicd-security/cicd-pipeline-specification/README.md)本体をスリムにするための切り出しである。過去の失敗・教訓・検証経緯をここへ置く。現在の仕様を理解する上で必須ではない内容である（[#1107](https://github.com/bamiyanapp/dev-standards/issues/1107)）。


## `check-coverage-threshold`複合アクション参照方式の3段階の失敗

この複合アクションをどう参照するかについては、3段階の失敗を経て現在の実装に至っている（詳細は[bamiyanapp/karuta#583](https://github.com/bamiyanapp/karuta/issues/583)）。

| 試行 | 採用方式 | 発生した問題 | 教訓 |
|---|---|---|---|
| 失敗1 | 相対パス参照（`uses: ./.github/actions/...`） | 呼び出し元リポジトリのチェックアウト内容に解決され、参照側リポジトリでは動作しない | ステップレベルの`uses: ./path`は呼び出し元のチェックアウトに対して解決される |
| 失敗2 | 完全修飾パス＋動的ref（steps出力から`<ref>`を渡す） | `uses:`はsteps contextを参照できずstartup failureでCIが完全停止する | `uses:`は静的に解決可能な値でなければならない |
| 失敗3 | `actions/checkout`で`GITHUB_WORKFLOW_REF`からrefを導出 | 呼び出し元のトップレベルworkflow自身のrefを返すため、存在しないrefをcheckoutして失敗する | 動的な値の解決を避け、静的な固定値を使う |
| 現在の実装 | 固定タグ（例: `v1.6.1`）を`ref:`に直接指定 | （採用中） | dev-standardsの新リリースのたびに手動更新が必要になる |
| 失敗4 | 固定タグを長期間更新せず放置 | 新しい入力（`metrics`等）を古いaction.ymlが認識できず警告のみで無視され、判定が全指標平均へフォールバックする | action.ymlの入力追加時はrefの更新も同じ変更セットで行う |

- **失敗1**: 当初は相対パス（`uses: ./.github/actions/check-coverage-threshold`）で参照していた。しかし**ステップレベルの`uses: ./path`は常に呼び出し元リポジトリ（このジョブでCheckoutした対象）のチェックアウト内容に対して解決される**。reusable-ci.yml自身のrefには解決されない。そのため、dev-standards自身のdogfooding CI（呼び出し元と定義元が同一リポジトリ）でしか正しく動作しない不具合だった。`coverage_threshold`が0（既定）のジョブでは該当ステップ自体が実行されないため潜在化していた。常時実行される`frontend-e2e-test`の「Show E2E coverage」ステップで顕在化した
- **失敗2**: 参照方式を完全修飾（owner/repo/path@ref）形式に変更した。具体的には`uses: bamiyanapp/dev-standards/.github/actions/check-coverage-threshold@<ref>`という形式である。`<ref>`は直前のステップの出力（`steps.dev-standards-ref.outputs.ref`）から動的に渡す実装を一度リリースした。しかし、**`uses:`フィールドはsteps contextを参照できず、ジョブ計画時に静的に解決可能な値でなければならない**というGitHub Actionsの制約に反していた。その結果、該当ジョブが1つも作成されないまま即座に失敗した（startup failure）。失敗1よりも深刻な状態（CIが実質的に完全停止）を引き起こした
- **失敗3**: 失敗2を受け、案を切り替えた。`actions/checkout@v7`（`with:`はsteps contextを問題なく参照できる）を使う。「このワークフロー自身と同じref」のdev-standardsを`.dev-standards-actions/`へcheckoutする。`uses:`は常に静的な相対パス文字列のみにする。しかし、そのrefを`GITHUB_WORKFLOW_REF`環境変数から導出する実装も誤りだった。**`GITHUB_WORKFLOW_REF`は、このreusable workflow自身のrefを返さない**。呼び出し元（karuta等）のトップレベルワークフロー自身のref（PRのマージref`refs/pull/<PR番号>/merge`等）を返す。このため、dev-standardsに存在しないrefをcheckoutしようとして失敗した
- **現在の実装**: 動的なrefの取得を諦め、`actions/checkout@v7`の`ref:`にdev-standardsの固定タグ（例: `v1.6.1`）を直接指定する。dev-standardsの新しいリリースのたびに、この参照タグを手動で最新へ更新する必要がある。3度の失敗を踏まえた教訓: **ライブでしか検証できないGitHub Actionsの挙動について、動的な値の解決を試みるのは避け、可能な限り静的な固定値を使うこと**
- **失敗4**: 「check-coverage-threshold自体の内容が変わらない限り、多少古いタグのままでも実害はない」という想定のもと、このrefを長期間`v1.2.2`のまま更新していなかった。その間にaction.ymlへ`metrics`/`check-per-file`入力（[dev-standards#57](https://github.com/bamiyanapp/dev-standards/issues/57)）が追加された。しかし参照側（karuta等）がこれらの入力を指定しても、checkoutされる古いv1.2.2版のaction.ymlにはその入力定義が無い。このためGitHub Actionsは`Unexpected input(s) 'metrics', 'check-per-file'`という警告を出すのみで黙って無視した。その結果、絞り込みが一切効かないまま全指標・total平均のみでの判定にフォールバックしていた。これは[bamiyanapp/karuta#459](https://github.com/bamiyanapp/karuta/issues/459)でcoverage_threshold: 80を有効化した際に発覚した。教訓: **action.ymlの入力を追加・変更した場合は、このrefの更新を同じ変更セットで必ず行うこと**（「内容が変わらなければ実害はない」という前提自体が壊れやすい）
