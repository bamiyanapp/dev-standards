# CI/CD Pipeline Specification（共通）（15 / 20）

## 4. リリース運用
- **リリース条件**: `release` job実行時点の `base_branch` を対象に `semantic-release` を実行する。その結果、前回リリース以降にリリース対象のコミット（`feat`/`fix` 等）が含まれる場合にのみバージョンが発行される。`schedule`トリガーの場合、直前の実行区間に複数のmergeが積み重なっていても、その時点の`base_branch`の最新状態を対象に1回だけ実行される。区間内の各commitを個別にリリースするわけではない。
- **リリースの手順**:
  1. 通常どおり PR を作成する。
  2. CI（テスト）成功後、`merge` job が `base_branch` へ squash merge する。
  3. CD ワークフローが起動する（`push`トリガーの場合はその都度、`schedule`トリガーの場合は次回のscheduled runで）。`release` job が `base_branch` 上で `semantic-release` を実行してバージョンを計算する。`CHANGELOG.md`・`package.json` 等をローカルにコミットする。`git tag` によるタグ作成は semantic-release コア本体がこのコミット・push の後工程で行う。そのため、この時点ではまだ作成されていない。
  4. `base_branch` が「変更は必ずPR経由」のリポジトリルールで保護されている場合、上記コミットの `base_branch` への直接pushは拒否される（想定内の失敗として扱う）。この場合 `git push` 失敗によって `semantic-release` プロセス自体が異常終了するため、タグは一度も作成されない。そのためタグ名はコミット済みの `package.json` に書き込まれたバージョンから導出する（`v<package.jsonのversion>`）。`release` job はローカルに作成済みのコミットを新しいブランチへpushする。`base_branch` へのPRを作成してAPI経由でsquash mergeする。これにより「PR経由の変更」としてリポジトリルールを満たしたうえで反映する。タグはこの方法で導出した名前でsquash後のコミットへ新規に打つ。GitHub Releaseは`CHANGELOG.md`の該当バージョン節から作成する。`@semantic-release/github`のpublishステップは`semantic-release`プロセスの異常終了により実行されないためである。
  5. リリースPRの作成は参照側リポジトリの通常のCIワークフローも起動する（`pull_request`イベントであるため）。`release` jobはCIの完了を待たずに即座にマージを試みる。そのため、リリースPR自体に対する`merge` jobの自動マージ処理と競合しうる。後勝ち（`release` job側が先にマージすることが多い）で無害に失敗するのみで実害はない。

<!-- jscpd:ignore-start -->
<details>
<summary>リリース手順のフロー（mermaid図）</summary>

```mermaid
flowchart TD
    PR[1. 通常どおりPRを作成] --> CI[2. CI成功後<br/>merge jobがsquash merge]
    CI --> CD[3. CDワークフロー起動<br/>semantic-releaseがバージョン計算<br/>CHANGELOG.md・package.jsonをコミット]
    CD --> Protected{4. base_branchが<br/>PR必須で保護されているか}

    Protected -->|保護なし| DirectPush[base_branchへ直接push成功<br/>semantic-releaseがタグを作成]
    DirectPush --> GHRelease[GitHub Releaseを作成]

    Protected -->|保護あり| PushFail[直接push失敗<br/>semantic-releaseが異常終了]
    PushFail --> DeriveTag[package.jsonのversionから<br/>タグ名を導出]
    DeriveTag --> NewBranch[新しいブランチへpushし<br/>base_branchへのPRを作成]
    NewBranch --> ApiMerge[5. API経由でsquash merge<br/>通常のCIも並行して起動]
    ApiMerge --> TagPush[squash後のコミットへ<br/>導出したタグ名で新規に打つ]
    TagPush --> GHRelease
```

</details>
<!-- jscpd:ignore-end -->

![リリース手順のフロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/cicd-pipeline-specification-15.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

- **なぜ `base_branch` へのpush後に実行するのか**: `pull_request` イベントには注意点がある。GitHub Actions が自動設定する `GITHUB_REF`/`GITHUB_REF_NAME` が固定される。固定される値は `refs/pull/<PR番号>/merge` である。ワークフローYAMLの `env:` では上書きできない（GitHub Actionsの予約変数のため）。`base_branch` への実際のpushイベント、または`base_branch`を対象とした`schedule`イベント上で実行すれば解決する。この場合、`GITHUB_REF` は素直に `refs/heads/<base_branch>` になる。`schedule`イベントもpushと同様にデフォルトブランチのrefで実行されるため、同じ解決になる。この方式に変更した経緯は[過去経緯](../../test-quality/cicd-pipeline-specification-history/README.md#semantic-releaseをbase_branchへのpush後に実行する方式への変更経緯)を参照する。ただし `base_branch` がPR必須のリポジトリルールで保護されている場合は上記4のフォールバックが必要になる。
