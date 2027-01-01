# 状況の要約（固定のイシューへ、1日1回）

新しいセッションが、状態を調べ直さずに済むように、状況を1枚にまとめる（[#2542](https://github.com/bamiyanapp/dev-standards/issues/2542)）。
スマホで全体を見るときにも使う。Claudeは呼ばない。集計は、ルールだけである。
実装は、`.github/workflows/status-digest.yml` と `scripts/status-digest.js` にある。
Claudeのトークンを減らす案の一覧（案F）は、[`token-reduction-ideas.md`](../cost-model/token-reduction-ideas.md)にある。

## 書き込む先

- ラベル `status-digest` が付いた、開いているイシュー1つ。無ければ、自動で作る
- 毎回、本文だけを書き換える。コメントは足さない
- 更新時刻の行を除いて前回と同じなら、書き換えない（通知と履歴を増やさない）
- 毎日、日本時間の6時23分に動く。手動実行（`workflow_dispatch`）もできる

## 載せる内容

| 区分 | 中身 |
|---|---|
| 開いているPR | 番号・題名・CIの状態・手動マージ待ちか・更新時刻 |
| 止まっているもの | ラベル `auto-breaker`（手動停止）・`auto-running`（作業中）のイシュー |
| 利用者の返事待ち | ラベル `needs-human`・`provisional` のイシュー |
| 自動着手の候補の数 | `ready-for-auto`・`local-llm-ok` の件数（重要度別） |
| 直近24時間のバッチの結果 | `claude-pickup`・`claude-pr-watch`・`local-llm-on-label` の成功・失敗・実行中・その他 |

- 手動マージ待ちは、PRのコメントの目印 `auto-merge-manual-review` で判定する
- 各一覧は30件で切る。超える分は「他 N 件」と書く

## 実行の記録だけに出すもの

軽量LLMへ回せる候補の一覧は、イシューの本文ではなく、実行の記録（Job Summary）に出す（[#2680](https://github.com/bamiyanapp/dev-standards/issues/2680)）。
区分と使い方は、[`local-llm-issues.md`](../cost-model/local-llm-issues.md)にある。

## 安全の設計

- 本文に `@` から始まる語を書かない。題名の `@` は取り除く（メンションと、`@claude` の起動を避ける）
- 権限は `issues: write`・`pull-requests: read`・`actions: read`・`contents: read` だけである。秘密情報は使わない

## 範囲

まず dev-standards だけである。効果を見てから、取り込みのイシューで参照側へ広げる。
