---
name: commit
description: コミットを作成する際の前提条件と必須項目を確認するスキル。
---
# Commit

## コミット前提

- verifier成功
- コミット対象（`git status`・ステージ済み差分）に、今回の変更と無関係で、かつコードから参照されないファイル（バイナリ、一時ファイル等）が含まれていないかを確認する。意図的にリポジトリへ追加する資産ファイルである場合を除き、該当するファイルはコミットから除外する
- ステージ済み差分に実在の個人情報（氏名・生年月日・住所・電話番号・学校名・勤務先・医療情報等）がハードコードされていないか確認する。個人情報を扱うプロダクトの詳細な原則は[`docs/privacy-ops/public-repo-no-pii-pattern.md`](https://github.com/bamiyanapp/dev-standards/blob/main/docs/privacy-ops/public-repo-no-pii-pattern.md)を参照。個人情報を削除・汎用化する変更の場合、コミットメッセージ本文に削除対象の実際の値そのものを書かない（カテゴリ・件数のみにとどめる。同文書参照）

コミットメッセージ作成前に、git-conventions Skillを必ず実行する。

bodyには必ず`設計:`・`影響:`・`テスト:`を含める。

コミット後、`npx commitlint --from HEAD~1`で件名の長さ等を確認する。

件名は100文字以下にする。超えていたら、push前なら`git commit --amend`で直す。
`awk`の`length`は環境により文字数ではなくバイト数を数える。日本語の件名では使わない。

## 参照ドキュメント

- [`docs/privacy-ops/public-repo-no-pii-pattern.md`](https://github.com/bamiyanapp/dev-standards/blob/main/docs/privacy-ops/public-repo-no-pii-pattern.md): 公開リポジトリに個人情報を持ち込まないパターン
