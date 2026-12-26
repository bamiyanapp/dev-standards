# SPA（Vite + React + Bootstrap）+ Serverless Framework独自バックエンドAPIパターン（3 / 5）

```yaml
  QuizRoomConnectionsTable:
    Type: AWS::DynamoDB::Table
    Properties:
      TableName: my-app-connections
      AttributeDefinitions:
        - AttributeName: connectionId
          AttributeType: S
        - AttributeName: roomId
          AttributeType: S
      KeySchema:
        - AttributeName: connectionId
          KeyType: HASH
      GlobalSecondaryIndexes: # ルーム内の全接続を逆引きするために必要
        - IndexName: roomId-index
          KeySchema:
            - AttributeName: roomId
              KeyType: HASH
          Projection:
            ProjectionType: ALL
      BillingMode: PAY_PER_REQUEST
      TimeToLiveSpecification:
        AttributeName: ttl
        Enabled: true
  ```
- **リアルタイム双方向通信が必要な機能はAPI Gateway WebSocket**を使う（`$connect`/`$disconnect`ルート＋業務ルート）。接続ごとの状態（役割・所属ルーム等）はDynamoDBで管理し、ブロードキャストは接続一覧をQuery（GSI）した上で`ApiGatewayManagementApi`へ個別送信する。この接続管理・ブロードキャスト部分には共通ロジックがある。内容は、接続取得、GSIによるルーム内接続一覧Queryである。加えて、`GoneException`（410）時の接続レコード自動掃除を含む個別送信、複数接続への一括配信、役割ガード＋catch共通化のラッパーでもある。これは`shared/lambda/webSocketBroadcast.js`としてsymlink共有できる。[`shared-ui-components.md`](../../frontend/shared-ui-components/README.md)と同様の索引は無いため、本ファイルから直接参照する。業務メッセージの内容自体（`type`ごとのディスパッチ処理等）はこの共通化の対象外である。フロントエンド側の設計知見は[`websocket-client-reconnect-pattern.md`](../websocket-client-reconnect-pattern.md)を参照
- **IAMは`provider.iam.role.statements`に必要最小限のアクションのみ列挙する**。例えば`dynamodb:Scan/Query/GetItem/PutItem/UpdateItem`を用途ごとに区別する。他の関数を非同期起動する（`lambda:InvokeFunction`）等、循環参照が起きる権限は関数専用のIAMロールへ分離する
- ハンドラーはフラット配置（`src/`を必ずしも作らない）でよい。REST用（`handler.js`）・WebSocket用（`xxxHandler.js`）・共通レスポンス生成程度の粒度に分ける。REST（HTTPプロキシ統合）ハンドラ向けの共通CORSレスポンス生成関数がある（`jsonResponse`/`badRequest`/`notFound`/`serverError`）。これらは`shared/lambda/httpResponse.js`としてsymlink共有できる。API Gateway側でCORSを設定する構成（[`serverless-api-dynamodb-pattern.md`](../serverless-api-dynamodb-pattern/README.md)）ではなく、Lambda側でCORSヘッダーを付与する構成向け。CORSヘッダーが不要な内部API向けには、別名の`plainJsonResponse(statusCode, body)`がある。認証まわりの共通部品も用意している。`shared/lambda/bearerToken.js`の`extractBearerToken`は、Authorizationヘッダーからトークンを取り出す。`shared/lambda/sharedSecret.js`の`isSameSecret`は、共有シークレットを定数時間で比較する。ここで`===`は使わない。デプロイ時にシークレットをJSONへ書き出す処理は、汎用の`scripts/generate-config-from-env.js`を使う。`--out`と`キー=環境変数名`を渡す。テスト用のダミー生成は`--ensure-test`を付ける
- 単体テストは**vitest + `aws-sdk-client-mock`**。

  ```js
  import { mockClient } from 'aws-sdk-client-mock';
  import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';

  const ddbMock = mockClient(DynamoDBDocumentClient);

  beforeEach(() => { ddbMock.reset(); });

  it('...', async () => {
    ddbMock.on(ScanCommand).resolves({ Items: [...] });
    // ...
  });
  ```

  実AWSリソースへは接続せず、コマンド単位でモックする。テストファイルはハンドラーと同じディレクトリに併置する
