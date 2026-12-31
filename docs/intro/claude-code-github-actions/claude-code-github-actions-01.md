# Claude Code GitHub Actions（@claude メンション応答）

IssueやPRのコメントで`@claude`と書くと、Claude Codeが応答し、実装し、pushする仕組みである（[#1978](https://github.com/bamiyanapp/dev-standards/issues/1978)）。
公式の説明は[Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions)を参照する。


## 構成

| ファイル | 役割 |
| --- | --- |
| `.github/workflows/reusable-claude.yml` | 参照側へ展開できる共通版。起動できる人の絞り込み・認証の確認・費用の上限を持つ |
| `.github/workflows/claude.yml` | dev-standards自身の呼び出し。共通版を、ローカル参照で呼ぶ |

共通版は、[`anthropics/claude-code-action@v1`](https://github.com/anthropics/claude-code-action)を使う。
第三者のactionは、コミットSHAで固定する（[`security-checks-default-on/README.md`](../../ci-cd/cicd-security/security-checks-default-on/README.md)の`unpinned-uses`）。
更新は、Renovateが追随する。


## 起動できる人

次の条件が、すべて揃ったときだけ動く。

- コメント・レビューの**先頭**が、合言葉（既定は`@claude`）である。本文の途中の合言葉では、起動しない
- 投稿者の関係が、`OWNER`・`MEMBER`・`COLLABORATOR`のいずれかである

外部の人のメンションでは、起動しない。
説明や報告のコメントが、合言葉を含んでいても、先頭でなければ、起動しない（意図しない実行を避けるため）。
フォークからのPRでは、GitHubがsecretsを渡さない。
渡る場合も、投稿者の書き込み権限を、actionが確認する。


## 認証

認証の方式は、2つある。どちらか1つを、リポジトリのSecretsに登録する。

| secret | 課金 | 作る場所 | スマホだけで作れるか |
| --- | --- | --- | --- |
| `ANTHROPIC_API_KEY` | APIの従量課金 | Anthropic Consoleのブラウザ画面 | 作れる（推奨） |
| `CLAUDE_CODE_OAUTH_TOKEN` | Claudeのサブスクリプション | 端末で`claude setup-token`を実行 | 作れない（端末のCLIが要る） |

このリポジトリ群の開発環境は、スマホだけである。
このため、`ANTHROPIC_API_KEY`を勧める。

secretの値は、コード・Issue・PR・ログに書かない。
どちらも登録されていないときは、失敗にせず、Job Summaryに手順を出して終了する。


## 本人の作業（スマホのブラウザで完結する）

次の2つは、リポジトリの管理者だけができる。

1. Claude GitHub Appを、対象のリポジトリへ導入する
   - `https://github.com/apps/claude`を開き、Installで対象のリポジトリを選ぶ
2. secretを登録する
   - Anthropic Consoleで、APIキーを作る。月の上限も、ここで決める
   - リポジトリの Settings → Secrets and variables → Actions → New repository secret
   - 名前は`ANTHROPIC_API_KEY`にする


## 参照側への展開

参照側のリポジトリに、次の呼び出しworkflowを置く。
`@vX.Y.Z`は、dev-standardsのリリースのタグである。
Renovateが、タグの更新を追随する。

```yaml
# .github/workflows/claude.yml
name: Claude
on:
  issue_comment: # zizmor: ignore[dangerous-triggers] 起動できる人は、共通版が絞る
    types: [created]
  pull_request_review_comment:
    types: [created]
  pull_request_review:
    types: [submitted]

permissions:
  contents: write
  pull-requests: write
  issues: write
  id-token: write
  actions: read

jobs:
  claude:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-claude.yml@vX.Y.Z
    secrets:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
      CLAUDE_CODE_OAUTH_TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
```

モデルは、指定しなければSonnet（`claude-sonnet-5-6`）で動く。変えるときは、`uses`の次の行に`with: { model: opus }`を足す。

| 入力 | 説明 | 既定 |
| --- | --- | --- |
| `trigger_phrase` | 起動の合言葉 | `@claude` |
| `model` | Claudeのモデル。明示した場合はその値を優先する。空を指定した場合は、指定しない（[モデルの選び方](../claude-code-github-actions-operations/README.md#モデルの選び方)） | `claude-sonnet-5-6` |
| `max_turns` | 1回の起動で進めるターンの上限 | `30` |
| `timeout_minutes` | jobの時間の上限（分） | `30` |
| `submodules` | サブモジュールも取得するか。非公開のサブモジュールで取得に失敗するときは、`false`にする | `true` |
