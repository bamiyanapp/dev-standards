# ブルーグリーン（stable/canary）デプロイパターン（2 / 6）

## CloudFront Functionsによる重み付けルーティング

viewer-request/viewer-response関数と、ルーティング状態を保持するCloudFront KeyValueStore（KVS）を使う。

- KVSに重み（既定キー`canary_weight`、未設定時は低い割合を既定にする）と強制切り替えフラグ（既定キー`force_stable`）を持たせる。さらに、canaryスタックの存在フラグ（既定キー`canary_exists`、後述）も持たせる
- viewer-request関数: `canary` Cookieが無い場合、KVSの重みに従ってstable/canaryを抽選する。抽選結果に応じてURIへプレフィックスを付与する。ただし`force_stable`がtrueの場合は、Cookieに関わらず常にstableにする
- viewer-response関数: 新規抽選が発生した場合のみ（`force_stable`による強制時は発生しない）canary Cookie（例: Max-Age=1週間）を付与する
- 明示的に`/stable/`または`/canary/`で始まるリクエストは重み付け抽選を行わずそのまま通す（手動切り替えリンクパターン、[`shared-ui-components.md`](../../../frontend/shared-ui-components/README.md)参照、との前方互換のため）
- KVSの初期値は、CloudFormationの`AWS::CloudFront::KeyValueStore`では設定できない。`ImportSource`はS3からの一括インポートのみに対応し、個別キーの初期値指定はできないためである。スタックデプロイ後に`aws cloudfront-keyvaluestore` CLIで未設定のキーのみ初期値を設定する（既存の値は上書きしない）
- 関数コードはCloudFormationテンプレート内に直接インラインで記述する。Serverless Framework系ツールの`${file(...)}`変数は拡張子が`.js`/`.cjs`のファイルをNode.jsモジュールとして`require()`してしまう。`module.exports`を持たない素のCloudFront Functionsハンドラでは、この結果空オブジェクトが設定される不具合を引き起こすため
- **canaryスタックが存在しない状態での`/canary/`明示アクセス対策**: 前述の明示アクセス時のそのまま通す仕組みは、canaryアプリが起動した後のエラーにのみ機能する。手動切り替えリンクパターン・ErrorBoundaryの`fallbackUrl`経由の遷移がこれに該当する。canaryスタック自体が存在しない状態（昇格直後でまだ新規canaryが作られていない等）を考える。この状態で`/canary/`へ明示アクセスすると、S3に対応するオブジェクトが無く`index.html`自体を取得できない。この場合、アプリ側のフォールバック機構が発火する前に白画面になってしまう（karuta#1489）。対策として、KVSに`canary_exists`キーを新設する。canaryのデプロイ・削除に合わせて更新する（デプロイ成功時に`true`、削除時に`false`）。viewer-request関数は`/canary/`への明示アクセス時にこのキーを確認する。`true`でなければ`/stable/`への明示アクセスと同様に扱う。stableへ読み替え固定する

### テンプレート（コピー＆調整用）

以下はkarutaの実装（issue #759）から、プロダクト固有のコメント・issue番号を除いて一般化したものである。KVSキー名（`canary_weight`・`force_stable`）は上記の既定キーと一致させている。別名にする場合は該当箇所を書き換える。CloudFormationテンプレートの`FunctionCode: |`直下へそのまま貼り付けて使う。

- **viewer-request関数**: [`examples/blue-green-viewer-request.js`](../../../examples/blue-green/blue-green-viewer-request.js)
- **viewer-response関数**: [`examples/blue-green-viewer-response.js`](../../../examples/blue-green/blue-green-viewer-response.js)


## backendの並行stageデプロイ

DynamoDBテーブル等のステートフルリソースを専用スタックへ分離済みであれば、backend自体はstageに依存しない構成にできる。

- IAMポリシー・環境変数のテーブル名等を固定文字列にし、stage名を含めない
- `<デプロイツール> deploy --stage <任意の名前>`で、コード変更無しにそのままデプロイできる。独立したCloudFormationスタック（例: `<service>-stable`・`<service>-canary`）として作成される
- 既存の本番運用（明示的なstage指定の無い既定stage等）には一切影響しない。デプロイ単位が完全に独立したCloudFormationスタックのため


## canaryデプロイの日次バッチ化（issue #773でkaruta#1449を一般化）

当初はmainマージ毎に即座にcanaryへデプロイし、既に進行中のcanaryトライアルがあればキュー待ちにする方式（カナリア直列化）だった。この方式には、頻繁なマージがあるほどcanaryトライアルが細切れに入れ替わり、1回あたりの検証に使える時間が実質的に短くなる問題があった。これを解消するため、canaryへのデプロイをmainマージ毎から日次バッチへ変更する。

- mainへのマージをトリガーとするCDワークフローは、KVSの`canary_queue_pending`をtrueにするだけで、canaryへの実デプロイは行わない
- 自動昇格ワークフロー（下記）の定期実行時、canaryが空いている（スタックが存在しない、または`force_stable=true`でロールバック済み）状態でキュー待ちがあれば処理する。その時点の最新main HEADを新しいcanaryとしてデプロイし、キューを解放する
- これにより、1日の間に複数回マージされても、canaryへの反映は1日1回にまとまる。専用のジョブキューサービスを新設せず、既存のKVSを状態保持先として再利用する点は変わらない
