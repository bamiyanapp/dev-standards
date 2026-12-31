# reusable workflow 導入・入力リファレンス（7 / 23）

### 自動マージ

| 入力 | 説明 | デフォルト |
|---|---|---|
| `auto_merge_allowed_authors` | 自動マージを許すPR作成者のログイン名（カンマ区切り）。空のときは、リポジトリ所有者と`renovate[bot]`・`claude[bot]`・`github-actions[bot]`を導出する（#2653）。明示指定が優先し、`"*"`は制限しない。リストに無い作成者のPRは、失敗にせず警告・コメントを残して人の確認を残す。複合action `merge-pr`では`allowed-authors` | `""` |
| `auto_merge_manual_review_paths` | 人の確認を残す変更パスの正規表現（1行に1つ）。[既定の対象](../auto-merge-decision/README.md#人の確認を残す変更)は、指定しなくてよい。書く順番の注意は、上と同じである。複合action `merge-pr`では`manual-review-paths` | `""` |
| `enable_auto_merge` | CI成功後に`merge` jobでPRを自動マージするかどうか。コードオーナー等の必須レビューの承認待ちでマージできない場合は、失敗にせず、警告とPRコメント（既存のコメントは更新）を残して終了する。承認後に、人手でマージする。[承認後のマージ](../merge-on-approval-pattern.md)を入れていれば、自動でマージされる（[#1802](https://github.com/bamiyanapp/dev-standards/issues/1802)）。workflowファイルの変更を含み、トークンにworkflows権限が無くてマージできない場合も、同じ扱いにする（[#1876](https://github.com/bamiyanapp/dev-standards/issues/1876)） | `true` |
| `post_merge_workflows` | 自動マージ後に`workflow_dispatch`で起動するworkflowのファイル名（カンマ区切り）。`GITHUB_TOKEN`によるマージでは`on: push`が起動しないため、配信workflowを明示的に呼ぶ。対象のworkflowは、`on: workflow_dispatch`を持つこと。起動に失敗しても、マージは成功のままで、警告だけを出す。`BOT_TOKEN`が無いときは、呼び出し側の権限に`actions: write`が要る（[詳細](../post-merge-workflows-pattern.md)） | `""` |

- `false`の場合`merge` job自体がスキップされ、マージは人手で行う。`true`のとき、どのPRに人の確認が残るかは、[`auto-merge-decision.md`](../auto-merge-decision/README.md)にある


### 静的チェック
