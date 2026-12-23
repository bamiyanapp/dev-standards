"use strict";

// 識別子（例: メールアドレス）×当日日付の呼び出し回数をDynamoDBでアトミックに
// インクリメントし、1日あたりの上限を超えていないか確認する。課金・レート制限の
// ある外部API呼び出し（Gemini/OpenAI等）や、トークン発行回数の制限等に使う。
// UpdateItem（ADD + ConditionExpression）による単一リクエストでの読み取り・
// 条件判定・更新でレースコンディションを避ける。
//
// テーブルはパーティションキー1つ（keyAttributeで指定する文字列属性）のみを持ち、
// TTL（属性名"expiresAt"固定）を有効にしておくこと。呼び出し側リポジトリの
// serverless.yml等で、このテーブルへのdynamodb:UpdateItem権限を付与する必要がある。
//
// このファイル自体は@aws-sdk/client-dynamodbをrequireしない（あえてUpdateItemCommand
// クラスも呼び出し側から注入させる）。symlink経由で共有する場合、Node.jsの
// require()はシンボリックリンクの実体パス（dev-standards配下）を起点に
// node_modulesを探索するため、このファイル自身がnpmパッケージをrequireすると
// 呼び出し側（examination等）のnode_modulesにインストール済みのパッケージを
// 見つけられずMODULE_NOT_FOUNDになる。フロントエンド（Vite）側はresolve.
// preserveSymlinksで回避できるが、AWS Lambdaランタイムには同様の制御手段が
// 無いため、この汎用ロジック自体を完全に依存ゼロにすることで回避する。
//
// options:
//   ddb: DynamoDBClientインスタンス（呼び出し側で region 等を設定して渡す）
//   UpdateItemCommand: @aws-sdk/client-dynamodbのUpdateItemCommandクラス
//     （呼び出し側でrequireして渡す）
//   tableName: テーブル名
//   keyAttribute: パーティションキーの属性名（例: "emailDate"）
//   identifier: カウント対象の識別子（例: メールアドレス）。内部で
//     `${identifier}#YYYY-MM-DD`（UTC日付）へ変換してキーにする
//   limit: 1日あたりの上限
//   ttlSeconds: TTL（既定: 25時間＝60*60*25。日付境界をまたいだ集計漏れを
//     避けるため、単純な24時間ではなく1時間の余裕を持たせている）
//   windowSeconds: 指定すると、1日ではなく、この秒数の固定の窓（例: 300＝5分）ごとに数える
//     （総当たりの防止など、短い時間の試行回数の上限。dev-standards#1954）。キーは
//     `${identifier}#w${windowSeconds}#<窓の番号>`になる。窓の境目で、数え直しになる（滑る窓ではない）。
//     ttlSecondsの既定は、窓の長さ＋1時間になる。窓より短いTTLは、数え漏れになるため、窓の長さに引き上げる
//   now: 現在時刻（ミリ秒）を返す関数。既定はDate.now。テスト用
//   ※ 「正解でも断る」ためには、答えを確かめる前に、この関数を呼ぶこと。確かめたあとに数えると、
//     上限を超えたあとの正解が通り、総当たりの防止にならない
//
// 戻り値: 上限内であればtrue、上限に達していればfalse
async function incrementAndCheckDailyLimit({
  ddb,
  UpdateItemCommand,
  tableName,
  keyAttribute,
  identifier,
  limit,
  ttlSeconds,
  windowSeconds,
  now = Date.now,
}) {
  const nowMs = now();
  const key = windowSeconds
    ? `${identifier}#w${windowSeconds}#${Math.floor(nowMs / 1000 / windowSeconds)}`
    : `${identifier}#${new Date(nowMs).toISOString().slice(0, 10)}`;
  const ttl = windowSeconds ? Math.max(ttlSeconds ?? windowSeconds + 3600, windowSeconds) : (ttlSeconds ?? 60 * 60 * 25);
  const expiresAt = Math.floor(nowMs / 1000) + ttl;
  try {
    await ddb.send(
      new UpdateItemCommand({
        TableName: tableName,
        Key: { [keyAttribute]: { S: key } },
        UpdateExpression: "ADD #count :one SET expiresAt = :expiresAt",
        ConditionExpression: "attribute_not_exists(#count) OR #count < :limit",
        ExpressionAttributeNames: { "#count": "count" },
        ExpressionAttributeValues: {
          ":one": { N: "1" },
          ":limit": { N: String(limit) },
          ":expiresAt": { N: String(expiresAt) },
        },
      })
    );
    return true;
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") {
      return false;
    }
    throw error;
  }
}

