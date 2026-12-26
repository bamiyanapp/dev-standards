# CloudFront配信のセキュリティヘッダー標準

標準構成（S3 + CloudFront、[`standard-tech-stack.md`](../../../intro/standard-tech-stack/README.md)）で配信する参照側は、セキュリティヘッダーを付ける。他の文書には、`Content-Security-Policy`・`ResponseHeadersPolicy`・`Strict-Transport-Security`の記載が無かった。issue #1407で追加した。

本書は、段階1（文書化）、段階2（CSP違反のE2E検知）、段階3（設定漏れのCI検知）を扱う。


## 付与するヘッダーの標準セット

| ヘッダー | 値の例 | 目的 |
|---|---|---|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | HTTPSへの強制 |
| `X-Content-Type-Options` | `nosniff` | MIMEタイプの推測による実行の防止 |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | 外部へ送るリファラの制限 |
| `X-Frame-Options` | `DENY`（または、CSPの`frame-ancestors`） | クリックジャッキングの防止 |
| `Content-Security-Policy` | 次節 | スクリプト・通信先の制限 |


## CSPの出発点

次の形から始める。実際のアプリで、違反が出ないことを確認してから狭める。

```text
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
media-src 'self' blob:;
connect-src 'self' https://api.example.com;
frame-ancestors 'none';
base-uri 'self';
object-src 'none'
```

- `script-src 'self'`にする。インラインスクリプトは、外部ファイルへ移す。ハッシュ指定は採らない。スクリプトを変えるたびに、インフラ側の更新が必要になる。更新を忘れると、画面が壊れる
- `SpeculationRules`（先読み）を使う場合は、`script-src`へ`'inline-speculation-rules'`を足す。インラインの`<script type="speculationrules">`を作るため、無いとChromeで違反になる（issue #1742）
- `style-src 'unsafe-inline'`は、Reactの`style`属性のために許可する
- `connect-src`には、APIのドメインを入れる。使う外部サービスは、ここへ足す
- `img-src`・`media-src`の`data:`・`blob:`は、使っている場合だけ許可する
- iOSアプリ（Capacitor）は、CloudFrontを経由しないため、本書の対象外である


## `AWS::CloudFront::ResponseHeadersPolicy`の例

```yaml
Resources:
  SecurityHeadersPolicy:
    Type: AWS::CloudFront::ResponseHeadersPolicy
    Properties:
      ResponseHeadersPolicyConfig:
        Name: ${self:service}-${sls:stage}-security-headers
        SecurityHeadersConfig:
          StrictTransportSecurity:
            AccessControlMaxAgeSec: 31536000
            IncludeSubdomains: true
            Override: true
          ContentTypeOptions:
            Override: true
          ReferrerPolicy:
            ReferrerPolicy: strict-origin-when-cross-origin
            Override: true
          FrameOptions:
            FrameOption: DENY
            Override: true
          ContentSecurityPolicy:
            ContentSecurityPolicy: "default-src 'self'; script-src 'self'; ..."
            Override: true

  Distribution:
    Type: AWS::CloudFront::Distribution
    Properties:
      DistributionConfig:
        DefaultCacheBehavior:
          ResponseHeadersPolicyId: !Ref SecurityHeadersPolicy
```


## 展開の順序

**ポリシーを適用した時点で、CSPが即座に効く。** ディストリビューションがstable・canaryで共有される構成では、stableのフロントエンドにも効く。対象構成は[`blue-green-stage-pattern.md`](../../../ci-cd/cicd-security/blue-green-stage-pattern/README.md)である。次の順に進める。

1. フロントエンドを修正する（インラインスクリプトの外部化など）
2. その修正を、先にstableへ昇格する
3. そのあとで、インフラ（`ResponseHeadersPolicy`）を変更する

先にインフラを変えると、stableが、CSPに違反して壊れる。
