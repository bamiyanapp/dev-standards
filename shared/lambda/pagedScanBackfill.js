"use strict";

// DynamoDBのページング付きScan＋条件付きUpdateによる安全なバックフィル
// （karuta backend/pagedScanBackfill.jsを一般化。dev-standards#1832候補20）。
// 考え方の全体像はdocs/dynamodb-safe-backfill-pattern.md。
//
// dynamoPagination.jsと同じく、AWS SDKはrequireしない。クライアント（ddb）と
// コマンドクラスは呼び出し側から受け取る（symlink共有時にnode_modulesを解決できないため）。
//
// 引数:
//   ddb: sendメソッドを持つクライアント（DynamoDBDocumentClient等）
//   ScanCommand / UpdateCommand: 呼び出し側でrequireして渡すコマンドクラス
//   tableName: スキャン対象テーブル名
//   shouldSkip(item): trueを返すとそのアイテムは更新しない（既に補完済み等）。既定は全件対象
//   buildUpdate(item): UpdateCommandへ渡す入力オブジェクトを返す。Scan時点から実際の
//     Updateまでの間にライブトラフィックが先に書き込んでいた場合に備え、
//     ConditionExpression（例: "attribute_not_exists(newField)"）を必ず含めること。
//     含まない場合は、無条件上書きでライブ更新を消す事故を防ぐため例外を投げる
//   logLabel: 完了ログの先頭に出す文言（例: "Backfilled ttl"）
//   logger: ログ出力先（既定console）
//
// 戻り値: { updatedCount, skippedCount }（skippedCountは条件不一致＝ライブ側が先に書いた件数）
// 冪等性: shouldSkipとConditionExpressionにより、再実行しても2回目以降はほぼ何もしない。

async function pagedScanBackfill({ ddb, ScanCommand, UpdateCommand, tableName, shouldSkip = () => false, buildUpdate, logLabel = "Backfilled", logger = console }) {
  if (!ddb || typeof ddb.send !== "function" || typeof ScanCommand !== "function" || typeof UpdateCommand !== "function") {
    throw new Error("pagedScanBackfillには、ddbとScanCommand・UpdateCommand（呼び出し側でrequireしたもの）を渡してください。");
  }
  if (typeof buildUpdate !== "function") throw new Error("buildUpdateは必須です。");

  let updatedCount = 0;
  let skippedCount = 0;
  let exclusiveStartKey;

  do {
    const scanResult = await ddb.send(new ScanCommand({ TableName: tableName, ExclusiveStartKey: exclusiveStartKey }));
    for (const item of scanResult.Items || []) {
      if (shouldSkip(item)) continue;
      const update = buildUpdate(item);
      if (!update || !update.ConditionExpression) {
        throw new Error("buildUpdateの戻り値にはConditionExpressionが必須です（Scan後にライブトラフィックが書いた値を上書きしないため）。");
      }
      try {
        await ddb.send(new UpdateCommand(update));
        updatedCount++;
      } catch (error) {
        if (error.name === "ConditionalCheckFailedException") {
          skippedCount++;
          continue;
        }
        throw error;
      }
    }
    exclusiveStartKey = scanResult.LastEvaluatedKey;
  } while (exclusiveStartKey);

  logger.log(`${logLabel} for ${updatedCount} item(s), skipped ${skippedCount} item(s) already updated by live traffic.`);
  return { updatedCount, skippedCount };
}

module.exports = { pagedScanBackfill };
