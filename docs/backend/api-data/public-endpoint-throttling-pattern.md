# 公開エンドポイントのスロットリング標準値と設定例

認可の無いAPIは、誰でも直接呼べる。呼び出し回数の上限が無いと、Lambdaの実行とログ保存の費用が増える。
この文書は、用途別の標準値と、API種別・デプロイツールごとの書き方を定める（issue #2612）。

## 用途別の標準値

| 用途 | 指定する場所 | 1秒あたりの回数（rate） | バースト（burst） |
|---|---|---|---|
| クライアントエラー報告（`POST /report-client-error`） | ルート個別 | 1 | 5 |
| 匿名の書き込み（ランキング投稿、意見の投稿等） | ルート個別 | 5 | 10 |
| 上記以外（API全体の既定） | API全体 | 20 | 40 |

- rateとburstは、必ず両方を指定する
- 上限は、全利用者の合計に掛かる。超えた呼び出しは、Lambdaを起動せず429になる
- 送信元ごとの公平な制限には、[`daily-rate-limit-pattern.md`](../ops-integration/daily-rate-limit-pattern.md)を併用する
- イベント等で同時の投稿が多いアプリは、匿名の書き込みの値を上げる。理由は、設定のコメントに残す

## SAMのHTTP API

```yaml
Resources:
  HttpApi:
    Type: AWS::Serverless::HttpApi
    Properties:
      DefaultRouteSettings:
        ThrottlingRateLimit: 20
        ThrottlingBurstLimit: 40
      RouteSettings:
        "POST /report-client-error":
          ThrottlingRateLimit: 1
          ThrottlingBurstLimit: 5
```

関数の`HttpApi`イベントは、`ApiId: !Ref HttpApi`でこのAPIを指す。
`ApiId`を省いた暗黙のAPIは、`Globals.HttpApi`へ同じ2項目を書く。

## OSLS（Serverless Framework）のREST API

osls標準では、REST APIのステージのスロットリングを書けない。
`serverless-api-gateway-throttling`プラグインを使う。`devDependencies`へ、版を`2.0.3`に固定して追加する。
この節は、プラグインのソースで挙動を確認した内容である。実環境のデプロイでは確認していない。

```yaml
plugins:
  - serverless-api-gateway-throttling

custom:
  # API全体の既定。これが無いと、ルート個別の指定も適用されない
  apiGatewayThrottling:
    maxRequestsPerSecond: 20   # rate
    maxConcurrentRequests: 40  # burst

functions:
  reportClientError:
    handler: handler.reportClientError
    events:
      - http:
          path: report-client-error
          method: post
          throttling:
            maxRequestsPerSecond: 1
            maxConcurrentRequests: 5
```

注意点は次のとおり。

- 設定は、CloudFormationテンプレートに現れない。デプロイの後に、プラグインがステージを更新する
- 反映は、デプロイのログで確認する。`Done updating API Gateway REST API throttling settings.`が出る
- 使えるのは、osls 3系である。osls 4系は、プラグインが使う`provider.request()`を削除している
- osls 4系への保留を解くときは、この節の方式を先に置き換える
- 第三者のプラグインで、更新は2023年から止まっている。版を上げるときは、中身を確認する

## OSLSのHTTP API

プラグインを使わず、生成されるステージを拡張して書ける。

```yaml
resources:
  extensions:
    HttpApiStage:
      Properties:
        DefaultRouteSettings:
          ThrottlingRateLimit: 20
          ThrottlingBurstLimit: 40
        RouteSettings:
          "POST /report-client-error":
            ThrottlingRateLimit: 1
            ThrottlingBurstLimit: 5
```

`provider.httpApi.metrics`を使う場合は、`DefaultRouteSettings`へ`DetailedMetricsEnabled: true`も書く。
拡張は、このキーを丸ごと置き換えるためである。
同じサービスで、この書き方と上記のプラグインを併用しない。プラグインが、後から上書きする。

## 設定漏れの検査

`scripts/check-api-throttling.js`が、認可の無いルートに設定があるかを見る。

```bash
node dev-standards/scripts/check-api-throttling.js fail serverless.yml
```

- 1つ目の引数は、`warn`（警告のみ）か`fail`（違反で失敗）である
- `js-yaml`が必要である
- APIキー（`private: true`）は認証ではないため、検査の対象にする
- Lambdaの中でトークンを検証するルートも、認可なしと判定する。API全体の既定を指定すれば、満たせる
- 関数URL、`DefinitionBody`で定義したAPI、別ファイルへ分割した`functions`は、検査しない

### 除外（理由が必須）

SAMは、関数の`Metadata`へ書く。

```yaml
Metadata:
  DevStandardsThrottlingExempt: "社内向けの検証用で、公開しない"
```

`serverless.yml`は、関数名か`METHOD /path`をキーにして書く。

```yaml
custom:
  devStandardsThrottlingExempt:
    "GET /health": "監視の疎通確認で、Lambdaは定数を返すだけ"
```

## 適用状況

対象は、公開APIを持つ参照側リポジトリである。対象の一覧は、[参照側リポジトリ一覧](../../ci-cd/test-quality/consumer-repositories/README.md)を正とする。
2027-01-01の追加の時点では、全リポジトリが未確認である。
