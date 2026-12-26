# CI/CD Pipeline Specification 過去経緯（3 / 3）

## `run-name`にイベント種別を明示するようになった経緯

既定のrun-name（ワークフロー名のみ、または`workflow_run`トリガー時はトリガー元のコミットSHA）はGitHub ActionsのRun一覧上で実行内容が分からない。特にスマートフォンのブラウザでActionsタブを確認する運用（CLAUDE.md「開発環境の制約（スマホオンリー）」参照）を考える。この運用では、どの変更に対応するCD実行かひと目で判別できない問題があった（[bamiyanapp/uchi-stock#337](https://github.com/bamiyanapp/uchi-stock/issues/337)）。


## `BOT_TOKEN`直接pushのbypass問題の実機検証経緯

まず`BOT_TOKEN`で`base_branch`へ直接pushを試みる。参照側リポジトリが`base_branch`にブランチ保護ルールを設定している場合を考える。GitHub Rulesets等である。「Changes must be made through a pull request」という設定である。この場合、直接pushは`GH013: Repository rule violations`で拒否される。karuta実機検証で複数パターンを確認した。Rulesetのbypass listへRepository adminロールを追加した。`BOT_TOKEN`をclassic PATへ差し替えた。全スコープで、対象アカウントはRepository adminである。それでも解消しなかった。一方、同アカウントでのGitHub Web UI直接コミットは成功した。そのため、Ruleset側のbypass設定自体は機能している。GitHub Actions経由の生のgit pushでは、bypass actorsが正しく評価されなかった。HTTPS smart protocolの場合である。実機で確認された挙動である。


## semantic-releaseを`base_branch`へのpush後に実行する方式への変更経緯

以前は PR の作業ブランチ上でマージ前に `semantic-release` を実行する方式だった。しかし、`pull_request` イベントでは事情が異なる。GitHub Actions が自動設定する `GITHUB_REF`/`GITHUB_REF_NAME` は固定されている。値は `refs/pull/<PR番号>/merge` である。ワークフローYAMLの `env:` では上書きできない（GitHub Actionsの予約変数のため）。そのため、semantic-release のブランチ判定は常に `refs/pull/<PR番号>/merge` を見てしまう。「対象ブランチと一致しないため公開しない」と判定される。新バージョンが一切発行されない状態になっていた。各ジョブ自体は成功扱いになるため、発覚しにくい。
