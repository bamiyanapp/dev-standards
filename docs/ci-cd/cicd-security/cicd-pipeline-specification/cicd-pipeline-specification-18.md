# CI/CD Pipeline Specification（共通）（18 / 20）

| 変数名 | 説明 |
|---|---|
| `E2E_SECRETS_JSON` | `reusable-ci.yml`のE2Eテストが使う任意のJSON形式シークレット。E2E専用の認証情報（Cognitoユーザーのトークン等）をプロダクト固有のキーでまとめて渡す用途に使う。未設定時はE2Eテストの該当ステップがスキップされる。安全な設定・運用方法は次を参照する。[`public-repo-secrets-in-actions-pattern.md`](../../../privacy-ops/public-repo-secrets-in-actions-pattern/README.md)である。|

プロダクト固有の環境変数（デプロイ先の認証情報など）は参照側リポジトリのドキュメントに記載する。ただし、複数プロダクトで同種の認証情報が必要になりうるものがある。これらは**新規作成の前にOrganizationレベルのSecrets一覧（GitHub Organizationの設定画面）を確認する**こと。既存プロダクトが同名のSecretを既にOrganizationレベルで登録済みの場合、新規プロダクト側で重複して作成する必要は無い。共有可能かどうか（Google Cloud側のOAuthクライアント設定・APIキーのクォータ等）は、既存プロダクトの管理者に確認してから判断する。

既にOrganizationレベルで登録済みと確認できているものの例（2026-10時点、既存の特定プロダクトが使用中）。具体的な用途・対象プロダクトは当該プロダクト側のドキュメントが正本のため、ここには記載しない。

- `GEMINI_API_KEY`
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `GOOGLE_OAUTH_REFRESH_TOKEN`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`

**Organizationレベルで登録済みのSecretsは、ユーザーへ準備を尋ねない。** 上の一覧にあるSecretsには、AWSの鍵も含まれる。参照側リポジトリでの個別登録は依頼しない。`secrets.<NAME>`で参照する前提で、設計・実装を進める。

`AWS_REGION`はOrganizationレベルでは設定されていない。参照側のIaC（`serverless.yml`等）でリージョンを明示する。

Secretsの有無・鍵の有効性・権限を確認したい場合も、ユーザーへ尋ねない。値を表示しない一時workflowで確かめる。考え方は[`sandbox-unreachable-investigation`](../../../../.claude/skills/sandbox-unreachable-investigation/SKILL.md)と同じである。Claude自身のサンドボックスからは、Secretsの一覧を取得できないためである。確認は、次の要領で行う。

- 存在: `env`へ`${{ secrets.NAME }}`を渡し、空かどうかだけを出力する。値は出力しない
- 有効性・権限: `aws sts get-caller-identity`の成否と、読み取り系のコマンド（`aws lambda list-functions`等）の成否だけを出力する。アカウントIDやARNは出力しない
- 確認用のworkflowはPRに含めず、確認後に削除する

**メンテナンス上の注意**: dev-standards側に新しいreusable workflowを追加し、`secrets:`で新たなSecretsを要求する場合、本表も必ず更新すること。本表はdev-standards全体のreusable workflowが要求しうるSecretsの網羅的な一覧である。新規プロダクト導入時にここを確認すれば、呼び出し元での`secrets:`転送漏れを事前に防げる。

---

# dev-standards submodule の自動更新（Renovate）について

`dev-standards` を git submodule として特定コミットに固定参照しているリポジトリ（例: karuta）がある。
`dev-standards` の `main` が更新されても、submodule 参照コミットを更新しない限り変更が反映されない。

これを自動化するため、Renovate（Mend Renovate）の `git-submodules` マネージャーを利用する。
これにより `dev-standards` の `main` 更新を検知して自動で submodule 更新 PR を作成する。
