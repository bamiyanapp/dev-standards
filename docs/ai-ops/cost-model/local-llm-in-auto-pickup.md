# 自動着手の中の、軽量LLMの流れ（#2565）

[費用とモデルの選定](README.md)の、軽量LLMの入口である。
自動着手（`ready-for-auto`）の中で、一部のイシューだけを、先に軽量LLM（ローカルLLM）へ回す仕組みの、全体の流れを書く。
詳細は、各文書へリンクで案内する。ここには、概要だけを置く。

## 位置づけ

- ラベルの全体は、[ラベルの入口](../auto-pickup/labels.md)にある

- 軽量LLMは、Claudeの代わりではない。Claudeの前に、小さな定型の作業だけを、先に試す
- 回すかどうかは、ラベル `local-llm-ok` で決まる。付けるのは人で、付ける前に、イシュー本文を読んで確かめる
- `local-llm-ok` と `ready-for-auto` は、別のラベルである。軽量LLMが失敗したときだけ、`ready-for-auto` が付く
- 対象は、1〜2ファイルで完結し、テストで機械判定できる定型タスクに限る（文言修正・lint修正・テスト期待値の更新など）

## 流れ

1. 協業モードで、条件を満たしたイシューに、`local-llm-ok` を付ける。ラベルを付けられるのは、書き込み権限のある人だけである
2. ラベルを付けた時点で、`local-llm-on-label.yml` が起動し、そのイシュー1件を、軽量LLMで動かす
3. 軽量LLMが、変更を作る。検査（テスト・対象外ファイルの拒否・秘密情報の拒否）を通ったものだけを、成功とする
4. 成功したら、PR（ブランチ `local-llm/issue-<番号>`）を出す。PRには、ラベル `local-llm-pr` が付き、本文に「内容は、人が読んで確かめていない」と書く
5. PRのCIが失敗したら、軽量LLMが、失敗のログを足して、10回まで直す
6. 3で成功しなかったときは、イシューに引き継ぎデータをコメントし、`ready-for-auto` を付ける。通常の着手のバッチが、拾う
7. 5で直せなかったとき（10回に達した・同じ失敗が3回続いた・検査を通る直しを作れなかった）は、PRにラベル `claude-watch` を付け、失敗したCIを再実行する。`claude-pr-watch` が、Claudeに直させる
8. 実行が途中で止まったとき（成功以外で終わったとき）は、イシューに、結果と実行のURLをコメントする

## 順序

- 軽量LLMが先に動き、Claudeは、失敗した件だけを受け取る。ラベルを付けると、すぐに軽量LLMが動くため、順序は、これで成り立つ
- 運転モード「自動開発」のセッションは、`local-llm-ok` が付いていて、軽量LLMの結果が出ていないイシューを、拾わない
- 通常の着手（`ready-for-auto`）は、重要度ラベルの高い順に拾う。同じ重要度なら、更新日時が新しい順である（#2539）
- `needs-human` が付いたイシューには、引き継ぎを渡さない

## 詳細

- [`local-llm-issues.md`](local-llm-issues.md): ラベル `local-llm-ok` の意味、付ける条件、本文の書き方、進み具合の見方
- [`local-llm-shadow.md`](local-llm-shadow.md): 仕組み（カスケード方式）、対象外と変更禁止、モデルと上限、指標
- [`local-llm-runner.md`](local-llm-runner.md): 実行器の1件ごとの流れと、Claudeへの引き継ぎデータ
- [`local-llm-ci-repair.md`](local-llm-ci-repair.md): PRのCIが失敗したときの、10回までの自動修復と、Claudeへ渡す条件
- [`claude-pr-watch.md`](../auto-pickup/claude-pr-watch.md): Claudeへ渡したあと、PRのCIを見届けて直す仕組み
- [`claude-auto-pickup-architecture.md`](../auto-pickup/claude-auto-pickup-architecture.md): 自動着手の全体の構成とラベルの状態遷移
- [`operation-modes`](../../../.claude/skills/operation-modes/SKILL.md) Skill: 運転モードと、着手の順序
