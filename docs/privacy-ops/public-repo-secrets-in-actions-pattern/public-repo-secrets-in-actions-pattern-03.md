# 公開リポジトリのGitHub Actionsで秘密情報を露出させないパターン（3 / 3）

## チェックリスト

`workflow_dispatch`ワークフローを新規作成・変更する際に確認する。

- [ ] Job Summary・通常のログ出力に、認証情報・トークン・パスワード・APIキー等の秘密情報が含まれていないか
- [ ] 秘密情報をGitHub Secretsへ反映する必要がある場合、人間の手動コピー&ペーストではなく、ワークフロー自身が`gh secret set`等でSecretsへ直接書き込む設計になっているか
- [ ] 秘密情報を扱うステップで`::add-mask::`を意図的に外していないか（外す場合は、その値がJob Summary等どこにも表示されないことを別途保証できているか）
- [ ] 外部APIを呼ぶスクリプトのログは、メソッド・パス・HTTPステータスだけか（本文は、失敗時だけ、伏せて先頭300文字まで）


## 実例

bamiyanapp/examination#514・PR #515。`.github/workflows/setup-e2e-test-fixtures.yml`の修正で、`refresh_token`の平文表示を廃止し`gh secret set`による直接書き込みへ変更した。


## 関連ドキュメント

- [`public-repo-no-pii-pattern.md`](../public-repo-no-pii-pattern.md): 同じ「公開リポジトリ前提」の個人情報版
- [`sandboxed-agent-production-data-pattern.md`](../../ci-cd/test-quality/sandboxed-agent-production-data-pattern.md): 本書が注意点を補足する対象の`workflow_dispatch`＋Job Summaryパターン
