# reusable workflow 導入・入力リファレンス（23 / 23）

## `.github/actions/commit-via-pr`（複合action）

作業ツリー上の変更は、可能なら対象ブランチへ直接pushしてコミットする。Rulesets等で拒否された場合は「新ブランチへpush→PR作成→API経由でsquash merge」へ自動フォールバックする（issue #830）。`reusable-ci.yml`の`render-mermaid-diagrams`ジョブ（自動生成ファイルのコミット）で使用している。ジョブ実行中に他のPRが対象ブランチへマージされていてもコンフリクトしたまま放置されないよう、ブランチを切る前に最新の対象ブランチへ`git rebase -X ours`する処理を内蔵している。

```yaml
- name: Commit generated files via commit-via-pr
  uses: bamiyanapp/dev-standards/.github/actions/commit-via-pr@v1.0.0
  with:
    paths: docs/generated/report.md
    commit-subject: "chore: 生成レポートを更新する"
    push-token: ${{ secrets.BOT_TOKEN }}
    github-token: ${{ secrets.BOT_TOKEN != '' && secrets.BOT_TOKEN || secrets.GITHUB_TOKEN }}
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `paths` | コミット対象ファイルのパス（スペース区切り、複数可） | （必須） |
| `commit-subject` | コミットメッセージの1行目（subject） | （必須） |
| `commit-body` | コミットメッセージの本文 | `""` |
| `pr-title` / `pr-body` | フォールバック時に作成するPRのタイトル・本文 | `commit-subject` / `commit-body` |
| `branch-prefix` | フォールバック時に作成する新ブランチ名のprefix | `chore/commit-via-pr` |
| `base-branch` | コミット対象のブランチ | 現在のref |
| `push-token` | 直接pushに使うトークン。未指定の場合は直接pushを試みず常にPRフォールバックを使う | `""` |
| `github-token` | PR作成・squash merge・ブランチ削除に使うトークン | （必須） |

フォールバックのPRが、必須チェックの完了待ち（405）のまま、マージのリトライ上限に達しても、失敗にしない。警告とJob Summaryを出して終了する。PRは残り、参照側のCIの自動マージが、チェックの通過後にマージする（[#1500](https://github.com/bamiyanapp/dev-standards/issues/1500)）。件名にCIスキップ指定を付けないこと。付けると、必須チェックが付かず、PRがマージできない（[#1512](https://github.com/bamiyanapp/dev-standards/issues/1512)）。

対象ブランチへのpushで後続workflowをトリガーする必要がある場合、`push-token`には`secrets.GITHUB_TOKEN`ではなく`secrets.BOT_TOKEN`等を渡すこと。`GITHUB_TOKEN`によるpushは新たなworkflow実行を作らないためである。


## `.github/actions/generate-dev-standards-version-doc`（複合action）

参照側リポジトリが採用中のdev-standardsバージョンをREADME等へ表示する（issue #1197）。`.github/workflows/*.yml`内の`uses: bamiyanapp/dev-standards/...@vX.Y.Z`参照を走査し、対象Markdownファイル内のマーカー間へ書き込む。karuta issue #1898/#1899の実装を一般化したもの。

対象Markdownファイルへ、事前に以下のマーカー2行を含めておく必要がある。

```markdown
<!-- dev-standards-version:start -->
<!-- dev-standards-version:end -->
```

```yaml
- name: 採用中のdev-standardsバージョンをREADMEへ表示する
  uses: bamiyanapp/dev-standards/.github/actions/generate-dev-standards-version-doc@v1.0.0
```

| 入力 | 説明 | デフォルト |
|---|---|---|
| `markdown-path` | 更新対象のMarkdownファイルパス（リポジトリルート相対） | `README.md` |
| `workflows-dir` | dev-standards参照を走査するworkflowsディレクトリ（リポジトリルート相対） | `.github/workflows` |

workflowファイル間でバージョンが混在する場合（更新漏れ）は、特定のバージョンに丸めず不一致の旨を明示する。本actionは対象ファイルを書き換えるだけでコミットは行わないため、呼び出し元が`commit-via-pr`等でコミットする必要がある。
