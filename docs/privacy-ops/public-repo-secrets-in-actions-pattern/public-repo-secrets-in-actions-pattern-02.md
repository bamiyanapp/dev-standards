# 公開リポジトリのGitHub Actionsで秘密情報を露出させないパターン（2 / 3）

## 外部 API を呼ぶスクリプトのログの書き方

`::add-mask::`が伏せるのは、登録した値だけである。GitHub Secretsの値は、自動で登録される。**APIの応答に含まれる値は、登録されないため、伏せられずにそのままログへ出る**（[#1959](https://github.com/bamiyanapp/dev-standards/issues/1959)）。書き方で防ぐ。

- ログに出すのは、**メソッド・パス・HTTPステータス**だけにする
- パスにIDやトークンが入るときは、`/users/:id`のように置き換えて出す
- 成功の応答の本文は、出さない。識別子やトークンが入ることがある
- 失敗したときだけ、応答の本文の**先頭300文字**を出す。24文字以上の英数字の連なりは、`***`に置き換える
- 置き換えは、300文字に切る**前**に行う。先に切ると、境目で短くなった値が24文字に届かず、残る

```js
// 悪い例: 応答の本文を、そのまま出す
console.log(await res.text());

// 良い例: 状態だけを出し、失敗したときだけ、伏せた本文を付ける
function describeResponse(method, path, res, text) {
  const head = `${method} ${path} -> HTTP ${res.status}`;
  if (res.ok) return head;
  return `${head} ${text.replace(/[A-Za-z0-9._/+=-]{24,}/g, "***").slice(0, 300)}`;
}
console.log(describeResponse("GET", "/v1/profile", res, await res.text()));
```


## 実行ログの点検（`reusable-actions-log-scan.yml`）

コードを読むだけでは、応答の値がログに出ていることに気づきにくい。直したあとの確認にも、実際のログが要る。`reusable-actions-log-scan.yml`は、実行ログを読み、値の形（トークン・APIキー・JWT・LINEのID等）を探す。

- 調べるのは、ワークフローごとの、直近の成功した実行である。本数は入力で選ぶ
- Job Summaryに出すのは、件数・ワークフロー名・ジョブ名・値の形の種類・行番号だけである。**一致した値は、出さない**
- 値の形の一覧は、`scripts/secret-value-patterns.js`の1か所に置く。足すときは、ここだけを変える

### 導入の手順と入力

呼び出し側は、手動実行（`workflow_dispatch`）のworkflowを用意する。GitHubのWeb画面・モバイルアプリから実行でき、結果はJob Summaryに出る。

```yaml
name: Actions Log Scan
on:
  workflow_dispatch:
    inputs:
      runs_per_workflow:
        description: "ワークフローごとに調べる、直近の成功した実行の本数（1〜5）"
        type: string
        default: "1"
permissions: {}
jobs:
  scan:
    permissions:
      actions: read
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-actions-log-scan.yml@vX.Y.Z
    with:
      self_ref: vX.Y.Z
      runs_per_workflow: ${{ inputs.runs_per_workflow }}
```

**呼び出し元のジョブには、`actions: read`を渡す**。無いと、`startup_failure`になる。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | `uses:`行のrefと同じ値（必須） | （必須） |
| `runs_per_workflow` | ワークフローごとに調べる、直近の成功した実行の本数（1〜5の文字列） | `"1"` |

ログを1件も読めなかったときは、ジョブを失敗にする。「一致なし」と「確認できなかった」を、区別するためである。一部だけ読めなかったときは、そのジョブと理由をJob Summaryに出す。

### 結果の読み方と限界

- **一致があっても、ジョブは失敗にしない**。形だけの検索のため、長い識別子等の誤検知がある。リンク先のログの行を見て判断する
- 本物の秘密情報であれば、先に失効・再発行する。手順は、上の「既に平文表示してしまった秘密情報への対応」に従う
- **一致が0件でも、露出が無いことの証明にはならない**。次のものは、見つからない
  - 小文字と数字だけの値（16進のトークン等）、24文字未満の値、記号で細かく区切られた値
  - 失敗した実行のログと、保存期間が過ぎたログ
  - Job Summaryへ直接書いた内容（APIで取得できない）


## `workflow_dispatch`＋Job Summaryパターン自体は禁止ではない

[`sandboxed-agent-production-data-pattern.md`](../../ci-cd/test-quality/sandboxed-agent-production-data-pattern.md)が提供する設計がある。「調査・修正ロジックをコード化しGitHub Actions側に委ねる」という設計であり、引き続き有効である。非機密情報（DynamoDBの調査結果、処理件数、成否等）をJob Summaryへ出力すること自体に問題はない。**出力する値が秘密情報かどうかを都度判断し、秘密情報であれば本書の安全なパターンへ切り替える**、という使い分けが要点である。
