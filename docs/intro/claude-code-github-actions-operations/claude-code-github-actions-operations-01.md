# Claude Code GitHub Actionsの運用（モデル・期限・費用・停止）

導入した後に要る知識をまとめる（[#2130](https://github.com/bamiyanapp/dev-standards/issues/2130)）。
構成と認証は[`claude-code-github-actions.md`](../claude-code-github-actions/README.md)、導入の手順は[`claude-auto-pickup-setup.md`](../../ai-ops/auto-pickup/claude-auto-pickup-setup/README.md)を参照する。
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
| `reusable-claude.yml`（`@claude`への応答） | 入力`model` | `claude-sonnet-5-6` |

`reusable-claude.yml`で`model`に空を指定した場合は、Claude Codeの既定に任せる。その既定は、認証の方式で違う。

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
