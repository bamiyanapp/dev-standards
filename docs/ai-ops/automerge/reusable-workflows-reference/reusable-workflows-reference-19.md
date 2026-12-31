# reusable workflow 導入・入力リファレンス（19 / 23）

## `reusable-dependency-full-scan.yml`

既存の`dependency-risk-summary` job（`reusable-ci.yml`）は、PRの`package-lock.json`差分に対してのみ動作する。このため、Renovateが更新PRを出さない限り一度も実行されない（issue #1095）。間接依存は親パッケージのバージョン範囲内で解決される。範囲外の新バージョンが必要な脆弱性修正は、Renovateが通常検知できない（`lockFileMaintenance`有効化後も残るギャップ、issue #1094参照）。

本ワークフローは更新PRの有無に関わらず、呼び出し元リポジトリで現時点でロックされている依存パッケージ全体（直接・間接問わず）を対象とする。スケジュール実行等で定期的にスキャンし、検知結果をトラッキング用issueへ反映する（新規作成、または既存issueの本文更新）。`reusable-dependency-deprecation-scan.yml`と同じ設計に揃える。

**`self_ref`の指定は不要である**（issue #2651）。参照中の版を`job.workflow_sha`から自動で特定する。互換のため入力は残しており、明示した場合はその値を優先して非推奨の警告を出す。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | 【非推奨】dev-standardsのタグ。書かなくても参照中の版を自動で特定する | `""` |
| `lockfile_path` | スキャン対象の`package-lock.json`のパス（リポジトリルート相対） | `package-lock.json` |
| `tracking_issue_title` | 検知結果を反映するissueのタイトル。同名のopen issueがあれば本文を更新し、無ければ新規作成する | `[自動] 依存パッケージの既知脆弱性検知（定期スキャン）` |
| `tracking_issue_labels` | トラッキングissue新規作成時に付与するラベル（JSON配列文字列）。issue駆動の原則（CLAUDE.md）に従い型・重要度ラベルを指定すること | `["bug", "priority: medium"]` |

`secrets.BOT_TOKEN`（任意）は、MTTR台帳のコミットの、PR作成・マージに使う。無ければ`github.token`を使う。
`GITHUB_TOKEN`によるPR作成が禁止された設定では、`github.token`が権限のエラーで失敗する（#1647）。その場合は渡す。

**呼び出し元のジョブには、`contents: write`・`issues: write`・`pull-requests: write`を渡す**。MTTR台帳のコミット（`commit-via-pr`）が、新しいブランチのpushとPRの作成・マージを行うためである。`contents: read`のままだと、`403`で毎日失敗する（#1497）。

検知した脆弱性の「検知〜解消までの対応時間（MTTR）」を自動で計測する（issue #1308）。実行ごとに台帳・履歴の2ファイルを更新する。台帳（`docs/generated/dependency-vulnerability-mttr-ledger.json`）はname+version単位の初回検知日時を保持する。履歴（`docs/generated/dependency-vulnerability-mttr-history.json`）は解消済みエントリを蓄積する。いずれも`commit-via-pr`でコミットする。トラッキングissue・Job Summaryの両方に、直近30日間に解消された件数・平均対応日数を表示する。「解消」の判定はスキャン結果からそのname+versionが消えたタイミングを使う。そのため、実際の修正コミット日時ではなくスキャン間隔（通常は日次）分の誤差を含む。


## `reusable-dependency-deprecation-scan.yml`

更新PRの有無に関わらず、現時点でロックされている依存パッケージ全体を対象とする。npm registryの`deprecated`フラグを定期スキャンする（issue #969）。`dependency-risk-summary` job（`reusable-ci.yml`）のdeprecated検知は更新PR起点である。そのため、後継バージョンが存在しないまま非推奨化されたパッケージ（Renovateが更新PRを作らないケース）を検知できない限界がある。本ワークフローはこの限界を補う。定期実行（`schedule`トリガー）を想定する。

**`self_ref`の指定は不要である**（issue #2651）。参照中の版を`job.workflow_sha`から自動で特定する。互換のため入力は残しており、明示した場合はその値を優先して非推奨の警告を出す。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | 【非推奨】dev-standardsのタグ。書かなくても参照中の版を自動で特定する | `""` |
| `lockfile_path` | スキャン対象の`package-lock.json`のパス | `package-lock.json` |
| `direct_only` | 直接依存のみを対象とするか（falseでtransitive依存まで含める） | `true` |
| `tracking_issue_title` | 検知結果を反映するissueのタイトル。同名のopen issueがあれば本文を更新し、無ければ新規作成する | `[自動] 依存パッケージのdeprecated（サポート終了）検知` |
| `tracking_issue_labels` | トラッキングissue新規作成時に付与するラベル（JSON配列文字列）。issue駆動の原則（CLAUDE.md）に従い型・重要度ラベルを指定すること | `["bug", "priority: medium"]` |

検知件数が0件になった場合、既存のトラッキングissueがあれば自動クローズする。
