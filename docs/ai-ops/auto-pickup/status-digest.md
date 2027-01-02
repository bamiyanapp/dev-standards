# 状況の要約（固定のイシューへ、1日1回）

新しいセッションが、状態を調べ直さずに済むように、状況を1枚にまとめる（[#2542](https://github.com/bamiyanapp/dev-standards/issues/2542)）。
スマホで全体を見るときにも使う。Claudeは呼ばない。集計は、ルールだけである。
実装は、`scripts/status-digest.js` にある。参照側は、複合action `.github/actions/status-digest` から使う。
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

- バッチの結果は、そのリポジトリに無いworkflowを、表から除く
- 手動マージ待ちは、PRのコメントの目印 `auto-merge-manual-review` で判定する
- 各一覧は30件で切る。超える分は「他 N 件」と書く

## 実行の記録だけに出すもの

軽量LLMへ回せる候補の一覧は、イシューの本文ではなく、実行の記録（Job Summary）に出す（[#2680](https://github.com/bamiyanapp/dev-standards/issues/2680)）。
区分と使い方は、[`local-llm-issues.md`](../cost-model/local-llm-issues.md)にある。
この一覧は dev-standards 向けである。参照側で使う action では、既定で出さない。

## 安全の設計

- 本文に `@` から始まる語を書かない。題名の `@` は取り除く（メンションと、`@claude` の起動を避ける）
- dev-standards の権限は `issues: write`・`pull-requests: read`・`actions: read`・`contents: read` だけである。秘密情報は使わない

## 参照側で使う

参照側は、次の workflow を足す（[#2586](https://github.com/bamiyanapp/dev-standards/issues/2586)）。
`vX.Y.Z` は、この action を含むリリースのタグへ置き換える。
checkout と setup-node は、要らない。

```yaml
# .github/workflows/status-digest.yml
name: status-digest

on:
  schedule:
    - cron: "23 21 * * *" # 日本時間の6時23分
  workflow_dispatch:

permissions: {}

concurrency:
  group: status-digest
  cancel-in-progress: false

jobs:
  digest:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      issues: write # 固定のイシューとラベルの作成・書き換え
      pull-requests: read # 開いているPR
      actions: read # 直近24時間の実行の結果
      checks: read # PRのCIの状態（非公開リポジトリで要る）
    steps:
      - uses: bamiyanapp/dev-standards/.github/actions/status-digest@vX.Y.Z
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

### 入力

| 入力 | 必須 | 既定値 | 内容 |
|---|---|---|---|
| `github-token` | はい | なし | 集計と書き換えに使うトークン |
| `label` | いいえ | `status-digest` | 固定のイシューのラベル名（カンマは使えない） |
| `workflows` | いいえ | `claude-pickup`・`claude-pr-watch`・`local-llm-on-label` | 結果を数えるworkflowの `.yml` ファイル名（カンマか空白で区切る） |
| `local-llm-report` | いいえ | `false` | `true` なら軽量LLMの候補を出す。先に `actions/checkout` と `contents: read` が要る |

### 固定のイシューの作り方

作業は要らない。最初の実行が、ラベル `status-digest` と固定のイシューを作る。
追加したら、Actionsの画面で `status-digest` を手動実行（Run workflow）して確かめる。

既存のイシューを使いたい場合は、そのイシューへラベル `status-digest` を付ける。
本文は、次の実行ですべて書き換わる。残したい内容があるイシューは、使わない。

## 範囲

dev-standards 自身の `.github/workflows/status-digest.yml` は、スクリプトを直接実行する。action への切り替えは、まだしていない。
参照側への追加は、参照側ごとの取り込みのイシューで行う。
