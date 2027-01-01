# 運用監視（サイレント障害検知）パターン（shared/lambda/opsAlertNotifier.js）（2 / 3）

## 導入時の確認事項（デプロイ側）

`shared/lambda/*.js`をsymlinkで使う場合、デプロイ側で次を確認する。2つのプロダクトで、本番APIが約10日間止まった（#1386）。

- **デプロイジョブのチェックアウトに、`submodules: true`を指定する**。無いと、symlinkの実体が存在しない。`serverless package`は成功するが、zipにファイルが含まれない。デプロイ後、全関数が`Cannot find module`で起動に失敗する。CIは`submodules`ありで動くため、検知できない
- `deploy-serverless`複合actionは、デプロイ前にリンク切れのsymlinkを検知し、あれば失敗させる（`check-broken-symlinks`、既定で有効）
- **通知用Secretsを、デプロイステップの`env`へ渡す**。`serverless.yml`の`${env:OPS_ALERT_LINE_CHANNEL_ACCESS_TOKEN}`は、デプロイ時の環境変数から解決される。渡していないと、通知が常にスキップされる
- 生成したパッケージを展開し、ハンドラを読み込めることを検証する。`deploy-serverless`の`verify-package: true`で、デプロイ前に実行できる（`scripts/verify-lambda-package.js`）。`verify-package-forbid`でテストファイル等の混入も検出できる
- `deploy-serverless`を使わず、`cd.yml`で`npx serverless deploy`を直接呼ぶ場合は、`verify-lambda-package.js`を自分で呼ぶ。**呼び出し順は、`npx serverless package`、`verify-lambda-package.js`、`npx serverless deploy`である**。zip（`.serverless/<サービス名>.zip`）は、`serverless package`が作る。zipが無いと、スクリプトは、先に`serverless package`を実行するよう案内して、終了コード2で終わる（[#1573](https://github.com/bamiyanapp/dev-standards/issues/1573)）
- CDの失敗を通知する。CDの最後に、`if: failure()`のjobで`notify-cd-failure`複合actionを呼ぶ。失敗した工程の名前と直前に成功したrunも本文に載せるには、jobに`actions: read`を足す。成功に戻ったことの記録は、`status: success`で呼ぶ（[詳細](../../../ai-ops/automerge/reusable-workflows-reference/README.md)）。固定タイトルのissueへコメント（無ければ起票）し、LINEのトークンがあればLINEにも送る。スマートフォンのGitHubアプリへ通知が届く
- デプロイ後に、実際のAPIへ疎通確認する。`deploy-serverless`の`smoke-test-url`で、GETして200以外なら失敗させる。E2EがAPIをモックしている構成では、デプロイされたバックエンドの異常を、これ以外に検知できない。応答の中身まで確かめる標準は、[`post-deploy-smoke-test-pattern.md`](../../../ci-cd/cicd-security/post-deploy-smoke-test-pattern.md)にある
- 定期の健康チェックを用意する。作り方は[`ops-health-check-pattern.md`](../ops-health-check-pattern.md)を参照する。項目に、テスト用フラグの外し忘れを含め、開催中にオンなら、Issueで知らせる（[`ops-test-flag-pattern.md`](../ops-test-flag-pattern.md)）


## Lambdaのエラーを検知するアラーム

### Errorsアラームの限界

`AWS/Lambda`の`Errors`は、ハンドラが例外を外へ投げたときにしか増えない。API用のLambdaは、例外を捕捉して500や502を返す実装が一般的である。その場合、`Errors`は増えない。**`Errors`アラームだけでは、利用者に見えている失敗を検知できない**。次の5xxアラームと併用する。

### API Gatewayの5XXErrorアラーム

```yaml
    ApiGateway5xxAlarm:
      Type: AWS::CloudWatch::Alarm
      Properties:
        AlarmName: ${self:service}-${sls:stage}-api-5xx
        Namespace: AWS/ApiGateway
        MetricName: 5XXError   # HTTP APIは5xx（名前が異なる）。実際のメトリクス名を確認する
        Dimensions:
          - Name: ApiName
            Value: ${self:service}-${sls:stage}
        Statistic: Sum
        Period: 300
        EvaluationPeriods: 1
        Threshold: 1
        ComparisonOperator: GreaterThanOrEqualToThreshold
        TreatMissingData: notBreaching
        AlarmActions:
          - !Ref OpsAlertTopic
```

API種別（REST API・HTTP API）で、メトリクス名とディメンションが異なる。生成されたテンプレートと、CloudWatchのメトリクス一覧で確認する。

### 関数ごとの重複定義を避ける

関数ごとにほぼ同じ`AWS::CloudWatch::Alarm`を手書きすると、重複が増える。関数を追加するときに、追加を忘れることもある。`shared/lambda/errorAlarms.js`の`buildErrorAlarms()`で、`functions`のキー一覧から生成する。関数を足したとき、アラームも自動で増える。

```js
// alarms.js（serverless.ymlの `resources: ${file(./alarms.js)}` から読み込む）
const { buildErrorAlarms } = require("./errorAlarms.js"); // symlink先
module.exports = (serverless) =>
  buildErrorAlarms({ functionNames: Object.keys(serverless.service.functions), alarmActionTopic: "OpsAlertTopic", exclude: ["opsAlert"] });
```

- 追加の依存は無い。Serverless Frameworkのプラグインは、サプライチェーンの面で採用しない
- `TreatMissingData: notBreaching`である。呼び出しが無い間はエラーも無い。「呼び出しが無いこと」の検知（上の`Invocations`と`breaching`）とは、使い分ける
