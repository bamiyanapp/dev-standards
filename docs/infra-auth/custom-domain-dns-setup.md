# Cloudflare DNSとDNSSECの設定手順

独自ドメインのDNSを、Cloudflare DNSで管理する手順である。確認日は2027-01-01である。
全体の推奨と、判断が要る点は、[独自ドメインとDNSの方針](custom-domain-dns-design.md)にある。

## Cloudflare DNSの設定手順

Cloudflareの権威DNSは[無料](https://www.cloudflare.com/application-services/products/dns/)である。
Route 53は使わない。AWSの証明書は、他社のDNSでも検証できる。
操作はすべてWeb画面で、スマホのブラウザから行える想定である。

1. Cloudflareで、ドメインを追加する（[公式手順](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/)）。
2. 取得元でDNSSECが有効なら、先に無効にする。DSレコードの有効期間が切れるまで待つ。
3. 取得元で、ネームサーバーをCloudflare指定の2つに変える。反映は最大24時間である。
4. 下の表のとおりに、レコードを足す。

Cloudflare Registrarで取得した場合は、2と3が要らない。

| 向き先 | レコード | プロキシ | 注意 |
|---|---|---|---|
| CloudFront | `app` → CNAME `dxxxx.cloudfront.net` | DNSのみ | 配信側に、別名と証明書を設定する |
| GitHub Pages（サブドメイン） | CNAME `<owner>.github.io` | DNSのみ | 先にリポジトリの設定で、ドメインを登録する |
| GitHub Pages（直下） | A・AAAAレコード（[公式の値](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)） | DNSのみ | ワイルドカードのレコードは作らない |
| Cloudflare Pages | Pagesの画面でドメインを追加する | 自動 | 手でCNAMEだけを足すと、失敗する（[公式](https://developers.cloudflare.com/pages/configuration/custom-domains/)） |

直下をCNAMEにする必要がある場合は、[CNAME flattening](https://developers.cloudflare.com/dns/cname-flattening/)が使える。

### AWSの証明書の要件

- CloudFrontの証明書は、バージニア北部（`us-east-1`）のACMで取る（[要件](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cnames-and-https-requirements.html)）。
- `*.example.com`の1枚を、全アプリで使う。直下にも使うなら、`example.com`も証明書に含める。
- 検証用のCNAMEは、[消さずに残す](https://docs.aws.amazon.com/acm/latest/userguide/dns-validation.html)。残っていれば、自動で更新される。
- CAAレコードを置く場合は、[`amazon.com`を許可する](https://docs.aws.amazon.com/acm/latest/userguide/setup-caa.html)。
- API Gatewayに独自ドメインを付ける場合、リージョン型の証明書はAPIと同じリージョンで取る（[要件](https://docs.aws.amazon.com/apigateway/latest/developerguide/how-to-specify-certificate-for-custom-domain-name.html)）。

## DNSSECの手順

1. ネームサーバーの切り替えが終わったら、CloudflareのDNS設定でDNSSECを有効にする（[公式](https://developers.cloudflare.com/dns/dnssec/)）。
2. Cloudflare Registrarなら、DSレコードは自動で登録される。1〜2日かかることがある。
3. 他社で取得した場合は、表示されたDSレコードを、取得元の画面に登録する。
4. 別の事業者へ移す前は、DSレコードを消し、有効期間が切れるまで待つ。

| 取得元 | 外部のDNSを使うときのDS登録 |
|---|---|
| Cloudflare Registrar | 自動 |
| お名前.com | [無料のDSレコード設定](https://www.onamae.com/guide/p/106)がある |
| XServerドメイン | 未確認（[マニュアル](https://www.xdomain.ne.jp/manual/man_domain_namesever_setting.php)に、記載を見つけられない） |
| Spaceship・Porkbun | 未確認 |
