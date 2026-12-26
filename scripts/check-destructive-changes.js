#!/usr/bin/env node
"use strict";

// デプロイ前の破壊的変更チェック（dev-standards#1832 候補7）。
// uchi-stock（scripts/check-destructive-changes.js）を一般化したもの。
// workflowへの組み込みは対象外で、CDのデプロイ直前にこのスクリプトを実行する想定。
// 資料: docs/infra-auth/lambda-api-firebase-auth-pattern/README.md「デプロイ運用」
//
// serverless printで現在と比較元（既定: HEAD）のserverless.ymlを解決し、
// CloudFormationリソースの削除・置き換えにつながる変更を検出する。
// 検出したら終了コード1でデプロイを止める。意図した変更はFORCE_DEPLOY=trueで通す
// （その前にバックアップを取ること。バックアップ自体はこのスクリプトの対象外）。
//
// 使い方:
//   node scripts/check-destructive-changes.js [--dir backend] [--config serverless.yml]
//                                             [--base HEAD] [--strict]
//   --dir     serverless.ymlのあるディレクトリ（既定: backend）
//   --config  設定ファイル名（既定: serverless.yml）
//   --base    比較元のgit参照（既定: HEAD。デプロイ対象コミットの1つ前等も指定できる）
//   --strict  設定の解決・比較元取得に失敗したら、警告して続行せず終了コード1にする
//             （既定はuchi-stock版と同じく警告して続行する。安全側に倒すなら--strict推奨）

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

