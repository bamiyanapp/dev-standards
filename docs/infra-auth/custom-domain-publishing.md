# 独自ドメインの下へのアプリの公開方法

複数のリポジトリのアプリを、1つのドメインの配下に公開する方法である。確認日は2027-01-01である。
全体の推奨と、判断が要る点は、[独自ドメインとDNSの方針](custom-domain-dns-design.md)にある。

## 同じドメインの下へ公開する方法

| 方法 | 仕組み | 制約 |
|---|---|---|
| GitHub Pages | ユーザーサイトにドメインを付ける。同じオーナーの各リポジトリが`/リポジトリ名/`で出る（[公式](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages)） | 別のオーナーは載らない。既定では、全Pagesサイトの公開先が一斉に変わる |
| Cloudflare Pages | 独自ドメインは、ホスト名の単位で付ける | 公式の説明に、パス単位の割り当てがない |
| Cloudflare Workers | リポジトリごとのWorkerを、[パス指定のルート](https://developers.cloudflare.com/workers/static-assets/routing/advanced/serving-a-subdirectory/)で分ける | 配信先の移行が要る。DNSはプロキシ有効にする |
| CloudFrontを1つにする | 1つの配信に、パスごとの振り分けを足す | 全アプリが同じ設定を触る。独立性が下がる |

- 複数のリポジトリから独立して公開できるのは、GitHub PagesとWorkersである。
- Workersの静的ファイルの配信は[無料・無制限](https://developers.cloudflare.com/workers/platform/pricing/)である。プログラムの実行は、1日10万回まで無料である。
- GitHubでは、[ドメインの所有確認](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages)をして、乗っ取りを防ぐ。
- アプリを消すときは、DNSのレコードも消す。

## バックエンドとの連携（CORS・オリジン）

- APIのURL（API GatewayやLambda）は、変えなくてよい。独自ドメインは、必須ではない。
- 画面のオリジンが変わるので、APIの許可オリジンを足す。移行の間は、新旧の両方を許可する。
- サブドメイン構成では、許可オリジンがアプリごとに分かれる。
- Cookieを使う場合は、ドメイン全体（`.example.com`）を指定しない。他のアプリへ送られるためである。
- パスベース構成では、全アプリが同じオリジンになる。CORSでは、アプリを区別できない。
- Googleログインは、新しいオリジンをコンソールへ登録する。共通化は#2597で扱う。
- LINE・Cognitoなどの戻り先URLも、新しいURLへ変える。

移行では、オリジンが変わる。
ブラウザの保存データ（localStorage等）とホーム画面のアイコンは、引き継がれない。
移行するアプリごとに、失って困るデータがないかを先に確かめる。
CloudFrontに別名を足しても、元の`*.cloudfront.net`のURLは使える。

## アプリを1件足すときの作業

最初に1回だけ、ドメインの追加、DNSSEC、`*.example.com`の証明書を用意する。
証明書の番号は、公開リポジトリに書かず、設定値として渡す。

| 作業 | CloudFront | GitHub Pages | Cloudflare Pages | パスベース（GitHub Pages） |
|---|---|---|---|---|
| 配信側の設定（別名・ドメイン登録） | 1 | 1 | 1 | 0 |
| DNSのレコード追加 | 1 | 1 | 0（自動） | 0 |
| 公開パスの変更（`/repo/`→`/`） | 0 | 1 | 0 | 0 |
| APIの許可オリジン（APIがある場合） | 1 | 1 | 1 | 0 |
| ログインの登録（ログインがある場合） | 1 | 1 | 1 | 0 |
| `site/apps.json`のURL | 1 | 1 | 1 | 1 |
| 合計（最大） | 5 | 6 | 4 | 1 |

パスベースの数は、ログインのクライアントと許可オリジンを、全アプリで共通にした場合の値である。
CloudFrontは、雛形に別名の指定を持たせると、設定値の追加だけになる。
