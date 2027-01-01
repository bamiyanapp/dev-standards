# サーバーレスAPIの堅牢化チェックリスト（2 / 4）

## 3. 公開エンドポイントの防御

### スロットリング

認証の無いエンドポイントに、呼び出し回数の上限があるか確認する。クライアントエラー報告（[`client-error-reporting-pattern.md`](../../../frontend/client-error-reporting-pattern.md)）のような公開エンドポイントは、入力長の上限だけでは足りない。大量に呼ばれると、Lambdaの実行とログ保存の費用が増える。

用途別の標準値と、SAM・OSLSの設定例は、[`public-endpoint-throttling-pattern.md`](../public-endpoint-throttling-pattern.md)にある。

設定方法はAPIの種別（REST API・HTTP API）とデプロイツールにより異なる。設定後、反映されていることを確認する。CloudFormationで設定する場合は、生成されたテンプレートを見る。プラグインで設定する場合は、デプロイのログを見る。

設定漏れは、`scripts/check-api-throttling.js`で検知できる。使い方と除外の方法は、[同じ文書の「設定漏れの検査」](../public-endpoint-throttling-pattern.md#設定漏れの検査)を参照する。

利用者単位で回数を制限したい場合は[`daily-rate-limit-pattern.md`](../../ops-integration/daily-rate-limit-pattern.md)を使う。認証なしの公開APIを、送信元IP単位で制限する方法と、API Gatewayのスロットリングとの使い分けも、同じ文書にある。

### CORS

許可オリジンを自サイトのドメインに限定しているか確認する。全オリジン許可（`cors: true`等）のままにしない。

限定する際は、次の点を確認する。

- 許可ヘッダーに`Authorization`と`Content-Type`を含める。漏れると、Bearerトークンを付けるAPIがプリフライトで失敗する
- ローカル開発（`localhost`）から本番APIを呼ぶ運用をしている場合、その可否を決めて文書に書く
- 変更後、ブラウザ経由のE2Eで確認する。CORSの誤りはサーバー側のテストでは検知できない

### CORSの許可オリジンの一致テスト

許可オリジンの一覧は、Lambda側のコードと、API GatewayのCORS設定（`serverless.yml`の`custom.allowedOrigins`等）の、2か所に要る。
片方だけを更新すると、CORSが壊れる。
判定は`shared/lambda/cors.js`の`resolveAllowedOrigin(allowedOrigins, event)`を使い、一覧の一致は、テストで確かめる（[#1835](https://github.com/bamiyanapp/dev-standards/issues/1835)）。

```js
import { readFileSync } from "node:fs";
import { readYamlList } from "../dev-standards/shared/config/readYamlList.js";
import { ALLOWED_ORIGINS } from "./cors";

it("許可オリジンが、serverless.ymlのcustom.allowedOriginsと一致する", () => {
  expect(ALLOWED_ORIGINS).toEqual(readYamlList(readFileSync(new URL("./serverless.yml", import.meta.url), "utf8"), "allowedOrigins"));
});
```

キーが見つからない場合は、例外になる。空の一覧同士で、テストが通ることはない。
CSPなど、同じ型の「コードとYAMLの一覧の一致」にも、使える。

### 共有シークレットの比較

サーバー間の内部APIを共有シークレットで守る場合、通常の文字列比較（`===`）を使わない。`shared/lambda/sharedSecret.js`の`isSameSecret()`を使う。期待値が未設定のときに必ず不一致を返す点も、この関数が担保する。