// serverless printの出力からANSIエスケープと前後のノイズを取り除き、JSONを取り出す
function parseServerlessPrintOutput(output) {
  // eslint-disable-next-line no-control-regex, sonarjs/no-control-regex -- ANSIエスケープは、制御文字（ESC・CSI）で始まるため
  const clean = String(output).replace(/[\u001b\u009b][[()#;?]*(?:\d{1,4}(?:;\d{0,4})*)?[0-9A-ORZcf-nqry=><]/g, "");
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start === -1 || end < start) throw new Error("serverless printの出力にJSONが見つかりません");
  return JSON.parse(clean.slice(start, end + 1));
}

function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// 同じ論理IDのDynamoDBテーブル同士を比べ、置き換えになる変更の一覧を返す
function findTableChanges(logicalId, prevProps = {}, currProps = {}) {
  const warnings = [];
  if (prevProps.TableName !== currProps.TableName) {
    warnings.push(`DynamoDBテーブル "${logicalId}" のTableNameが "${prevProps.TableName}" から "${currProps.TableName}" へ変わっています`);
  }
  if (!sameJson(prevProps.KeySchema, currProps.KeySchema)) {
    warnings.push(`DynamoDBテーブル "${logicalId}" のKeySchemaが変わっています`);
  }
  if (!sameJson(prevProps.AttributeDefinitions, currProps.AttributeDefinitions)) {
    warnings.push(`DynamoDBテーブル "${logicalId}" のAttributeDefinitionsが変わっています`);
  }
  return warnings;
}

// 解決済み設定同士を比べ、データ消失につながりうる変更の一覧を返す（空なら問題なし）。
// DynamoDBテーブルは削除・TableName・KeySchema・AttributeDefinitionsの変更を見る。
// それ以外のリソースも、削除とType変更（置き換え）は検出する（uchi-stock版からの拡張）。
// 論理IDのリネームは「削除＋新規」として検出される。意図したリネームはFORCE_DEPLOYで通す。
function findDestructiveChanges(previousConfig, currentConfig) {
  const previous = previousConfig?.resources?.Resources || {};
  const current = currentConfig?.resources?.Resources || {};
  const warnings = [];
  for (const [logicalId, prev] of Object.entries(previous)) {
    const curr = current[logicalId];
    if (!curr) {
      warnings.push(`リソース "${logicalId}"（${prev.Type}）が削除されています`);
      continue;
    }
    if (prev.Type !== curr.Type) {
      warnings.push(`リソース "${logicalId}" のTypeが ${prev.Type} から ${curr.Type} へ変わっています（置き換え）`);
      continue;
    }
    if (prev.Type === "AWS::DynamoDB::Table") {
      warnings.push(...findTableChanges(logicalId, prev.Properties || {}, curr.Properties || {}));
    }
  }
  return warnings;
}

function parseArgs(argv) {
  const options = { dir: "backend", config: "serverless.yml", base: "HEAD", strict: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--strict") options.strict = true;
    else if (arg === "--dir" || arg === "--config" || arg === "--base") {
      const value = argv[++i];
      if (!value) throw new Error(`${arg} の値が未指定です`);
      options[arg.slice(2)] = value;
    } else {
      throw new Error(`不明な引数です: ${arg}`);
    }
  }
  return options;
}

// 設定ファイルをserverless printで解決する。execはテスト用に差し替え可能。
function resolveConfig({ dir, config, exec = execFileSync, env = process.env }) {
  const output = exec("npx", ["serverless", "print", "--config", config, "--format", "json"], {
    encoding: "utf8",
    cwd: dir,
    // スピナーや対話プロンプトを止める
    env: { ...env, SLS_INTERACTIVE_SETUP_ENABLE: "false" },
  });
  return parseServerlessPrintOutput(output);
}

// 本体。終了コードを返す（0: 問題なし・警告のみ、1: 破壊的変更あり、または--strictでの失敗）。
// depsはテスト用の差し替え口（exec / log / errorLog / env）。
function run(argv = [], deps = {}) {
  const { exec = execFileSync, log = console.log, errorLog = console.error, env = process.env } = deps;
  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    errorLog(error.message);
    return 1;
  }
  const fail = (message) => {
    if (options.strict) {
      errorLog(`${message}（--strictのためデプロイを止めます）`);
      return 1;
    }
    errorLog(`${message} チェックをスキップします`);
    return 0;
  };

  let currentConfig;
  try {
    log("現在の設定を解決しています...");
    currentConfig = resolveConfig({ dir: options.dir, config: options.config, exec, env });
  } catch (error) {
    return fail(`現在の設定を解決できませんでした: ${error.message}`);
  }

  // 比較元の設定を一時ファイルへ書き出して解決する。既存ファイルは上書きしない
  const previousName = options.config.replace(/(\.ya?ml)$/, ".old$1");
  const previousPath = path.join(options.dir, previousName);
  if (fs.existsSync(previousPath)) return fail(`${previousPath} が既に存在するため比較できません`);
  let previousConfig;
  try {
    const previousContent = exec("git", ["show", `${options.base}:./${options.config}`], {
      encoding: "utf8",
      cwd: options.dir,
    });
    fs.writeFileSync(previousPath, previousContent);
    log("比較元の設定を解決しています...");
    previousConfig = resolveConfig({ dir: options.dir, config: previousName, exec, env });
  } catch (error) {
    return fail(`比較元（${options.base}）の設定を取得・解決できませんでした: ${error.message}`);
  } finally {
    if (fs.existsSync(previousPath)) fs.unlinkSync(previousPath);
  }

  const warnings = findDestructiveChanges(previousConfig, currentConfig);
  if (warnings.length === 0) {
    log("破壊的変更は検出されませんでした");
    return 0;
  }
  errorLog("\n⚠️  破壊的変更が検出されました  ⚠️");
  for (const warning of warnings) errorLog(`- ${warning}`);
  errorLog("\nデータ消失につながる可能性があります。デプロイ前にバックアップを確認してください");
  if (env.FORCE_DEPLOY === "true") {
    errorLog("FORCE_DEPLOY=true のため、警告のうえ続行します");
    return 0;
  }
  errorLog("意図した変更であれば、FORCE_DEPLOY=true を設定して再実行してください");
  return 1;
}

if (require.main === module) {
  process.exitCode = run(process.argv.slice(2));
}

module.exports = { parseServerlessPrintOutput, findDestructiveChanges, parseArgs, resolveConfig, run };
