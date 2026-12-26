# GitHubリポジトリのセキュリティ設定の基準（2 / 4）

## AI設定ファイルの保護

AIコーディングツールは、リポジトリ内の設定ファイルを読み込んで動く。
hooks・許可・MCPサーバー・スキル・指示書は、悪意のある内容に書き換えられると、コマンドの実行に使われる。
2026年12月に報告された「AI Hulud」は、この経路を悪用した（[#1752](https://github.com/bamiyanapp/dev-standards/issues/1752)）。
設定ファイルは、ソースコードと同じく、レビューの対象にする。

手順は次のとおりである。

1. [`templates/CODEOWNERS`](../../../../templates/CODEOWNERS)を、`.github/CODEOWNERS`へコピーする
2. `@OWNER`を、管理者のアカウントまたはチームへ置き換える
3. ルールセットで「Require review from Code Owners」を有効にする
4. `reusable-ci.yml`の`enable_agent_config_check: true`と`self_ref`を指定する（次節）

保護の対象は、次の経路である。

| 区分 | パス |
| --- | --- |
| AIツールの設定 | `.claude/`・`.mcp.json`・`.cursor/`・`.gemini/`・`.vscode/` |
| 指示書 | `CLAUDE.md`・`AGENTS.md`・`GEMINI.md` |
| CI/CD | `.github/workflows/`・`.github/actions/` |
| 依存更新の経路 | `renovate.json`・`dev-standards`（サブモジュール）・`default.json` |


### 変更の検知（`enable_agent_config_check`）

PRがAI設定ファイルを変更すると、`agent-config-check` jobが、変更したファイルを警告として出す。
結果は、Job SummaryとPRの注釈に出る。
追加された行に、次の内容があれば、`agent_config_check_mode: fail`（既定）で失敗にする。

- `hooks`（イベントで自動実行されるコマンド）
- MCPサーバーの定義、プロジェクトのMCPサーバーの一括許可
- 権限確認のバイパス
- `Bash(*)`・`Write(*)`・`Edit(*)`のような、広すぎる許可
- hookのコマンドに含まれる`curl`・`wget`・`eval`等
- 取得したスクリプトを、そのまま実行する形（`curl ... | sh`）
- 不可視文字（指示を、人の目から隠す手口）

削除された行は見ない。hooksを消す変更は、失敗にならない。
意図した変更で失敗した場合は、内容を確認した上で、人が承認してマージする。
導入時に様子を見たい場合は、`agent_config_check_mode: warn`にする。


### 効果の範囲

この設定が防ぐのは、承認者とは別のアカウントによる変更である。
例えば、Renovateなどのbotが作るPRと、他の開発者のPRがある。
管理者本人の認証情報が盗まれた場合は、攻撃者が本人としてPRを作る。
本人はPRの作成者のため、自分の承認は数えられない。
この場合、設定だけでは防げない。
次の対策と、組み合わせる。

- GitHubアカウントにパスキーまたは2要素認証を使い、長期のトークンを持たない
- 変更の検知（上の`enable_agent_config_check`）で、PRに警告を出す
- 管理者が1人のリポジトリでは、ルールセットの例外（bypass）に管理者を入れない


### AIツールの許可設定

`.claude/settings.json`の`deny`は、悪意のある指示が実行されても、被害を抑える（[#1754](https://github.com/bamiyanapp/dev-standards/issues/1754)）。
次を、禁止している。

- 認証情報のファイルの読み取りと変更（`~/.ssh/`・`~/.aws/`・`~/.config/gh/`・`~/.npmrc`・`~/.netrc`・`~/.git-credentials`）
- 取得した内容を、そのままシェルへ渡す形（`... | sh`・`... | bash`）
- ホームディレクトリの削除

`allow`の全許可（`Bash(*)`等）は、絞らない方針とする（[#1765](https://github.com/bamiyanapp/dev-standards/issues/1765)）。
絞ると、確認が増え、スマホだけの自律作業が止まりやすくなる。
守りは、`deny`と、変更の検知（`enable_agent_config_check`）、コードオーナーの保護で担う。
このファイルは、`CODEOWNERS`の保護対象である。変更は、検知jobの対象にもなる。
