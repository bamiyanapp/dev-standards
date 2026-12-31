# セキュリティ検査の「既定で有効」方針（2 / 3）

## warnモードの期限（期限つきwarn）

モード入力7件の既定は、`warn`である（[#2650](https://github.com/bamiyanapp/dev-standards/issues/2650)）。
対象は、`workflow_security_check_mode`、`iac_check_mode`、`dynamodb_protection_mode`である。
ほかに、`iam_actions_mode`、`security_headers_mode`、`cdn_fonts_mode`、`eslint_rules_check_mode`がある。
有効化しても失敗にはならないため、`warn`のまま放置すると、無効と変わらない。

新規導入時は`warn`で始め、指摘を直して`fail`へ切り替える。
`warn`の間は、期限つきwarnとして、期限と理由を`.github/security-checks-opt-out.json`へ書く。

```json
{
  "iac_check_mode": {
    "since": "2026-12-31",
    "until": "2027-01-31",
    "reason": "既存の指摘を是正中"
  }
}
```

- `since`は、導入日である。省略できる
- `until`は、期限日である。期限日当日までは、警告しない
- `reason`は、延長の理由である。空にはできない
- 期限を過ぎても`warn`のままなら、`::error::`で強く警告する。`fail`へ切り替えるか、理由を書いて延長する
- 検査自体を理由つきで外している場合は、warn放置を見ない

dev-standards自身は、workflowの脆弱性検査を`fail`で動かしている。

## 誤検知で止まる場合の除外

- シークレット検知は、ルートの`.gitleaks.toml`にallowlistを書く
- メールアドレス検知は、ルートの`.email-allowlist`に、完全一致のアドレスまたは`@ドメイン`を書く
- AI設定ファイルの検知で止まる場合は、内容を確認し、問題が無ければ理由つきで外すか、変更を分ける
- IaC・DynamoDB・ヘッダーの除外は、後述のとおり、リソースのMetadataへ理由を書く
- Google Fonts CDNの除外は、該当行か直前の行に`dev-standards-allow-cdn-fonts`と理由を書く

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
