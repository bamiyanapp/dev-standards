# サーバーレスAPIの堅牢化チェックリスト（3 / 4）

## 4. 外部API呼び出し（LLM等）

外部APIを呼ぶ処理に、タイムアウトとリトライがあるか確認する。無い場合、外部の応答が遅いとLambda自体がタイムアウトし、利用者には理由の分からない失敗として見える。

- タイムアウトは固定値ではなく、Lambdaの残り実行時間（`context.getRemainingTimeInMillis()`）から決める。リトライを入れてもLambda自体のタイムアウトに到達しないようにするためである
- リトライの対象は、429・5xx・接続エラーに限る。それ以外の4xxはリトライしない
- 回数は少なくする。利用者が画面の前で待っている処理では、最大1回を目安にする
- 利用回数を数えている場合、リトライでは回数を増やさない
- 最終的に失敗した場合、利用者へ返す文面を決めておく。外部APIのエラー本文をそのまま返さない

これらは`shared/lambda/deadlineRequest.js`の`requestWithDeadline`で実現できる。
- HTTP送信は持たない。呼び出し側が`send(signal)`を渡す
- 残り時間が足りなければ送信せずに失敗させる
- 失敗時のエラーは、最後の`statusCode`と試行回数を持つ。本文は`message`に含めない

レスポンスの文字化け対策は[`https-response-buffer-encoding-pattern.md`](../https-response-buffer-encoding-pattern.md)を参照する。API Gatewayのタイムアウトを超える処理は[`async-job-polling-pattern.md`](../../../infra-auth/async-job-polling-pattern.md)を使う。

### リクエストボディの入力検証

`shared/lambda/validation.js`の小さな検証関数で、ボディの型・必須・文字数上限を確認する。
- 次の関数を提供する。`requireObject`・`requireString`・`optionalString`・`requireNumber`
- 続きは、`requireBoolean`・`optionalDate`・`requireExactlyOneOf`である
- ログイン無しの公開書き込みAPIの対策は、[`anonymous-write-api-pattern.md`](../anonymous-write-api-pattern.md)を参照する
- 失敗時は`statusCode: 400`・`code: "VALIDATION"`の例外を投げる。エラー文言に入力値は含めない
- 上限値の目安は、名前100文字、メモ1000文字である

#### JSONとして正しいが、オブジェクトでないボディ

ボディが`null`のとき、`JSON.parse`は成功する。各ルートが`body.xxx`を読んだ時点で例外になり、500を返す。1つのプロダクトでは、10本のPOSTのうち8本が該当した。

500は、管理者への通知と5xxのアラームを動かす。不正な呼び出し1件で、本物の障害と見分けがつかない通知が出る。配列・数値・文字列は、例外にならず、空のボディと同じに扱われることがある。

ルートごとに守らず、ボディを読む共通の関数で400にする。直す場所は1か所で済む。

```js
const { ValidationError, requireObject } = require("./validation.js"); // symlink先

function parseBody(event) {
  if (!event.body) return {}; // ボディ無しは、空のオブジェクトとして扱う
  let parsed;
  try {
    parsed = JSON.parse(event.body);
  } catch {
    throw new ValidationError("JSONが不正です");
  }
  return requireObject(parsed); // null・配列・数値・文字列は、400になる
}
```

診断とAPIのテストでは、`null`・`[]`・`123`・`"x"`を定番の入力に加え、全ルートが400を返すことを確かめる。


## 5. 監視が実際に失敗を検知できるか

`AWS/Lambda`の`Errors`メトリクスは、ハンドラが例外を外へ投げた場合にしか増えない。API用のハンドラは例外を捕捉して500や502を返す実装が一般的で、その場合`Errors`は増えない。`Errors`のアラームだけでは、利用者に見えている失敗を検知できない。

確認方法は、ハンドラの`catch`節を見ることである。捕捉してエラー応答を返しているなら、API Gateway側の5xxメトリクスのアラームを併用する。監視の全体構成は[`ops-monitoring-pattern.md`](../../ops-integration/ops-monitoring-pattern/README.md)を参照する。5xxのアラーム例は同ドキュメントへ追加する予定である（issue #1386）。

通知先にSNSのEmail購読を使う場合、確認メールのリンクを開くまで通知は届かない。デプロイの成功は、通知が届くことを意味しない。


## 6. 設定値と個人情報

workflowや設定ファイルで、変数が未設定のときのフォールバックに実在の値（メールアドレス等）を書いていないか確認する。詳細は[`public-repo-no-pii-pattern.md`](../../../privacy-ops/public-repo-no-pii-pattern.md)を参照する。


## 続き

データの整合性（認可・同時更新・親子削除・GSI等）、エラー応答、IAM・デプロイの観点は[`serverless-api-integrity-checklist/README.md`](../serverless-api-integrity-checklist/README.md)にまとめる。
