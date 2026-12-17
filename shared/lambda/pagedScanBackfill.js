"use strict";

// テーブル全体をScanし（ExclusiveStartKeyで全ページ）、条件つきのUpdateで補完するバックフィル
// （dev-standards#1833。karuta#1960のpagedScanBackfill.jsを共通化したもの）。
// 資料: docs/dynamodb-safe-backfill-pattern.md
//
// Scanから実際のUpdateまでの間に、ライブトラフィックが先に書き込むことがある。
// buildUpdateが返す入力に、`ConditionExpression: "attribute_not_exists(<対象>)"`のような
// 上書き防止の条件を必ず指定すること。条件に失敗した（ConditionalCheckFailedException）アイテムは、
// ライブトラフィックが先に書いたものとして、数えて、続ける。それ以外の例外は、投げる。
//
// dynamoPagination.jsと同じく、AWS SDKはrequireしない。クライアントとコマンドクラスは、
// 呼び出し側から受け取る（symlink共有時にnode_modulesを解決できないため）。
//
// options:
//   ddb: sendメソッドを持つクライアント（DynamoDBDocumentClient）
//   ScanCommand / UpdateCommand: @aws-sdk/lib-dynamodbのコマンドクラス（呼び出し側でrequireして渡す）
//   tableName: スキャン対象のテーブル名
//   shouldSkip(item): trueを返すと、そのアイテムは更新しない（既に補完済み等）
//   buildUpdate(item): UpdateCommandへ渡す入力。ConditionExpressionによる上書き防止を指定すること
//   logLabel: 完了ログの先頭に出す文言（例: "Backfilled ttl"）
//   log: ログの出力先（既定: console.log。テスト用に差し替え可能）
//
// 戻り値: 更新した件数
async function pagedScanBackfill({ ddb, ScanCommand, UpdateCommand, tableName, shouldSkip, buildUpdate, logLabel, log = console.log }) {
  let updatedCount = 0;
  let skippedCount = 0;
  let exclusiveStartKey;

  do {
    const scanResult = await ddb.send(new ScanCommand({ TableName: tableName, ExclusiveStartKey: exclusiveStartKey }));
    for (const item of scanResult.Items || []) {
      if (shouldSkip(item)) continue;
      try {
        await ddb.send(new UpdateCommand(buildUpdate(item)));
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

  log(`${logLabel} for ${updatedCount} item(s), skipped ${skippedCount} item(s) already updated by live traffic.`);
  return updatedCount;
}

module.exports = { pagedScanBackfill };
