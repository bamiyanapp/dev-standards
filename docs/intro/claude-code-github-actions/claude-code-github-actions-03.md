# Claude Code GitHub Actions（@claude メンション応答）（3 / 3）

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

- [`claude-code-github-actions-operations.md`](../claude-code-github-actions-operations/README.md): 導入後の運用（モデル・トークンの期限・費用・停止と撤去）
- [`reusable-workflows-reference.md`](../../ai-ops/automerge/reusable-workflows-reference/README.md): 再利用workflowの一覧
- [`claude-auto-pickup.md`](../../ai-ops/auto-pickup/claude-auto-pickup/README.md): ラベルを付けると、イシューへ自動で着手し、PRまで作る
- [`claude-auto-pickup-setup.md`](../../ai-ops/auto-pickup/claude-auto-pickup-setup/README.md): 導入の手順（スマホで完結）と、日々の運用・困ったときの対処
- [`claude-workflow-philosophy.md`](../claude-workflow-philosophy.md): 変更をPRにして、承認・マージを人に委ねる理由
- [`security-checks-default-on/README.md`](../../ci-cd/cicd-security/security-checks-default-on/README.md): 第三者のactionを、SHAで固定する理由
