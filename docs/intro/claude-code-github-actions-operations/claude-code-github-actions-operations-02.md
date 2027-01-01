# Claude Code GitHub Actionsの運用（モデル・期限・費用・停止）（2 / 3）

## トークンの有効期間と更新

`claude setup-token`で作るトークンの有効期間は、1年である。
切れると、認証エラーになり、`@claude`にも自動着手にも応答しなくなる。
作った日をIssueに記録し、1年たつ前に作り直す。トークンの値は、書かない。

| 作業 | スマホのブラウザ |
| --- | --- |
| トークンを作り直す（`claude setup-token`） | できない。端末のCLIが要る |
| Secretsの値を更新する | できる |
| 失敗したrunをやり直す | できる |

更新の手順は、次のとおりである。

1. 端末で`claude setup-token`を実行し、`sk-ant-oat01-`で始まる値をコピーする
2. リポジトリの Settings → Secrets and variables → Actions を開く
3. `CLAUDE_CODE_OAUTH_TOKEN`の値を、新しいトークンに替える
4. Actionsタブで失敗したrunを開き、Re-run all jobsを押す

端末が使えないときは、`ANTHROPIC_API_KEY`へ切り替える。ブラウザだけで作れるが、APIの従量課金になる。
認証エラーの他の原因は、[認証は見えているのに、失敗するとき](../claude-code-github-actions/README.md#認証は見えているのに失敗するとき)を参照する。


## GitHub Actionsの実行時間（費用）

Claudeの利用料とは別に、GitHub Actionsの実行時間を使う。

| リポジトリ | 標準のランナーの費用 |
| --- | --- |
| Public | 無料 |
| Private | 月の無料枠から引かれる。GitHub Freeは12ドル分 |

標準のLinuxランナー（2コア）は1分0.006ドルのため、12ドルは2,000分（約33時間）に当たる。
この枠は、CIなど、他のworkflowと共用である。

- 支払い方法を登録していないと、枠を使い切った時点で、Actionsが止まる
- 支払い方法を登録していると、超えた分が課金される
- 時間は、jobごとに、1分単位で切り上げて数える

自動着手は、1件が最大45分、1日の上限が100件である（どちらも既定値）。
1件が45分かかると、約44件で、Freeの月の枠を使い切る。
Privateのリポジトリでは、`daily_limit`と`timeout_minutes`を下げる。
`daily_limit`は、`claude-pickup.yml`と`claude-repick.yml`で、同じ値にする。
[#2137](https://github.com/bamiyanapp/dev-standards/issues/2137)のパッチの適用後は、`claude-pr-watch.yml`も、同じ値にする。


## 停止と撤去

どの操作も、スマホのブラウザでできる。GitHubのモバイルアプリに項目が無いときは、ブラウザで開く。

### 一時的に止める

1. Actionsタブで、止めるworkflowを選ぶ
2. メニュー（︙）から、Disable workflowを押す
3. 再開するときは、同じworkflowを選び、Enable workflowを押す

自動着手も止めるときは、`claude-pickup.yml`・`claude-repick.yml`・`claude-pr-watch.yml`のworkflowにも、同じ操作をする。
止まった分を戻す`claude-recover.yml`と、回答で再開する`claude-resume.yml`も、止める対象である。
自動着手の止め方・再開・復旧を、やりたいことから探すときは、[入口](../../ai-ops/auto-pickup/stop-resume-recover.md)を読む。

### 撤去する

1. `.github/workflows/`の`claude.yml`・`claude-pickup.yml`・`claude-repick.yml`・`claude-pr-watch.yml`を開く
2. 右上のメニューからDelete fileを選び、PRにしてマージする
3. Settings → Secrets and variables → Actions で、`ANTHROPIC_API_KEY`と`CLAUDE_CODE_OAUTH_TOKEN`を消す
4. APIキーは、Claude Consoleでも消す。Secretsから消しただけでは、キーは有効なままである
5. アプリのアクセス許可を取り消す（次の節）

### アプリのアクセス許可を取り消す

1. 個人のリポジトリは、GitHubの Settings → Applications → Installed GitHub Apps を開く
2. 組織のリポジトリは、組織の Settings → Third-party Access → GitHub Apps を開く
3. ClaudeのConfigureを押す
4. すべて外すときは、Uninstallを押す
5. 一部だけ外すときは、Repository accessで対象を選び直し、Saveを押す

このアプリは、Code Reviewなど、Claudeの他の機能も使う。他の機能を使っているときは、外さない。
