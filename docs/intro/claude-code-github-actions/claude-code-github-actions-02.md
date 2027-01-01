# Claude Code GitHub Actions（@claude メンション応答）（2 / 3）

## 権限とセキュリティ

- `issue_comment`は、zizmor（workflowの脆弱性検査）が、重大度Highで止める。呼び出し側のworkflowに、`# zizmor: ignore[dangerous-triggers]`と理由を書く。起動できる人を絞っているため、意図した例外である
- 権限は、呼び出し側のjobが与えたものだけである。上の例が、最小の組み合わせである
- Claudeが作ったPRも、通常のCIと自動マージの判定を通る。手動確認のカテゴリ（workflow・インフラ・認証等）は、従来どおり手動に残る
- Claudeは、PRの承認とマージをしない。共通版の指示に入れている（[`claude-workflow-philosophy.md`](../claude-workflow-philosophy.md)）
- Claudeに許可するコマンドは、`gh pr create`・`gh pr view`・`Skill`と、参照側が`check_tools`で決めた検査である。入力`enable_text_lint: true`のときは、`textlint`も許可する（参照側の依存は要らない）。`gh pr merge`・`gh pr review`・`gh pr close`は、許可せず、拒否のリストにも入れている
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
目安は、[GitHub Actionsの実行時間](../claude-code-github-actions-operations/README.md#github-actionsの実行時間費用)を参照する。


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
