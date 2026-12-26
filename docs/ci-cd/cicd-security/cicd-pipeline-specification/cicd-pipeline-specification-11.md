# CI/CD Pipeline Specification（共通）（11 / 20）

### `commitlint`が`pull_request`/`push`の両方で実行される理由

`commitlint` job は参照側 `ci.yml` の `on` 設定次第で、1回のマージにつき2回実行されることがある。実行契機は`pull_request`イベントと、マージ後に`base_branch`へのpushで再度起動する`push`イベントである。それぞれ検証対象が異なり、どちらも意図した挙動である。

- `pull_request`イベント: `Validate PR commits`ステップが、そのPRに含まれる全コミット（`base.sha`〜`head.sha`）を検証する。加えて`Validate PR title (squash merge commit subject)`ステップが、PRタイトル自体を同じcommitlintルールで検証する。**マージ前のゲート**として機能する。`merge` job は `needs.commitlint.result == 'success'`（またはinfra起因の失敗）を要求する。そのため、ここで規約違反があればマージされない。
- `push`イベント（`base_branch`への実push、通常は`merge` jobによるSquash merge直後）を考える。`Validate current commit (last commit)`ステップを実行する。このステップは、実際に生成された最終コミット（`HEAD~1`〜`HEAD`、Squash mergeコミットメッセージそのもの）を検証する。これは**マージ前のゲートではない**。push自体がマージ完了後にしか発火しないため、原理的にゲートにはなり得ない。別の目的を持つ。`reusable-cd.yml`の`release` jobは`base_branch`のコミット履歴をConventional Commitsとして解釈し、バージョンを自動採番する。このため、**Squash mergeで実際に生成されたコミットメッセージがConventional Commits形式に従っているかを最終確認する**ためのチェックである。

`merge` jobはPRをsquash mergeする際、コミットタイトルを明示的に指定していない。`github.rest.pulls.merge`呼び出しに`commit_title`/`commit_message`を渡していない。このためGitHubはデフォルトでPRタイトルをそのままmainに残る唯一のコミットの件名にする。`Validate PR title`ステップは、PRタイトル自体がConventional Commits形式（単一の有効なtype）に従っているかをマージ前のゲートで検証する。このステップを追加するに至った経緯は[過去経緯](../../test-quality/cicd-pipeline-specification-history/README.md#commitlintでprタイトルも検証するようになった経緯)を参照。PRタイトルは第三者が自由に入力できる値のため、シェルへの直接展開ではなく`env:`経由でcommitlintへ渡す。これによりコマンドインジェクションを防いでいる。

そのため、push側の`commitlint`が失敗しても「規約違反のコミットがマージ前のゲートをすり抜けた」ことを意味しない。むしろ「マージ済みのコミットメッセージが不正な形式で、このままでは`release` jobのバージョン計算が期待通りに動かない可能性がある」ことを示すシグナルである。対応（コミットメッセージの手動修正やタグの調整）は別途必要になる。

なお、この`push`側チェックの前段（Node.jsセットアップ・`npm ci`）がインフラ起因（一時的なネットワーク障害等）で失敗した場合に備える。`infra_failure`出力で他ジョブへの巻き添えブロックを避ける仕組みを既に導入済み（[dev-standards#60](https://github.com/bamiyanapp/dev-standards/pull/60)）。

ただし`infra_failure=true`となるのはNode.jsセットアップ自体が2回とも失敗した場合のみに限定している。`npm ci`（Install dependencies）自体の失敗は、Node.jsセットアップの成否とは独立した問題である。GitHub側の一時的な障害ではなく、参照側リポジトリのルート直下`package.json`/`package-lock.json`自体の不整合である可能性が高い。そのため、`infra_failure=false`のまま`::error::`とする（区別するようになった経緯は[過去経緯](../../test-quality/cicd-pipeline-specification-history/README.md#commitlintのnpm-ci失敗をinfra_failureから除外した経緯)を参照）。これにより`npm ci`自体の不整合は`commitlint` jobを明確な失敗として扱えるようになる。それでも「CI完了前にマージされてしまう」ケースまでは防げない。CI完了を待たないマージ自体を防ぐには、各参照側リポジトリのブランチ保護設定で`commitlint`（および他の必須ジョブ）を必須ステータスチェックとして指定する必要がある。これはこのワークフロー自体の責務ではない。

参照側`ci.yml`は`pull_request`と`push`の両イベントで同じワークフロー（`CI`）を起動する。そのため、GitHub Actionsの実行一覧では見た目がほぼ同じ「CI ...」の実行が2件（PRの実行とマージ後pushの実行）並ぶ。`run-name`にイベント種別を明示するラベルを含め、実行一覧だけでどちらか判別できるようにすることを推奨する。以下に例を示す。

```yaml
run-name: >-
  CI (${{ github.event_name == 'pull_request' && 'PR' || 'push-to-main' }})
  ${{ github.event.head_commit.message || github.event.pull_request.title }}
```


## 2. CD ワークフロー (`reusable-cd.yml`)
- **トリガー**: 参照側 `cd.yml` の `on` 設定に従う。`workflow_call`のためワークフロー自体に`on:`は持てず、呼び出し元（参照側の`cd.yml`）で以下いずれかの方式を、**リポジトリの公開/非公開に応じて**選ぶ。

  | トリガー方式 | 適用対象 | 特徴 |
  |---|---|---|
  | `push`（`base_branch`へのプッシュ） | パブリックリポジトリ | Squash merge直後に即座にdeployする。実行回数・実行時間の制限が無いため既定として選んでよい |
  | `schedule`（定期実行） | プライベートリポジトリ | GitHub Actionsの無料枠消費を抑えるため、変更を蓄積してからまとめてdeployする |
  | `workflow_dispatch` | 検証・緊急deploy用 | scheduleを待たずに手動実行できる。他方式と併用する |
