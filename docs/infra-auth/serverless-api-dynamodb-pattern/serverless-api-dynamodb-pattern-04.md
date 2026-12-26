# サーバーレスAPI構成パターン（API Gateway + Lambda + DynamoDB + SAM）（4 / 6）

## 個人に結びつく項目の保持期間

単一テーブルに複数の種別の項目を置くと、一部の種別だけ期限を付け忘れても気づきにくい。machiasobiでは、期限の無い種別が2系統見つかった（[#1958](https://github.com/bamiyanapp/dev-standards/issues/1958)）。

### 書き込みの時点で期限を付ける

- 個人に結びつく項目は、書き込みの時点で`expiresAt`（UNIX時刻の秒、数値型）を付ける。あとから、まとめて付けない
- テーブル側は、`TimeToLiveSpecification`でTTLを有効にし、TTL属性に`expiresAt`を指定する。片方だけでは、項目は消えない
- 回数の数え上げなど、`UpdateItem`で項目を新しく作る処理でも、同じ更新の中で`expiresAt`を付ける
- TTLによる削除は遅れることがある。期限切れの項目を使わせない場合は、読み取り側でも`expiresAt`を確かめる

### 接頭辞と保持期間を1か所に書く

項目の種別は、キーの接頭辞で分かれる。接頭辞の一覧と、それぞれの保持期間を、プロダクトのプライバシーの文書（`docs/privacy.md`）に、1か所で書く。ほかの文書には書き写さず、リンクする。

次は書き方の例である。接頭辞と期間は架空のものである。

| 接頭辞 | 内容 | 個人に結びつくか | 保持期間 |
|---|---|---|---|
| `XXX#` | 利用者の操作の履歴 | 結びつく | 書き込みから30日 |
| `YYY#` | 利用者ごとの回数の数え上げ | 結びつく | 書き込みから2日 |
| `ZZZ#` | 全員に同じ内容を見せる設定 | 結びつかない | 期限なし（理由: 運用中ずっと使うため） |

一覧への追記漏れは、CIで検知できる。その場合は、一覧を`docs/retention.json`に書き、`docs/privacy.md`からリンクする。
書き方は、[`dynamodb-key-retention-check.md`](../../backend/api-data/dynamodb-key-retention-check.md)を参照する。

### 期限の付け忘れを棚卸しする

接頭辞ごとに、`expiresAt`の無い項目の件数を数える。項目の値もキーも、読み出して表示しない。出力は、接頭辞と件数だけにする。

- `Scan`に`Select: "COUNT"`を指定すると、項目の中身は返らず、件数だけが返る
- 絞り込みには、`begins_with(PK, :prefix) AND attribute_not_exists(expiresAt)`を使う（キーの属性名が`PK`の場合）
- 結果は1MBごとに分かれる。`LastEvaluatedKey`が無くなるまで繰り返し、`Count`を合計する
- 一覧のどの接頭辞にも当たらない項目の件数も数える。0件でなければ、一覧への追記が漏れている
- 個人に結びつく接頭辞で1件以上あれば、書き込みの処理を直す。そのあとで、残っている項目の扱いを決める

### 新しい接頭辞を足すときの確認項目

- [ ] 一覧（プライバシーの文書、または`docs/retention.json`）に、接頭辞・内容・保持期間を追記した
- [ ] 個人に結びつく場合、その接頭辞で書き込むすべての処理で、`expiresAt`を付けた
- [ ] 期限なしにする場合、その理由を一覧に書いた
- [ ] 棚卸しの対象に、その接頭辞を入れた


## SAMテンプレートの要点

- `Globals.Function.Environment.Variables`にテーブル名・`GOOGLE_CLIENT_ID`・`SESSION_SECRET`をまとめて定義する。各Lambda関数（本パターンでは単一）へ自動的に環境変数として渡す
- `SESSION_SECRET`は`Parameters`に`NoEcho: true`の文字列パラメータ（例: `SessionSecret`）として定義する。`GoogleClientId`と同様に`sam deploy --parameter-overrides`で値を注入する（値の生成・登録手順は下記「CI/CDのデプロイ固有事項」参照）。`AWS::SecretsManager::Secret`の`GenerateSecretString`による自動生成という方法もある。しかしデプロイ実行用IAMユーザーに`secretsmanager:GetRandomPassword`権限が無いと失敗する。そのため標準としては採用しない
- フロントエンド配信（S3 + CloudFront）も同一テンプレートに含める
  - S3バケットは`PublicAccessBlockConfiguration`で完全非公開にする。CloudFrontの**Origin Access Control**（OAC、Origin Access Identity の後継）経由でのみ読み取りを許可する
  - SPAのクライアントサイドルーティング（`react-router-dom`の`BrowserRouter`）向けの設定である。CloudFrontの`CustomErrorResponses`でS3の403/404を200の`index.html`へフォールバックさせる
- `sam deploy --resolve-s3`で、SAMのデプロイ管理用S3バケットを自動作成・再利用させる（手動でのバケット管理が不要）
