# 定期の健康チェックを作るパターン

定期実行のworkflowで本番の状態を確かめ、異常をIssueで知らせる型である。健康チェック自体が壊れて「異常なし」と言い続ける事故を防ぐ（[#1948](https://github.com/bamiyanapp/dev-standards/issues/1948)）。

CloudWatch AlarmからSNSで知らせる仕組みは、[`ops-monitoring-pattern.md`](ops-monitoring-pattern/README.md)にある。本書は、その外側に置く安全網を扱う。1日1回の確認では、発生してすぐ復旧した異常は見えない。SNSの通知の代わりにはならない。

デプロイ直後の確認は、別の仕組みである。[`post-deploy-smoke-test-pattern.md`](../../ci-cd/cicd-security/post-deploy-smoke-test-pattern.md)を参照する。

## 守ること

| 項目 | 防ぐこと |
| --- | --- |
| 1. 確かめた全アラームの名前と状態を出す | 何を確かめたかが分からない「異常なし」 |
| 2. 0件と取得の失敗を、異常にする | 対象が空のまま、成功し続けること |
| 3. 疑似の異常で、通知の経路を試す | 本番の異常で、初めて通知の不達に気づくこと |

## 1. 確かめた全アラームの名前と状態を出す

「異常なし」だけでは、次の状態と健全な状態を見分けられない。

- アラームを読む権限が足りない
- アラーム名の接頭辞が、実際の名前と合っていない
- リージョンが違う

ログとJob Summaryの両方に、件数と、全件の名前・状態を出す。Job Summaryは、スマートフォンのブラウザで読める。

公開リポジトリでは、出す項目を名前と状態に絞る。`describe-alarms`の応答には、アカウントIDを含むARNが入っている。詳細は[`public-repo-secrets-in-actions-pattern.md`](../../privacy-ops/public-repo-secrets-in-actions-pattern/README.md)を参照する。

## 2. 0件と取得の失敗を、異常にする

- アラームが1件も見つからないときは、異常として知らせる
- 取得に失敗したときも、異常として知らせる。警告をログに出すだけでは、誰も気づかない
- 一部のアラームだけが消えた場合は、この判定では分からない。1の一覧と件数で確かめる

### 判定の例

```js
// scripts/check-alarms.mjs
import { appendFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// alarmsは、describe-alarmsのMetricAlarms。取得に失敗したときは、nullを渡す
export function judgeAlarms(alarms) {
  if (!Array.isArray(alarms)) {
    return { summary: "アラームを取得できない", problems: ["アラームを取得できない。権限とリージョンを確かめる"] };
  }
  const list = alarms.map((a) => `- ${a.AlarmName}: ${a.StateValue}`);
  const summary = [`確かめたアラーム: ${alarms.length}件`, "", ...list].join("\n");
  if (alarms.length === 0) {
    return { summary, problems: ["アラームが1件も見つからない。名前の接頭辞とリージョンを確かめる"] };
  }
  const firing = alarms.filter((a) => a.StateValue === "ALARM");
  return { summary, problems: firing.map((a) => `アラームが発生している: ${a.AlarmName}`) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { summary, problems } = judgeAlarms(JSON.parse(readFileSync(process.argv[2], "utf8")));
  console.log(summary);
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  const body = problems.map((p) => `- ${p}`).join("\n");
  appendFileSync(process.env.GITHUB_OUTPUT, `has_findings=${problems.length > 0}\nbody<<EOF\n${body}\nEOF\n`);
}
```

## 3. 疑似の異常で、通知の経路を試す

`workflow_dispatch`に、真偽値の入力`simulate`を用意する。オンで実行すると、テスト用のIssueを起こし、すぐに閉じる。GitHubの画面から実行できるため、開催や公開の前に、スマートフォンだけで通知が届くことを確かめられる。

- 本物の確認とは、jobを分ける。疑似の異常が、本物の異常のIssueに混ざらない
- 件名に「テスト」と「対応は不要」を入れる。通知だけを見た人が、慌てずに済む
- 通知を受け取る人は、対象のリポジトリの通知を有効にしておく

`simulate`で分かるのは、Issueの通知が届くことだけである。異常を検知できることは、導入時に別に確かめる。`aws cloudwatch set-alarm-state`で、アラームを一時的に`ALARM`にして、健康チェックを動かす。このとき、アラームに設定したSNSの通知も届く。状態は、次の評価で元に戻る。

## workflowの例

Issueの作成・更新・クローズには、`tracking-issue-sync`複合actionを使う。異常が続く間は1つのIssueを更新し、解消すると自動で閉じる。

```yaml
on:
  schedule:
    - cron: "23 22 * * *" # 日本時間の朝7時台
  workflow_dispatch:
    inputs:
      simulate:
        description: 通知の経路を試す（テスト用のIssueを起こし、すぐ閉じる）
        type: boolean
        default: false

permissions:
  contents: read
  issues: write

jobs:
  simulate:
    if: ${{ inputs.simulate }}
    runs-on: ubuntu-latest
    steps:
      - env:
          GH_TOKEN: ${{ github.token }}
          GH_REPO: ${{ github.repository }}
        run: |
          url=$(gh issue create --title "（テスト）通知の経路の確認。対応は不要" --body "疑似の異常である。自動で閉じる。")
          gh issue close "$url" --comment "確認用のため、自動で閉じた。"
          echo "テスト用のIssue: $url" >> "$GITHUB_STEP_SUMMARY"

  check:
    if: ${{ !inputs.simulate }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      # ここでAWSの認証を行う。cloudwatch:DescribeAlarmsの権限が要る
      - id: check
        env:
          ALARM_PREFIX: my-app-prod-
        run: |
          if ! aws cloudwatch describe-alarms --alarm-name-prefix "$ALARM_PREFIX" \
            --query MetricAlarms --output json > alarms.json; then
            echo null > alarms.json
          fi
          node scripts/check-alarms.mjs alarms.json
      - uses: bamiyanapp/dev-standards/.github/actions/tracking-issue-sync@vX.Y.Z
        with:
          title: "運用の異常を検知した（健康チェック）"
          has-findings: ${{ steps.check.outputs.has_findings }}
          body: ${{ steps.check.outputs.body }}
          labels: '["bug","priority: high"]'
          github-token: ${{ github.token }}
```

AWSの認証は、[`aws-oidc-deploy-pattern.md`](../../infra-auth/aws-oidc-deploy-pattern.md)を参照する。

## 健康チェックに含める項目

- アラームの状態（本書）
- APIへの疎通。認証の要らない経路を1つ呼び、応答の中身まで確かめる
- テスト用フラグの外し忘れ（[`ops-test-flag-pattern.md`](ops-test-flag-pattern.md)）

## 参考: machiasobiの事例

machiasobiの`.github/workflows/health-check.yml`での気づきを一般化したものである。アラームを一時的に`ALARM`にし、Issueが起きることまで確かめている。

取得に失敗したときの扱いは、本書と異なる。machiasobiでは警告に留めているが、本書では異常として知らせる。
