# セキュリティ検査の「既定で有効」方針

セキュリティ検査は、既定で有効にする。外す場合は、理由を明示する。
`reusable-ci.yml`の既定値は変えない。変えると破壊的変更になるためである。
代わりに、`standards-check`が未有効の検査を警告する。

## 対象の検査

| 入力 | 検査 | 対象条件 |
| --- | --- | --- |
| `enable_secret_scan` | シークレット検知 | 常に |
| `enable_email_scan` | メールアドレス検知 | `enable_secret_scan`が有効なとき |
| `enable_workflow_security_check` | workflowの脆弱性検査（zizmor） | 常に |
| `enable_eslint_rules_check` | ESLintルールの検査 | 常に |
| `enable_agent_config_check` | AI設定ファイルの変更の検知 | 常に |
| `enable_security_headers_check` | セキュリティヘッダー | `serverless*.yml`があるとき |
| `enable_iac_check` | IaCの静的検査（checkov） | `serverless*.yml`があるとき |
| `enable_iam_actions_check` | IAM権限 | `serverless*.yml`があるとき |
| `enable_dynamodb_protection_check` | DynamoDB保護設定 | `serverless*.yml`があるとき |

## 警告の挙動

`scripts/check-security-checks.js`が、`.github/workflows/*.yml`を読む。
コメントを除き、`enable_xxx: true`の有無で判定する。
警告のみで、終了コードは常に0である。

## 有効にしない場合

`.github/security-checks-opt-out.json`に、検査名と理由を書く。

```json
{ "enable_iam_actions_check": "IAMを定義するリソースが無い" }
```

理由が空の場合は、無効として警告する。

## IaCの静的検査の対象外と除外（`iac-check`）

CloudFrontの標準の証明書（`*.cloudfront.net`）を使う配信は、TLSの最小バージョンの検査（`CKV_AWS_174`）から、自動で除く。
AWSが最小バージョンを固定し、参照側の設定では直せないためである（[#1882](https://github.com/bamiyanapp/dev-standards/issues/1882)）。

- 除く配信: `ViewerCertificate`が無い、または`CloudFrontDefaultCertificate: true`である
- 検査に残す配信: 独自ドメインの証明書を使う。`${...}`の変数や`!If`で、証明書を判定できない配信も残す

ほかの指摘を除外したいときは、リソースの`Metadata`に、検査IDと理由を書く。checkovの標準の書き方である。

```yaml
Metadata:
  checkov:
    skip:
      - id: CKV_AWS_34
        comment: 除外する理由
```

`provider.iam.role.statements`への指摘は、リソースの定義が無いため、この方法では除外できない。

## workflowの構文の検査（`workflow-syntax-check`）

zizmorは、YAMLとして読めないworkflowを、飛ばして、成功にする。
文法の誤りがあるworkflowは、マージ後に、ジョブが1つも起動せず失敗し、ログも残らない（[#1930](https://github.com/bamiyanapp/dev-standards/issues/1930)）。
例は、`run:`の`echo "テンプレート: OK"`のコロンである。
このため、`reusable-ci.yml`に、別のjob`workflow-syntax-check`を足した。
参照側の`.github/workflows/*.yml`と、composite action（`.github/actions/**/action.yml`）を、YAMLとして読む。
読めないファイルがあれば、ファイルと行を示して、失敗にする。
数秒で終わるため、既定で有効である。無効にするときは、`enable_workflow_syntax_check: false`を指定する。

## workflowの脆弱性検査の失敗モード

`enable_workflow_security_check`は、既定では警告だけを出す。
`workflow_security_check_mode: fail`にすると、重大度がHighまたはMediumの指摘があれば、失敗にする（[#1756](https://github.com/bamiyanapp/dev-standards/issues/1756)）。
導入時は`warn`で始め、指摘を直してから`fail`へ切り替える。
dev-standards自身は、`fail`で動かしている。

指摘の主な種類と、直し方は次のとおりである。

- `template-injection`: `${{ inputs.X }}`を直接書かず、`env:`へ移す。読み方は、`"${NAME}"`または`process.env.NAME`である（[#1637](https://github.com/bamiyanapp/dev-standards/issues/1637)・[#1775](https://github.com/bamiyanapp/dev-standards/issues/1775)）
- `excessive-permissions`: workflow全体の`permissions`は読み取りだけにし、書き込みとOIDCは、必要なjobにだけ付ける
- `unpinned-uses`: 第三者のactionは、コミットSHAで固定する

コマンドを受け取る入力は、`eval "${NAME}"`で実行する。
`zizmor --fix`の自動修正は、`uses: ./...`を壊すなどの不具合があるため、そのまま使わない。

## npmのインストールスクリプト

npmの依存パッケージは、インストール時に、任意のコードを実行できる（`preinstall`・`install`・`postinstall`）。
Shai-Huludのような、npm経由の感染は、この経路を使う。
`npm_ignore_scripts: true`にすると、CIの`npm ci`で、このスクリプトを実行しない（[#1757](https://github.com/bamiyanapp/dev-standards/issues/1757)）。

- 既定は`false`である。既存の参照側の動作は、変わらない
- 新規プロジェクトは、`true`で始める
- 既存の参照側は、`true`にして、CIが通るかを確かめる。ネイティブのビルドが要るパッケージは、失敗しうる
- `true`にすると、自分の`package.json`の`pretest`・`prebuild`等の、pre・postスクリプトも実行されない。前処理をこれらに書いている場合は、本体のスクリプトから、明示的に呼ぶ形へ直す（dev-standardsの`pretest`は、`test`から`deps:actions`を呼ぶ形に直した）
- 失敗したら、`false`へ戻す。必要なパッケージだけを、別のステップで、明示的にビルドする
- ローカルでも、`.npmrc`に`ignore-scripts=true`を書くと、同じ効果がある

dev-standardsの複合actionは、自分の依存のインストールで、スクリプトが要る場合がある。
例えば、`render-mermaid-diagrams`のpuppeteerは、ブラウザをダウンロードする。
この場合、そのactionのインストールだけ、スクリプトを実行する（[#1772](https://github.com/bamiyanapp/dev-standards/issues/1772)）。
呼び出し元のプロダクトの依存は、スクリプトを実行しない。

dev-standards自身は、`true`で動かしている。

## 新規プロジェクト

新規プロジェクトの`ci.yml`は、次の入力を最初から`true`にして始める。
`serverless*.yml`が無ければ、IaC・IAM・DynamoDB・ヘッダーの4つは不要である。

```yaml
    with:
      self_ref: v2.x.y # uses:と同じバージョン
      enable_secret_scan: true
      enable_email_scan: true
      enable_workflow_security_check: true
      enable_eslint_rules_check: true
      enable_agent_config_check: true
      npm_ignore_scripts: true
      enable_security_headers_check: true
      enable_iac_check: true
      enable_iam_actions_check: true
      enable_dynamodb_protection_check: true
```

導入手順は、[`reusable-workflows-reference.md`](../../ai-ops/automerge/reusable-workflows-reference/README.md)を参照する。
`CODEOWNERS`の配置とルールセットの設定は、[`repository-security-settings.md`](repository-security-settings/README.md)「AI設定ファイルの保護」を参照する。
今後追加するセキュリティ検査も、`CHECKS`へ登録して同じ仕組みに載せる。
