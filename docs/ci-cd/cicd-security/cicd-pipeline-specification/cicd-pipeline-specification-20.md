# CI/CD Pipeline Specification（共通）（20 / 20）

## 3. リポジトリ単位のモード設定（重要）

インストール後、[Mend ダッシュボード](https://developer.mend.io) の対象リポジトリ設定で、動作モードが以下になっていることを確認する。

- ✅ **自動化された PR（Automated PRs）**
- ❌ **サイレントモード（Silent）** ← このモードのままだと、更新を検知してもスキャン結果がログに残るだけで **PR・Issue は一切作成されない**

「設定ファイルが必要です」の項目は、リポジトリに既に `renovate.json` を用意しているためそのままでよい（オンボーディング PR の作成は不要）。


## 4. 動作確認

GitHub 上で以下を確認する。

- 対象リポジトリに `renovate[bot]`（`author:app/renovate`）による PR・Issue（Dependency Dashboard 含む）が作成されているか
- 未作成の場合は、モード設定（上記3）または Organization/Repository access（上記2）を再確認する


## 5. 承認・マージについて

安全な更新は、CIの成功後に、Renovateが承認なしでマージする。メジャー更新は、人が承認する。Claude Codeは、どのPRも承認・マージしてはならない。
対象の範囲・待ち日数・限界・止め方は、[`renovate-automerge.md`](../renovate-automerge.md)を参照する。


## 6. reusable workflow参照のバージョン固定

`reusable-ci.yml` / `reusable-cd.yml` は上記の `git-submodules` 経由の固定運用とは別の参照経路も持つ。参照側の `ci.yml` / `cd.yml` から直接参照される。
形式は `uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@<ref>` である。この `<ref>` を `main`（ブランチ）にしたままだと問題がある。
dev-standards の `main` への変更が全参照側リポジトリの CI/CD に **即時・無告知** で反映されてしまう（意図しない破壊、事前検証不能）。

dev-standards 自身も本ファイルが定める CD ワークフローを使う。具体的には`.releaserc.cjs` + `.github/workflows/cd.yml`で、`reusable-cd.yml` を dogfooding で呼び出す構成である。
semantic-release による `vX.Y.Z` 形式のタグを発行する。参照側リポジトリは `<ref>` にこのタグを指定し、ブランチ（`@main`）を使わない。

```yaml
uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@vX.Y.Z
with:
  self_ref: vX.Y.Z # 任意入力だが推奨。上記のrefと同じ値にする（issue #1261で必須から任意へ変更）
```

`self_ref`は任意入力（`required: false`、デフォルト`""`）である。省略してもCI全体は起動する。カバレッジ閾値チェック等のオプション機能のみが`::warning::`付きでスキップされる（対象機能の一覧は参照先ドキュメントを参照）。

詳細は[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)「`reusable-ci.yml`」を参照する。

タグ更新の検知には Renovate の `github-actions` マネージャーを使う。`config:recommended`（上記1の `renovate.json` が既に `extends` している）には`github-actions` マネージャーが標準で含まれている。そのため、`git-submodules` のような追加の明示的な有効化は不要である。参照側リポジトリの `renovate.json` に変更を加えなくても、`uses: ...@vX.Y.Z` 形式の参照を Renovate が自動的に検知する。新しいタグが発行されるたびに更新 PR を作成する。

このタグ更新 PR も通常の PR・Renovate submodule 更新 PR と同様、Claude Code が承認・マージしてはならない（上記5と同じ運用）。

共有プリセットを継承すると、submodule・ワークフロータグ・`self_ref`は、1つのRenovate PRで更新される。
条件と移行手順は、[dev-standardsの参照を1つのPRにまとめる](../renovate-adoption-lessons/renovate-adoption-lessons-04.md)を参照する。
