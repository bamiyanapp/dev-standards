# Claude Code GitHub Actions（@claude メンション応答）

IssueやPRのコメントで`@claude`と書くと、Claude Codeが応答し、実装し、pushする仕組みである（[#1978](https://github.com/bamiyanapp/dev-standards/issues/1978)）。
公式の説明は[Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions)を参照する。

## 構成

| ファイル | 役割 |
| --- | --- |
| `.github/workflows/reusable-claude.yml` | 参照側へ展開できる共通版。起動できる人の絞り込み・認証の確認・費用の上限を持つ |
| `.github/workflows/claude.yml` | dev-standards自身の呼び出し。共通版を、ローカル参照で呼ぶ |

共通版は、[`anthropics/claude-code-action@v1`](https://github.com/anthropics/claude-code-action)を使う。
第三者のactionは、コミットSHAで固定する（[`security-checks-default-on.md`](security-checks-default-on.md)の`unpinned-uses`）。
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

モデルを選ぶときは、`uses`の次の行に、`with: { model: sonnet }`を足す。

| 入力 | 説明 | 既定 |
| --- | --- | --- |
| `trigger_phrase` | 起動の合言葉 | `@claude` |
| `model` | Claudeのモデル。空なら、指定しない（[モデルの選び方](claude-code-github-actions-operations.md#モデルの選び方)） | 空 |
| `max_turns` | 1回の起動で進めるターンの上限 | `30` |
| `timeout_minutes` | jobの時間の上限（分） | `30` |
| `submodules` | サブモジュールも取得するか。非公開のサブモジュールで取得に失敗するときは、`false`にする | `true` |

## 権限とセキュリティ

- `issue_comment`は、zizmor（workflowの脆弱性検査）が、重大度Highで止める。呼び出し側のworkflowに、`# zizmor: ignore[dangerous-triggers]`と理由を書く。起動できる人を絞っているため、意図した例外である
- 権限は、呼び出し側のjobが与えたものだけである。上の例が、最小の組み合わせである
- Claudeが作ったPRも、通常のCIと自動マージの判定を通る。手動確認のカテゴリ（workflow・インフラ・認証等）は、従来どおり手動に残る
- Claudeは、PRの承認とマージをしない。共通版の指示に入れている（[`claude-workflow-philosophy.md`](claude-workflow-philosophy.md)）
- Claudeに許可するコマンドは、`gh pr create`・`gh pr view`・`Skill`と、参照側が`check_tools`で決めた検査である。`gh pr merge`・`gh pr review`・`gh pr close`は、許可せず、拒否のリストにも入れている
- 実装を頼むと、Claudeは、作業用ブランチへ変更を積み、PRを作る。承認とマージは、既存の仕組み（CIの自動マージと、人の承認）に任せる
- コメント・PR本文・コードに、悪意のある指示が混ざる可能性がある。信頼できない人のPRで、`@claude`と書かない
- 同じIssue・PRへの起動は、順に処理する。同時に走って、同じブランチを壊さない

## 費用の考え方

1回の起動の費用は、ターン数と、読むファイルの量で決まる。次の3つで、上限を持つ。

- `max_turns`（既定30）で、1回のターン数を抑える
- `timeout_minutes`（既定30）で、1回の時間を抑える
- Anthropic Consoleで、APIキーの月の上限を決める（これが、最終の歯止めである）

これとは別に、GitHub Actionsの実行時間を使う。Publicは無料、Privateは月の無料枠から引かれる。
Privateで自動着手を使うと、枠を使い切るおそれがある。
目安は、[GitHub Actionsの実行時間](claude-code-github-actions-operations.md#github-actionsの実行時間費用)を参照する。

## PRレビュー用のworkflowについて

今回は、メンション応答だけを構成した。レビュー用のworkflowは、追加していない。
理由は、次のとおりである。

- PRごとに自動で走ると、費用が、PRの数に比例して増える
- 自動マージの判定と、役割が重なる（人の承認と、自動マージの運用がある）
- 必要なときは、PRのコメントで`@claude レビューして`と頼める

PRごとの自動レビューが要る参照側は、`prompt`を指定したworkflowを、各自で足す。

## 動作確認

登録の後に、次の手順で確認する（スマホのブラウザで足りる）。

1. 対象のリポジトリで、Issueを1つ開く
2. コメントに、`@claude このIssueを要約して`と書く
3. Actionsタブで、`Claude`のrunが走ることを確認する
4. Issueに、Claudeの応答が付くことを確認する

実装を頼んだときは、ブランチとPRが作られ、通常のCIが回ることも確認する。
PRは、Claudeが作る。承認とマージは、人が行う。

## 登録したのに、動かないとき

Job Summaryに「認証情報がありません」と出るときは、secretがworkflowから見えていない。次を、順に確かめる。

- 登録した場所が、**Actions**のタブである（CodespacesやDependabotのタブに登録すると、workflowからは見えない）
- 登録したリポジトリが、メンションしたリポジトリと同じである
- 名前が、`ANTHROPIC_API_KEY`か`CLAUDE_CODE_OAUTH_TOKEN`と、一字も違わない（大文字小文字も含む）
- Repository secretsに登録している（Environment secretsでは、見えない）

直したあとは、Actionsタブで、該当のrunを開き、Re-run all jobsを押す。コメントを書き直さなくてよい。

## 認証は見えているのに、失敗するとき

actionは、セキュリティのため、エラーの文面を隠す。進捗コメントには「Claude encountered an error after 2s」としか出ない。
このため、失敗したときだけ、同じ認証で最小の依頼（ping）を試し、エラーの先頭400文字を、Job Summaryに出す。
Actionsタブで、該当のrunを開き、Job Summaryを読む。
原因の例は、トークンの期限切れ・取り違え、サブスクリプションの利用上限、プランがClaude Codeの対象外、である。
「401 Invalid bearer token」と出たときは、登録したトークンが、無効である。
主な原因は、コピー時の崩れ（折り返しの改行・空白・欠け）である。
診断には、トークンの形（長さ・空白と改行の数・固定の接頭辞）も出す。本体は出さない。
空白・改行が1個以上ある、先頭が`sk-ant-oat01-`でない、長さが極端に短い、のどれかなら、崩れている。
トークンは、`claude setup-token`で作り直し、端末の幅を広げて折り返しを無くしてから、コピーする。

原因の1つに、認証コードを、トークンと取り違えて登録する誤りがある。

- 認証コードは、`コード#状態`の形である。承認のあとに、ブラウザへ出る
- 認証コードは、端末の「Paste code here」に貼る、使い捨ての文字列である。登録するものではない
- 登録するのは、認証コードを貼ったあとに、端末へ出る、`sk-ant-oat01-`で始まる長い文字列である
- `#`を含む値は、認証コードである。`sk-ant-oat01-`で始まる値に、作り直す

## 関連

- [`claude-code-github-actions-operations.md`](claude-code-github-actions-operations.md): 導入後の運用（モデル・トークンの期限・費用・停止と撤去）
- [`reusable-workflows-reference.md`](reusable-workflows-reference.md): 再利用workflowの一覧
- [`claude-auto-pickup.md`](claude-auto-pickup.md): ラベルを付けると、イシューへ自動で着手し、PRまで作る
- [`claude-auto-pickup-setup.md`](claude-auto-pickup-setup.md): 導入の手順（スマホで完結）と、日々の運用・困ったときの対処
- [`claude-workflow-philosophy.md`](claude-workflow-philosophy.md): 変更をPRにして、承認・マージを人に委ねる理由
- [`security-checks-default-on.md`](security-checks-default-on.md): 第三者のactionを、SHAで固定する理由
