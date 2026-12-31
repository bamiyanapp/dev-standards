# reusable workflow 導入・入力リファレンス（20 / 23）

## `reusable-lambda-runtime-eol-scan.yml`

`serverless*.yml`に宣言されたLambdaのランタイムが、サポート終了に近いか、過ぎていないかを、定期的に確認する（issue #1371）。PR時の検査（`standards-check`の`lambda-runtime-eol.js`）は、PRが出ないリポジトリでは動かない。ランタイムの期限は、時間が経つだけで近づくため、定期実行で補う。`schedule`トリガーは、呼び出し側が用意する。

**`self_ref`の指定は不要である**（issue #2651）。参照中の版を`job.workflow_sha`から自動で特定する。互換のため入力は残しており、明示した場合はその値を優先して非推奨の警告を出す。呼び出し側のjobに、`permissions: { issues: write }`が要る。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | 【非推奨】dev-standardsのタグ。書かなくても参照中の版を自動で特定する | `""` |
| `warn_days` | サポート終了まで何日以内で検知とするか | `90` |
| `tracking_issue_title` | 検知結果を反映するissueのタイトル | `[自動] Lambdaランタイムのサポート終了検知` |
| `tracking_issue_labels` | issue新規作成時のラベル（JSON配列文字列） | `["bug", "priority: medium"]` |

期限は、[endoflife.date](https://endoflife.date/aws-lambda)から取得する。**取得に失敗したときは、issueを作成も更新もクローズもしない。** 「期限切れが無い」と「確認できなかった」を、区別するためである。検知が0件になれば、既存のトラッキングissueを自動でクローズする。


## `reusable-secret-full-scan.yml`

`reusable-ci.yml`の`secret-scan` jobは、PRのbase_branchとの差分のみを対象にスキャンする（既存履歴に残る過去の誤検知で詰まるリスクを避けるため）。このため、過去に誤ってコミットされ既にmainへマージ済みのシークレットは、PR差分スキャンの対象に一度も入らず検知できないギャップが生まれる（issue #1307）。

本ワークフローはリポジトリ全体の履歴を対象に定期スキャン（`schedule`トリガー）を行い、検知結果をトラッキング用issueへ反映する。`reusable-dependency-full-scan.yml`と同じ設計に揃える。

**`self_ref`の指定は不要である**（issue #2651）。参照中の版を`job.workflow_sha`から自動で特定する。互換のため入力は残しており、明示した場合はその値を優先して非推奨の警告を出す。

| 入力 | 説明 | デフォルト |
|---|---|---|
| `self_ref` | 【非推奨】dev-standardsのタグ。書かなくても参照中の版を自動で特定する | `""` |
| `tracking_issue_title` | 検知結果を反映するissueのタイトル。同名のopen issueがあれば本文を更新し、無ければ新規作成する | `[自動] シークレット遡及スキャン（定期スキャン）` |
| `tracking_issue_labels` | トラッキングissue新規作成時に付与するラベル（JSON配列文字列）。issue駆動の原則（CLAUDE.md）に従い型・重要度ラベルを指定すること | `["bug", "priority: high"]` |

検知件数が0件になった場合、既存のトラッキングissueがあれば自動クローズする。シークレット本文自体はissue本文にもJob Summaryにも出力しない（redact済み）。ファイル・コミット・ルールIDのみを列挙するため、実際の機密情報かどうかは各リポジトリの担当者が確認する必要がある。対象は、コミットされた内容である。実行ログに出た値は、`reusable-actions-log-scan.yml`で点検する（導入手順と入力は[`public-repo-secrets-in-actions-pattern.md`](../../../privacy-ops/public-repo-secrets-in-actions-pattern/README.md)を参照）。
