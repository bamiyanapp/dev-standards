# 運用監視（サイレント障害検知）パターン（shared/lambda/opsAlertNotifier.js）（3 / 3）

## 通知先

- 日本語で、原因・影響・対応に分けて通知したい場合は、[`ops-alert-guide-pattern.md`](../ops-alert-guide-pattern.md)を使う
- LINE公式アカウントを用意できるまでの暫定として、SNSのEmail購読を使える。**確認メールのリンクを開くまで、購読は有効にならない**。デプロイが成功しても、通知が届くことは意味しない
- 本番の通知先は、運用監視専用のLINE Botである（次の節）


## Lambda@Edgeの監視

Lambda@Edgeは、実行リージョンごとに関数のレプリカが作られる。レプリカの名前は`us-east-1.<関数名>`である。`AWS/Lambda`のメトリクスは、リージョンごとに分かれる。全リージョンにアラームを張るのは現実的でない。

そこで、`AWS/CloudFront`名前空間のメトリクスを使う。ディストリビューション単位で、`us-east-1`に集約して出る。一時workflowで`aws cloudwatch list-metrics`を実行して確認した（確認日: 2026-11-21）。

- 次のメトリクスが存在する。ディメンションは`DistributionId`と`Region`である
  - `4xxErrorRate`・`5xxErrorRate`・`TotalErrorRate`
  - `Requests`・`BytesDownloaded`・`BytesUploaded`
  - `LambdaLimitExceededError`
- CloudFront Functionsのメトリクスもある。`FunctionInvocations`・`FunctionComputeUtilization`・`KvsReadRequests`である。ディメンションは`DistributionId`・`FunctionName`・`Region`である
- `LambdaExecutionError`・`LambdaValidationError`は、一覧に無かった。エラーが無い間は、メトリクス自体が出ないと考えられる。存在は未確認である
- 実行リージョン側の`AWS/Lambda`は、`us-east-1`と`us-west-2`に40系列ずつあった。`eu-west-1`と`ap-northeast-1`には無かった。メトリクス名は`Invocations`・`Errors`・`Duration`・`Throttles`・`ConcurrentExecutions`である。リージョンへの分布は、利用者の所在で変わる

アラームの第一候補は、`AWS/CloudFront`の`5xxErrorRate`である。`LambdaLimitExceededError`も使える。追加料金の要否は、未確認である。


## 運用監視専用LINE Botについて

各プロダクトが持つユーザー向け通知用のLINE公式アカウントとは別に、**運用監視専用のLINE公式アカウントを全プロダクト共通で1つ新規開設**する。LINE Developersコンソール（スマートフォンのブラウザから操作可能）から作成し、チャンネルアクセストークンと通知先のユーザーIDを取得する。

GitHub Secrets自体はリポジトリ単位でしか登録できないため、共通化されるのはLINE公式アカウント（と、そこへ送るためのメッセージ組み立て・送信ロジック）のみである。各プロダクトは自身のリポジトリのGitHub Secretsへ登録する。同じ値を`OPS_ALERT_LINE_CHANNEL_ACCESS_TOKEN`・`OPS_ALERT_LINE_USER_ID`として個別に登録する。

メッセージに`appName`を含めているのは、1つのLINE Botに複数プロダクトからの通知が届くため、どのアプリの異常かをひと目で区別できるようにするため。


## 設計上の要点

- `buildOpsAlertMessage`は通知文を組み立てる純粋関数である。CloudWatch AlarmのSNSメッセージ（`AlarmName`・`NewStateValue`・`NewStateReason`）から組み立てる。`sendOpsAlert`はLINE Messaging APIへの送信のみを行う。SNSイベント自体のパース（`event.Records`のループ等）はプロダクトごとのLambdaハンドラに委ねる
- 「異常発生（ALARM）」だけでなく「復旧（OK）」でも同じLambdaが呼ばれるため、`newState`をメッセージに含めることで復旧報告も兼ねる
- CloudWatch Alarmの`Period`・`EvaluationPeriods`は、監視対象の正常な実行間隔のばらつきを考慮する。短すぎて誤検知しない値にする（cronの実行間隔そのものではなく、十分な余裕を持たせた値にする）

## アプリ側で捕まえたエラーの管理者通知（`shared/lambda/adminAlertNotifier.js`）

CloudWatch Alarm 経由の監視とは別に、アプリ自身が例外を捕まえた時点で管理者へ知らせる部品である。machiasobi の backend・bot 複製を一般化した（issue #1832 候補17）。

- `createAdminNotifier({ repo, push, mailer, appName, gapSec, now })` が、`(kind, where)` を受け取る通知関数を返す
- 同じ種別・場所は既定で10分に1回まで（`repo.claimAlert(key, nowSec, gapSec)` で間隔を原子的に取る。DynamoDB の条件付き書き込み等で実装する）
- 経路は LINE push・メール・両方から、実行時の設定（`repo.getAlertSettings()`）で選べる。設定が無い・不正なときは LINE だけに倒す
- 通知先は実行時のDBにだけ保存し、リポジトリには置かない。本文には種別・場所・時刻だけを載せ、エラー本文や個人情報は載せない
- 通知の失敗や通知先の未登録で、本来の処理は止めない。経路ごとの失敗は、他の経路に影響しない
- LINE push とメール送信の実体は参照側から注入する（このファイルは npm パッケージを require しない）
