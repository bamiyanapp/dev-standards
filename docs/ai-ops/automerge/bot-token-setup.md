# `BOT_TOKEN`の有無の確かめ方と、無いと動かない機能

参照側のリポジトリで`BOT_TOKEN`が使えるかを確かめる方法と、使えないときに動かない機能を示す（[#2107](https://github.com/bamiyanapp/dev-standards/issues/2107)）。

`BOT_TOKEN`は、任意のSecretである。無くても、CIの検査とPRの自動マージは動く。どのPRが自動でマージされるかの判定は、[`auto-merge-decision.md`](auto-merge-decision/README.md)を参照する。

## 無いと動かない機能

GitHubは、`GITHUB_TOKEN`によるpushやラベルの操作から、新しいworkflowを起動しない。次の機能は、この制限を避けるために`BOT_TOKEN`を使う。

| 機能 | 無いときの動き | 代わりの方法 |
|---|---|---|
| ドリフトの自動修復（「規約 標準化」のjob） | 修復をPRへpushできず、CIが失敗する | [リンクを手で足す](#リンクを手で足す) |
| 自動マージ後の連鎖（配信・リリース） | `on: push`のworkflowが起動しない | [`post_merge_workflows`を使う](post-merge-workflows-pattern.md) |
| 承認後のマージの連鎖 | 同上 | [同上](merge-on-approval-pattern.md) |
| リリース後の連鎖（`reusable-cd.yml`） | リリースのpushやタグから、別のworkflowが起動しない | [定期実行で配信する](../../ci-cd/cicd-security/cicd-pipeline-specification/README.md) |
| 待機したイシューの拾い直し | 何も付け直さない | [手でラベルを付け直す](../auto-pickup/claude-auto-pickup/README.md) |
| mermaid図のリンク更新 | 必須チェックのあるリポジトリで、更新のPRが残ることがある | PRを手でマージする |
| ハブページの取得結果のPR（dev-standardsだけ） | PRは出るが、CIが起動しない | [PRを閉じて開き直す](../../intro/hub-page-fetch-apps.md) |
| コードスキャンの確認（非公開リポジトリ） | 結果を読めず、確認せずにマージする | [Securityタブで確かめる](auto-merge-code-scanning-gate.md) |

## 有無の確かめ方

どの方法でも、値は表示されない。スマートフォンのブラウザで確かめられる。

### CIの表示で確かめる

`enable_standards_check: true`のリポジトリでは、CIの実行画面に結果が出る。

- 使えないときは、「BOT_TOKENが使えません」という警告が出る。別のOrganizationから呼び出しているときは、原因の候補も出る
- 「規約 標準化」のjobのログには、`HAS_BOT_TOKEN: true`か`HAS_BOT_TOKEN: false`が出る

`true`は、値が空でないことだけを示す。期限切れのトークンでも`true`になる。

`enable_auto_merge: true`のリポジトリでは、「自動マージ」のjobのログにも、マージに使ったトークンの種類が出る。

```text
Attempting to merge PR #123（トークン: BOT_TOKEN）
```

`GITHUB_TOKEN`と出たときは、`BOT_TOKEN`が空で、切り替わっている。PRのマージ者も`github-actions[bot]`になる。

### 使えないときに見る場所

上から順に確かめる。

1. **登録**: リポジトリのSettings → Secrets and variables → Actionsを開き、`BOT_TOKEN`の名前があるかを見る
2. **Organizationの範囲**: OrganizationのSecretは、別のOrganizationのリポジトリでは使えない。同じOrganizationでも、対象のリポジトリに含まれている必要がある
3. **受け渡し**: `ci.yml`の`secrets:`に、次の行があるかを見る。登録だけでは、共通のworkflowへ渡らない

```yaml
jobs:
  ci:
    uses: bamiyanapp/dev-standards/.github/workflows/reusable-ci.yml@v1.0.0
    secrets:
      BOT_TOKEN: ${{ secrets.BOT_TOKEN }}
```

`secrets: inherit`と書いてあるときは、次の節を確かめる。

フォークからのPRには、GitHubがSecretを渡さない。この場合の警告は、設定の誤りではない。

## 別のOrganizationから呼び出すとき

`secrets: inherit`は、同じOrganization（または同じEnterprise）の中の呼び出しでだけ、Secretを渡す。
dev-standardsは`bamiyanapp`にある。別のOrganizationのリポジトリから呼び出すと、`inherit`では渡らない（[#2169](https://github.com/bamiyanapp/dev-standards/issues/2169)）。
呼び出しは失敗せず、Secretが空のまま動くため、気づきにくい。
machiasobiでは、名前を指定する書き方へ変えると、自動マージのトークンが`GITHUB_TOKEN`から`BOT_TOKEN`に変わった（[#1698](https://github.com/bamiyanapp/dev-standards/issues/1698)）。

`secrets: inherit`をやめ、使うSecretの名前を指定して渡す。`reusable-ci.yml`へ渡せるのは、次の2つである。

```yaml
    secrets:
      BOT_TOKEN: ${{ secrets.BOT_TOKEN }}
      E2E_SECRETS_JSON: ${{ secrets.E2E_SECRETS_JSON }} # E2Eで使うときだけ
```

`reusable-cd.yml`など、dev-standardsの他のworkflowを呼ぶときも同じである。渡せる名前は、各workflowの`on.workflow_call.secrets`にある。
同じOrganizationから呼び出すときも、名前を指定する書き方で動く。

## 登録する

`repo`権限のPersonal access token（classic）を作り、`BOT_TOKEN`の名前で、上の画面に登録する。
拾い直しにも使うときは、持ち主の条件がある。[`claude-auto-pickup-setup.md`](../auto-pickup/claude-auto-pickup-setup/README.md)を参照する。

登録したあとに、失敗したCIを再実行する。

## リンクを手で足す

足りないリンクの一覧は、CIの失敗の文面とJob Summaryに出る。
GitHubの画面では、シンボリックリンクを作れない。スマートフォンでは、Claudeに次のように依頼する。

```text
このPRのブランチで、dev-standardsのリンクを足してください。
git submodule update --init dev-standards のあとに
node dev-standards/scripts/bootstrap.js を実行し、変更をコミットしてpushしてください。
```

「自動で直せないリンク・ファイル」に出たものは、このコマンドでは直らない。一覧の理由を読み、内容を確かめて直す。
