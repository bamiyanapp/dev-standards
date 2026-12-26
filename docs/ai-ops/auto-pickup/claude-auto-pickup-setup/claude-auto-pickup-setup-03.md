# 自動着手の導入手順と運用（スマホで完結）（3 / 5）

### 自動マージの許可リストを使う参照側

`ci.yml`に`auto_merge_allowed_authors`を書いている参照側では、`claude[bot]`を足す。足さないと、バッチのPRが、自動マージされない（[#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)）。書き方の例は、[自動マージの判定](../../automerge/auto-merge-decision/README.md#設定)の「設定」にある。

- 書いていない参照側では、作成者で止めないため、対応は要らない
- `claude[bot]`は、`@claude`への依頼で作ったPRの作成者でもある。足すと、そのPRも、自動マージの対象になる
- `risk: high`ラベルや、workflow・インフラなどの変更は、足しても、人の確認が残る（[自動マージの判定](../../automerge/auto-merge-decision/README.md)）
- 認証・認可の変更も、既定で人の確認が残る。ただし、名前によっては当たらない（[対象のパス](../../automerge/auto-merge-decision/README.md#人の確認を残す変更)）。当たらない実装は、足す前に、`auto_merge_manual_review_paths`で指定する


## 5. 動作確認

1. 試験用のイシューを作る。完了条件に、「1文を足す」など、小さな作業を書く
2. 本文を、`@claude`で始まるコメントにして、返事が付くかを見る
3. 別のイシューに、ラベル`ready-for-auto`を付ける
4. 数秒後に、「自動で着手しました」とコメントが付く。数分後に、PRができる

実行の様子は、ActionsタブのClaude Pickupで見られる。
動かないときは、末尾の表を見る。


## 6. 日々の運用

イシューの準備は、次のとおりにする。

- 完了条件を、チェックリストで書く。曖昧なまま、ラベルを付けない
- 判断が要る点は、先に決めて、本文に書く
- workflowを変えるイシューは、差分をパッチで残す依頼を書く。書き方は、[`claude-auto-pickup-workflow-issues.md`](../claude-auto-pickup-workflow-issues.md)を参照する
- インフラや認証を変えるイシューは、向かない
- 順番がある作業は、本文の行の先頭に`依存: #N`と書く。#Nが開いている間は、ラベルを付けても、着手しない（待機のコメントが付く）
- 準備が終わってから、ラベルを付ける。途中のイシューには、付けない

動きは、次のとおりである。

- 上限は、リポジトリごとに、1日100件・同時に1件である。超えた分は、待機する
- 1件が終わると、次の待機分が、自動で拾われる（連鎖）。呼び出し側の権限に`actions: write`を足し、`ci.yml`の`post_merge_workflows`に`claude-repick.yml`を書く。詳しくは、[`claude-auto-pickup.md`](../claude-auto-pickup/README.md)の「次のイシューへ進む」を参照する
- 待機した分は、重要度の高い順に、毎時、1件ずつ拾い直される
- 作られたPRは、CIを通る。失敗したら、別の作業が、2回まで直す（[仕組み](../claude-pr-watch.md)）。承認とマージは、Claudeがしない
- `needs-human`が付いたら、イシューのコメントを読む。答えたら、`needs-human`を外し、`ready-for-auto`を付け直す
- 直す箇所が無かったときも、`needs-human`が付く。実績を確かめて、イシューを閉じる（[読み方](../claude-auto-pickup/README.md#直す箇所が無かったとき)）

止めたいときは、ラベルを外す。作業中なら、Actionsの実行を、キャンセルする。


### 進み具合の見方（スマホ）

| 見る場所 | 分かること |
| --- | --- |
| イシュー一覧を、ラベル`auto-running`で絞る | いま作業中のイシュー |
| イシュー一覧を、ラベル`needs-human`で絞る | 人の返事や確認を待っているイシュー |
| イシューのコメント「自動で着手しました」のリンク | その1件の実行の画面 |
| 同じコメントの「作業の日時」 | 着手・PR作成・2回目以降のコミットの日時（[仕組み](../claude-timeline.md)。#2185のパッチの適用後） |
| イシューの、Claudeのコメントのチェックリスト | どこまで進んだか |
| Actionsタブの`Claude Pickup`・`Claude Repick` | 着手と拾い直しの履歴。動かなかった理由は、各実行のSummaryに残る |
