# ブルーグリーン運用workflowテンプレート集（3 / 4）

## ルーティング実機検証ワークフロー（verify-bg-routing.yml）

CloudFront Functionsの重み付けルーティング・sticky Cookie挙動を、実際にデプロイ済みのCloudFront URLへHTTPリクエストを送って自動検証する。サンドボックス環境のネットワーク制限等で直接検証できない場合でも、インターネットに到達可能なGitHub Actionsランナーから実行できる。

検証する内容は以下4点。

1. Cookie無しでアクセスした場合、設定した重みのおおよその割合でcanaryが選ばれる
2. 一度付与されたCookieの値通りに2回目以降のアクセスが固定される
3. KVSの`force_stable`をtrueにすると、Cookieに関わらず常にstableになる
4. `/stable/`への明示アクセスは常にstableの内容を返す。また、以後のCookie無しアクセスもstableへ一時固定される。これは手動切り替えリンクパターンとの前方互換である。対応する仕様は次である。[`blue-green-stage-pattern.md`](../blue-green-stage-pattern/README.md)「CloudFront Functionsによる重み付けルーティング」のviewer-request関数仕様である

このworkflowは検証専用で、デプロイやKVSの既定値を変更する副作用を残さない（`force_stable`検証後は必ずfalseへ戻す）。レスポンス本文から変種を判別する`CANARY`・`STABLE`の文字列は、frontendのビルド時にモードに応じて埋め込むマーカー文字列に置き換える。既存のモード判定の仕組み（[`frontend-ui-conventions.md`](../../../frontend/frontend-ui-conventions/README.md)「主要画面へのバージョン表示」等）と合わせる。

コピー＆調整用テンプレート: [`examples/blue-green-verify-bg-routing.yml`](../../../examples/blue-green/blue-green-verify-bg-routing.yml)


## データ共有検証ワークフロー（verify-stage-data-sharing.yml）

stable/canaryは同一のデータストアを共有している。このことは中核要件である。前提となるガイドラインは次である。[`blue-green-stage-pattern.md`](../blue-green-stage-pattern/README.md)「DynamoDBスキーマ互換性ガイドライン（expand/contract方式）」である。本workflowは、一方のステージへ書き込んだデータが、もう一方のステージから読み取れることを実際のAPI呼び出しで検証する。

前提として、`deploy-backend-stage.yml`でstable・canary両方を先にデプロイしておくこと。検証対象が実際の本番データストアのため、検証用レコードには分かりやすいマーカーを付ける。確認後は対象ストアから直接削除する（通常のAPIにはdelete相当のエンドポイントが無いことが多いため、AWS CLI/SDKで直接削除する）。

コピー＆調整用テンプレート: [`examples/blue-green-verify-stage-data-sharing.yml`](../../../examples/blue-green/blue-green-verify-stage-data-sharing.yml)


## 手動per-stageデプロイワークフロー（deploy-backend-stage.yml / deploy-frontend-stage.yml）

通常の変更はCDパイプライン（mainマージ→`canary_queue_pending`キューイング→`promote-canary.yml`での定期反映）経由で届く。緊急修正やstable/canaryいずれかだけの単純な再デプロイが必要な場合向けに、手動実行できるper-stageデプロイworkflowを用意する。

backend側はcanaryへの直接デプロイがキューイング設計を素通りしてしまう事故が実際に起きた。canaryの`LastUpdatedTime`が書き換わり、昇格猶予期間の起点が意図せず前進してしまう事故である。このため`stage=canary`への直接デプロイは既定で禁止する。占有中（スタックが存在し`force_stable`でない）であればデプロイを停止するガードも入れる。`force`入力をtrueにすれば緊急時のみ素通りできる。occupancyガード自体はpromote-canary.yml側の設計に強く結びついたプロダクト固有ロジックである。このためreusable workflow化はしない。デプロイ実行部分のみ`deploy-serverless`複合action（dev-standards#756系列）を呼び出す。

コピー＆調整用テンプレート: [`examples/blue-green-deploy-backend-stage.yml`](../../../examples/blue-green/blue-green-deploy-backend-stage.yml)

frontend側はS3プレフィックス同期のみの単純な操作である。canaryスタック自体を作成・削除しないためLastUpdatedTimeへの影響が無く、occupancyガードは不要。S3同期＋CloudFrontキャッシュ無効化は現時点では呼び出し元にインラインで書く。`reusable-promote-canary.yml`のfrontend昇格ステップと重複している可能性がある。共通化の価値はdev-standards#1203で検討済みだが、本ドキュメント初版では見送り、必要になった時点で別issueとして起票する。

コピー＆調整用テンプレート: [`examples/blue-green-deploy-frontend-stage.yml`](../../../examples/blue-green/blue-green-deploy-frontend-stage.yml)
