"use strict";

// actionlintの結果から、既知の誤検知を取り除く（issue #1581・#2112・#2278）。
// npmパッケージ`actionlint`（WASM版、最新は2.0.6）は、古いactionlintから作られている。
// そのため、あとから追加されたGitHub Actionsの機能を、誤って指摘する。
//   - `vars`コンテキスト（リポジトリ変数・Organization変数。2023年に追加）:「undefined variable "vars"」
//   - `concurrency`の`queue`（待ち行列の長さ）:「unexpected key "queue" for "concurrency" section」
//   - 自己リポジトリ参照`$/`（実行中のコミットへ解決される。版の数字を書かないため、
//     Renovateの版上げPR自体が発生しない）:「specifying action "$/..." in invalid format」
// 新しいWASM版が出るまでの間、この指摘だけを取り除く。他の指摘は、そのまま残す。
// 新しい版へ上がって、誤検知が出なくなれば、このファイルは、不要になる（削除してよい）。

const VARS_FALSE_POSITIVE = /^undefined variable "vars"\./;
const CONCURRENCY_QUEUE_FALSE_POSITIVE = /^unexpected key "queue" for "concurrency" section\./;
const SELF_REFERENCE_FALSE_POSITIVE = /^specifying action "\$\/[^"]*" in invalid format because ref is missing\./;

function isVarsFalsePositive(result) {
  return result.kind === "expression" && VARS_FALSE_POSITIVE.test(String(result.message));
}

function isConcurrencyQueueFalsePositive(result) {
  return result.kind === "syntax-check" && CONCURRENCY_QUEUE_FALSE_POSITIVE.test(String(result.message));
}

function isSelfReferenceFalsePositive(result) {
  return result.kind === "action" && SELF_REFERENCE_FALSE_POSITIVE.test(String(result.message));
}

function filterKnownFalsePositives(results) {
  return results.filter(
    (result) =>
      !isVarsFalsePositive(result) && !isConcurrencyQueueFalsePositive(result) && !isSelfReferenceFalsePositive(result),
  );
}

module.exports = {
  filterKnownFalsePositives,
  isConcurrencyQueueFalsePositive,
  isSelfReferenceFalsePositive,
  isVarsFalsePositive,
};
