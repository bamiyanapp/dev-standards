"use strict";

// テーブル全体をScanし（ExclusiveStartKeyで全ページ）、条件つきのUpdateで補完するバックフィル
// （dev-standards#1833／#1832候補20。karuta#1960のpagedScanBackfill.jsを共通化したもの）。
// 資料: docs/backend/api-data/dynamodb-safe-backfill-pattern.md
//
// Scanから実際のUpdateまでの間に、ライブトラフィックが先に書き込むことがある。
// buildUpdateが返す入力に、`ConditionExpression: "attribute_not_exists(<対象>)"`のような
// 上書き防止の条件を必ず指定すること。条件が無い場合は、無条件上書きでライブ更新を
// 消す事故を防ぐため例外を投げる。条件に失敗した（ConditionalCheckFailedException）
// アイテムは、ライブトラフィックが先に書いたものとして、数えて、続ける。
// それ以外の例外は、投げる。
//
// dynamoPagination.jsと同じく、AWS SDKはrequireしない。クライアントとコマンドクラスは、
// 呼び出し側から受け取る（symlink共有時にnode_modulesを解決できないため）。
//
// options:
//   ddb: sendメソッドを持つクライアント（DynamoDBDocumentClient）
//   ScanCommand / UpdateCommand: @aws-sdk/lib-dynamodbのコマンドクラス（呼び出し側でrequireして渡す）
//   tableName: スキャン対象のテーブル名
//   shouldSkip(item): trueを返すと、そのアイテムは更新しない（既に補完済み等）。既定は全件対象
//   buildUpdate(item): UpdateCommandへ渡す入力。ConditionExpressionによる上書き防止が必須
//   logLabel: 完了ログの先頭に出す文言（例: "Backfilled ttl"）。既定は "Backfilled"
//   log: ログの出力先（既定: console.log。テスト用に差し替え可能）
//   logger: logの代わりに渡せる、logメソッドを持つオブジェクト（既定: console）
//
// 戻り値: 更新した件数（スキップ件数は完了ログに出る）
// 冪等性: shouldSkipとConditionExpressionにより、再実行しても2回目以降はほぼ何もしない。
function validateOptions({ ddb, ScanCommand, UpdateCommand, buildUpdate }) {
  if (!ddb || typeof ddb.send !== "function" || typeof ScanCommand !== "function" || typeof UpdateCommand !== "function") {
    throw new Error("pagedScanBackfillには、ddbとScanCommand・UpdateCommand（呼び出し側でrequireしたもの）を渡してください。");
  }
  if (typeof buildUpdate !== "function") throw new Error("buildUpdateは必須です。");
}

// 1件を更新する。条件に失敗した（ライブトラフィックが先に書いた）場合はfalseを返す
async function updateItem({ ddb, UpdateCommand, buildUpdate }, item) {
  const update = buildUpdate(item);
  if (!update || !update.ConditionExpression) {
    throw new Error("buildUpdateの戻り値にはConditionExpressionが必須です（Scan後にライブトラフィックが書いた値を上書きしないため）。");
  }
  try {
    await ddb.send(new UpdateCommand(update));
    return true;
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return false;
    throw error;
  }
}

async function pagedScanBackfill({ ddb, ScanCommand, UpdateCommand, tableName, shouldSkip = () => false, buildUpdate, logLabel = "Backfilled", log, logger = console } = {}) {
  validateOptions({ ddb, ScanCommand, UpdateCommand, buildUpdate });
  const writeLog = typeof log === "function" ? log : (message) => logger.log(message);
  let updatedCount = 0;
  let skippedCount = 0;
  let exclusiveStartKey;

  do {
    const scanResult = await ddb.send(new ScanCommand({ TableName: tableName, ExclusiveStartKey: exclusiveStartKey }));
    for (const item of scanResult.Items || []) {
      if (shouldSkip(item)) continue;
      if (await updateItem({ ddb, UpdateCommand, buildUpdate }, item)) updatedCount++;
      else skippedCount++;
    }
    exclusiveStartKey = scanResult.LastEvaluatedKey;
  } while (exclusiveStartKey);

  writeLog(`${logLabel} for ${updatedCount} item(s), skipped ${skippedCount} item(s) already updated by live traffic.`);
  return updatedCount;
}

module.exports = { pagedScanBackfill };
