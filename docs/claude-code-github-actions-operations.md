# Claude Code GitHub Actionsの運用（モデル・期限・費用・停止）

導入した後に要る知識をまとめる（[#2130](https://github.com/bamiyanapp/dev-standards/issues/2130)）。
構成と認証は[`claude-code-github-actions.md`](claude-code-github-actions.md)、導入の手順は[`claude-auto-pickup-setup.md`](claude-auto-pickup-setup.md)を参照する。
数値と画面の文言は、2026-12-24に、末尾の「出典」で確かめた。変わることがあるため、判断の前に、出典を見直す。

## 2つの連携は、別の設定である

| 連携 | できること | `@claude`への反応 |
| --- | --- | --- |
| Claudeの画面からのGitHub連携 | 選んだリポジトリのファイルを、チャットやプロジェクトで読む | しない |
| Claude Code GitHub Actions | IssueやPRで応答し、実装してpushする | する |

Claudeの画面で連携しただけでは、`@claude`に反応しない。
反応には、アプリの導入・Secretsの登録・workflowの配置の3つが要る。

## 導入後に確かめる3か所

スマホのブラウザで、次の3つを見る。

1. `.github/workflows/claude.yml`が、デフォルトブランチにある
2. Settings → Secrets and variables → Actions に、`ANTHROPIC_API_KEY`か`CLAUDE_CODE_OAUTH_TOKEN`がある
3. Actionsタブの一覧に、workflowの名前がある。公式のひな形は`Claude Code`、dev-standardsのひな形は`Claude`である

## `@claude`の書き方

- コメントの先頭に書く。共通版は、本文の途中の`@claude`では起動しない
- 直後は、半角スペースか改行にする。`@claudeさん`や`@claude、`には、応答しない
- してほしいことを、最後まで書く。「検討して」だけでは、提案で終わることがある
- 反応するのは、リポジトリへの書き込み権限を持つ人の投稿だけである

実装まで頼むときの例は、次のとおりである。

```text
@claude このIssueの完了条件を満たすように実装して、コミットして、プッシュして
```

## モデルの選び方

モデルは、actionの`claude_args`に`--model <値>`を書いて選ぶ。

```yaml
claude_args: '--model sonnet'
```

| 書き方 | 例 | 動き |
| --- | --- | --- |
| 別名 | `opus`・`sonnet`・`haiku`・`fable` | 新しい版が出ると、指す先が切り替わる |
| 正式名 | `claude-opus-5-6` | その版に固定される |

別名の指す先は、actionが入れるClaude Codeの版で決まる。最新の版より、遅れることがある。

### 共通版での指定

| workflow | 指定の方法 | 指定しないとき |
| --- | --- | --- |
| `reusable-claude-pickup.yml`（自動着手） | 入力`model` | `claude-sonnet-5-6` |
| `reusable-claude-pr-watch.yml`（CIの失敗の直し） | 入力`model` | `claude-sonnet-5-6` |
| `reusable-claude.yml`（`@claude`への応答） | 入力`model` | Claude Codeの既定 |

Claude Codeの既定は、認証の方式で違う。

| 認証 | 既定のモデル |
| --- | --- |
| `CLAUDE_CODE_OAUTH_TOKEN`（`claude setup-token`のトークン） | Sonnet 5.6 |
| `ANTHROPIC_API_KEY` | Opus 5.6 |

### 許可されていないモデルを指定したとき

契約の組織が許可していないモデルを指定すると、失敗せずに、許可された別のモデルで動く。
実際に使われたモデルは、実行ログで確かめる。

1. Actionsタブで、該当のrunとjobを開く
2. 「Claude Codeを実行」のステップを開く
3. ログの始めにある`"model"`の値を見る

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
認証エラーの他の原因は、[認証は見えているのに、失敗するとき](claude-code-github-actions.md#認証は見えているのに失敗するとき)を参照する。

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

## 端末があるときの最短手順

端末でClaude Codeを使えるときは、`/install-github-app`が最短である。
アプリの導入を案内し、Secretsの登録とworkflowのPRの準備までを、自動で行う。
リポジトリの管理者の権限と、GitHub CLI（`gh`）へのログインが要る。

- 途中でworkflowの設定を断ると、アプリの導入だけで終わる。この状態では、`@claude`は動かない
- 最後に開くPRを作り、マージするまで、`@claude`は動かない
- Claude CodeにAPIキーが設定済みだと、認証の選択が省かれ、そのキーが使われる。APIの従量課金になる
- サブスクリプションで動かすときは、先にAPIキーの設定を外す

作られるのは、公式のworkflowである。
起動できる人や費用の上限を、共通版にそろえるときは、[参照側への展開](claude-code-github-actions.md#参照側への展開)のひな形に置き換える。

## 出典

- [Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions): 導入・起動できる人・費用・撤去
- [`claude-code-action`のソース](https://github.com/anthropics/claude-code-action/blob/main/src/github/validation/trigger.ts): `@claude`の直後に置ける文字
- [Model configuration](https://code.claude.com/docs/en/model-config): 別名・既定のモデル・組織の制限
- [Authentication](https://code.claude.com/docs/en/authentication): トークンの有効期間・認証の優先順位
- [Use the GitHub integration](https://support.claude.com/en/articles/10167454-using-the-github-integration): Claudeの画面からの連携
- [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)・[Actions runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing): 無料枠と単価
- [Disabling and enabling a workflow](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows): workflowの停止
- [Deleting files in a repository](https://docs.github.com/en/repositories/working-with-files/managing-files/deleting-files-in-a-repository): ファイルの削除
- [Reviewing and modifying installed GitHub Apps](https://docs.github.com/en/apps/using-github-apps/reviewing-and-modifying-installed-github-apps): アプリの取り消し
