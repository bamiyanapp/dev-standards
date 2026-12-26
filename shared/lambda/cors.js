"use strict";

// CORSの許可オリジンの判定（dev-standards#1835。karuta#2185のcors.jsを共通化したもの）。
// 許可オリジンの一覧は、プロダクト側が持つ。API GatewayのCORS設定（serverless.ymlのcustom.allowedOrigins等）と
// 同じ内容になるため、片方だけを更新するとCORSが壊れる。一覧の一致は、shared/config/readYamlList.jsで
// テストする（docs/backend/api-data/serverless-api-hardening-checklist/README.md「CORSの許可オリジンの一致テスト」）。
//
// allowedOrigins: 許可するオリジンの配列。先頭は、許可されないオリジンのときに返す、既定のオリジン（本番）にする
// event: API Gatewayのイベント。リクエストの`origin`・`Origin`ヘッダーを見る
// 戻り値: 許可されたオリジンは、そのまま。それ以外は、allowedOriginsの先頭
function resolveAllowedOrigin(allowedOrigins, event) {
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0) {
    throw new Error("allowedOriginsは、1件以上の配列で指定してください");
  }
  const requestOrigin = event?.headers?.origin || event?.headers?.Origin;
  return allowedOrigins.includes(requestOrigin) ? requestOrigin : allowedOrigins[0];
}

module.exports = { resolveAllowedOrigin };
