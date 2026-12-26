# 運用監視（サイレント障害検知）パターン（`shared/lambda/opsAlertNotifier.js`）

バックエンド以外の実行環境（自宅Raspberry Pi等）が完全に停止・クラッシュした場合を考える。AWS側には一切ログもリクエストも残らないため、通常のエラーログ監視では気づけない（youtube-radar issue #122由来）。CloudWatch Alarmで「想定間隔以上、期待するリクエスト/イベントが発生していない」こと自体を異常として検知する。SNS経由でLambdaを起動する。運用監視専用のLINE Bot（各プロダクトのユーザー向け通知Botとは別に、全プロダクト共通で1つ新規開設したもの）へ通知する。

<details>
<summary>CloudWatch→LINE通知フロー（mermaid図）</summary>

```mermaid
flowchart TD
    subgraph 検知
        Target[Raspberry Pi等の<br/>実行環境] -->|定期的に呼び出し| Metric[CloudWatch<br/>メトリクス]
        Metric --> Alarm{CloudWatch Alarm<br/>想定間隔以上<br/>呼び出しが無い}
    end
    subgraph 通知
        SNS[SNS Topic] --> Lambda[opsAlertLambda]
        Lambda --> Build[buildOpsAlertMessage]
        Build --> Send[sendOpsAlert]
        Send --> LINE[運用監視専用<br/>LINE Bot]
    end
    Alarm -->|TreatMissingData:<br/>breaching| SNS
```

</details>

![CloudWatch→LINE通知フロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/ops-monitoring-pattern-01.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)

**このファイル自体はnpmパッケージを`require`しない**（symlink経由で共有する場合の制約は[`daily-rate-limit-pattern.md`](../daily-rate-limit-pattern.md)参照）。SNSイベントのパース等、実際のLambdaハンドラの実装は呼び出し側に委ねる。


## 使い方

呼び出し側（プロダクトのbackend）でLambdaハンドラを実装する。

```js
// backend/src/opsAlertLambda.js（ESMプロジェクトの例）
import { buildOpsAlertMessage, sendOpsAlert } from "./opsAlertNotifier.js"; // symlink先

export async function handler(event) {
  for (const record of event.Records ?? []) {
    const alarm = JSON.parse(record.Sns.Message);
    const message = buildOpsAlertMessage({
      appName: "youtube-radar",
      alarmName: alarm.AlarmName,
      newState: alarm.NewStateValue,
      reason: alarm.NewStateReason,
    });
    await sendOpsAlert({
      message,
      channelAccessToken: process.env.OPS_ALERT_LINE_CHANNEL_ACCESS_TOKEN,
      userId: process.env.OPS_ALERT_LINE_USER_ID,
    });
  }
}
```


## serverless.ymlでの組み込み例

「想定間隔以上、期待するLambda（例: 定期的にポーリングを行うクライアントから呼ばれるAPI）の呼び出しが無い」ことを検知する例。`TreatMissingData: breaching`（メトリクス自体が存在しない＝呼び出しが無い状態を、閾値割れと同様に異常とみなす）が要点。

```yaml
resources:
  Resources:
    OpsAlertTopic:
      Type: AWS::SNS::Topic
      Properties:
        TopicName: ${self:service}-${sls:stage}-ops-alert

    TranscriptApiNoInvocationsAlarm:
      Type: AWS::CloudWatch::Alarm
      Properties:
        AlarmName: ${self:service}-${sls:stage}-transcriptApi-no-invocations
        Namespace: AWS/Lambda
        MetricName: Invocations
        Dimensions:
          - Name: FunctionName
            Value: ${self:service}-${sls:stage}-transcriptApi
        Statistic: Sum
        # 想定実行間隔（例: cronで10分ごと）に対して十分な余裕を持たせる。
        # 短すぎると正常な間隔のばらつきで誤検知する
        Period: 3600
        EvaluationPeriods: 1
        Threshold: 1
        ComparisonOperator: LessThanThreshold
        TreatMissingData: breaching
        AlarmActions:
          - !Ref OpsAlertTopic

functions:
  opsAlert:
    handler: src/opsAlertLambda.handler
    environment:
      OPS_ALERT_LINE_CHANNEL_ACCESS_TOKEN: ${env:OPS_ALERT_LINE_CHANNEL_ACCESS_TOKEN}
      OPS_ALERT_LINE_USER_ID: ${env:OPS_ALERT_LINE_USER_ID}
    events:
      - sns:
          arn: !Ref OpsAlertTopic
```
