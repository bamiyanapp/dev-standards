# Claude Code GitHub Actionsの運用（モデル・期限・費用・停止）（3 / 3）

## 端末があるときの最短手順

端末でClaude Codeを使えるときは、`/install-github-app`が最短である。
アプリの導入を案内し、Secretsの登録とworkflowのPRの準備までを、自動で行う。
リポジトリの管理者の権限と、GitHub CLI（`gh`）へのログインが要る。

- 途中でworkflowの設定を断ると、アプリの導入だけで終わる。この状態では、`@claude`は動かない
- 最後に開くPRを作り、マージするまで、`@claude`は動かない
- Claude CodeにAPIキーが設定済みだと、認証の選択が省かれ、そのキーが使われる。APIの従量課金になる
- サブスクリプションで動かすときは、先にAPIキーの設定を外す

作られるのは、公式のworkflowである。
起動できる人や費用の上限を、共通版にそろえるときは、[参照側への展開](../claude-code-github-actions/README.md#参照側への展開)のひな形に置き換える。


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
