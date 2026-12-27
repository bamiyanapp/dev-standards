"use strict";

// 基盤の失敗で止まったイシューの、救済対象の選定（dev-standards#2240）。
// 停止の仕組み（#2223）が開いたあと、止まった分を戻す。
//
// 対象の条件:
// - needs-humanが付いている
// - 付けたのがgithub-actions[bot]である（人が付けたものは、人の判断待ち）
// - 直前の実行が、基盤の失敗である
// - 救済の回数が、2回以下である

const MAX_RESCUES = 2;

function isRescueTarget(issue) {
  if (!(issue.labels || []).includes("needs-human")) return false;
  if (issue.needsHumanAddedBy !== "github-actions[bot]") return false;
  if (issue.lastFailureKind !== "infrastructure") return false;
  return (issue.rescueCount || 0) <= MAX_RESCUES;
}

function selectRescueTargets(issues) {
  return issues.filter(isRescueTarget);
}

// カナリア（試しの1回）を回すかどうか。
// 対象か、停止の記録があるときだけ回す。無駄な実行をしないためである
function shouldRunCanary({ targets, autoPaused }) {
  return targets.length > 0 || autoPaused === true;
}

module.exports = { MAX_RESCUES, isRescueTarget, selectRescueTargets, shouldRunCanary };