/**
 * 固定の窓（windowSeconds）の、次の窓が始まるまでの秒数。「あとN分で、また試せる」の表示に使う。
 * 上限に達して断るとき、この秒数を切り上げて分にして、利用者に見せる
 */
function secondsUntilNextWindow(windowSeconds, nowMs = Date.now()) {
  const w = windowSeconds * 1000;
  return Math.ceil((w - (nowMs % w)) / 1000);
}

// ---- 認証なしの公開APIを、送信元IP単位で制限するための薄いラッパー（dev-standards#1406） ----
// 既存のincrementAndCheckDailyLimitのシグネチャは変えない。

/**
 * 送信元IPから、レート制限の識別子（`<name>#<送信元IP>`）を作る。
 * REST API（v1: event.requestContext.identity.sourceIp）と、HTTP API（v2: event.requestContext.http.sourceIp）の
 * 両方に対応する。IPを取れない場合は、固定の識別子（`<name>#unknown`）にする（例外を投げない）。
 * 識別子を固定文字列（例: `${name}#all`）にすれば、全体の総量の上限（IPを変えながら送られても、
 * 外部通知の送信数を使い切らないようにする）になる
 */
function rateLimitIdentifier(event, name) {
  const ctx = event?.requestContext;
  const ip = ctx?.http?.sourceIp ?? ctx?.identity?.sourceIp ?? "unknown";
  return `${name}#${ip}`;
}

/**
 * incrementAndCheckDailyLimitを呼ぶ。ただし、テーブルへのアクセス自体が失敗したときは、
 * onError（既定はconsole.error）で記録して、trueを返す（fail-open）。
 * レート制限の障害で、本来の機能を止めないためである。上限に達した場合（ConditionalCheckFailed）は、
 * 既存どおりfalseを返す。
 */
async function checkRateLimitFailOpen({ onError = console.error, ...options }) {
  try {
    return await incrementAndCheckDailyLimit(options);
  } catch (error) {
    onError("レート制限の確認に失敗したため、通します（fail-open）:", error);
    return true;
  }
}

/**
 * 認証なしの公開API向けの、レート制限の薄い包みを作る（dev-standards#1834。karuta#2188のrateLimit.jsを共通化したもの）。
 * 上限値の定義（プロダクト固有）以外の、次の処理をまとめる。
 * - テーブル名が空（ローカル開発・テスト等で環境変数が未設定）なら、制限しない（常にtrue）
 * - IP単位の上限（isWithinIpLimit）と、全体の総量の上限（isWithinGlobalLimit）を、呼び分ける
 * - テーブルへのアクセス失敗は、fail-open（checkRateLimitFailOpen）
 *
 * options:
 *   ddb / UpdateItemCommand / keyAttribute: incrementAndCheckDailyLimitと同じ
 *   tableName: テーブル名の文字列、または、呼び出し時に評価する関数（環境変数を、後から読むため。例: () => process.env.RATE_LIMIT_TABLE_NAME）
 *   onError: 記録の関数（既定: console.error）
 *
 * 戻り値: { isWithinIpLimit(event, { name, ip }), isWithinGlobalLimit({ name, global }) }
 *   どちらも、上限内ならtrue、上限に達していればfalse（呼び出し側で429を返す）
 */
function createRateLimiter({ ddb, UpdateItemCommand, tableName, keyAttribute, onError }) {
  async function checkLimit({ identifier, limit }) {
    const table = typeof tableName === "function" ? tableName() : tableName;
    if (!table) return true;
    return checkRateLimitFailOpen({ ddb, UpdateItemCommand, tableName: table, keyAttribute, identifier, limit, ...(onError ? { onError } : {}) });
  }
  return {
    isWithinIpLimit: (event, { name, ip }) => checkLimit({ identifier: rateLimitIdentifier(event, name), limit: ip }),
    isWithinGlobalLimit: ({ name, global }) => checkLimit({ identifier: `${name}#all`, limit: global }),
  };
}

module.exports = { incrementAndCheckDailyLimit, secondsUntilNextWindow, rateLimitIdentifier, checkRateLimitFailOpen, createRateLimiter };
