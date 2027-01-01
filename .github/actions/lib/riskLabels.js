"use strict";

// 依存更新PRの risk: ラベルを、判定のたびに、最新の結果へ付け替える（dev-standards#2284）。
// これまでは足すだけで外さなかったため、古い判定の risk: high が残り、スマホのPR一覧で誤解を招いた。
// risk: high は、自動マージの判定（autoMergePolicy.js）も止める。古いラベルが残ると、実際に人の確認が要る状態になる。
// 付けるべき集合の決め方（planRiskLabelSync）は、純粋な関数にして、単体テストで守る。
// risk: で始まらないラベル（人が付けたものなど）には、触らない。
// ただし risk: high は、人やClaudeが手で付けることもある（dev-standards#2633）。手で付けたものは、
// 判定がLow・Mediumでも外さない。外すのは、この判定（github-actions[bot]）が付けたと確かめられるときだけである。

const LABELS = {
  high: { name: "risk: high", color: "d73a4a", description: "dependency-risk-summaryによるHigh Risk判定。Human Reviewが必須です" },
  medium: { name: "risk: medium", color: "fbca04", description: "dependency-risk-summaryによるMedium Risk判定。自動マージ対象（issue #685）だが要確認" },
  urgent: { name: "risk: urgent to merge", color: "0e8a16", description: "維持リスク（dependency-stale-risk-classifier.js）がHigh。放置の方が危険なため優先的にマージしてください" },
};
const LEVELS = ["low", "medium", "high"];
// この判定がラベルを付けるときの名義（呼び出し側は、既定のGITHUB_TOKENを使う）
const JUDGE_ACTOR = "github-actions[bot]";

// 判定の結果（{ level }）から、level を取り出す。low・medium・high 以外（結果が無い・読めない）は、null（不明）にする
function levelOf(result) {
  const level = result?.level;
  return LEVELS.includes(level) ? level : null;
}

// current: PRに今付いているラベル名の配列。riskResult: 適用リスクの判定。staleRiskResult: 維持リスクの判定
// 結果が不明（null）の軸は、触らない。判定が失敗した回に、前の正しいラベルを消さないためである
// 戻り値: { remove: 外すラベル名の配列, add: 足すラベル名の配列 }
function planRiskLabelSync(current = [], { riskResult, staleRiskResult } = {}) {
  const have = new Set(current);
  const remove = [];
  const add = [];
  const settle = (name, wanted) => {
    if (wanted && !have.has(name)) add.push(name);
    if (!wanted && have.has(name)) remove.push(name);
  };
  const apply = levelOf(riskResult);
  if (apply) {
    settle(LABELS.high.name, apply === "high");
    settle(LABELS.medium.name, apply === "medium");
  }
  const stale = levelOf(staleRiskResult);
  if (stale) settle(LABELS.urgent.name, stale === "high");
  return { remove, add };
}

const byName = (name) => Object.values(LABELS).find((label) => label.name === name);

// ラベルを最後に付けたのが、この判定かを確かめる。確かめられないときは、false（外さない側に倒す）
async function addedByJudge({ github, core, target, name }) {
  try {
    const events = await github.paginate(github.rest.issues.listEvents, { ...target, per_page: 100 });
    const last = events.filter((event) => event.event === "labeled" && event.label?.name === name).at(-1);
    if (!last) core.warning(`Label "${name}" を付けた記録が無いため、外しません`);
    else if (last.actor?.login !== JUDGE_ACTOR) core.info(`Label "${name}" は${last.actor?.login}が付けたため、外しません`);
    return last?.actor?.login === JUDGE_ACTOR;
  } catch (error) {
    core.warning(`Label "${name}" を付けた人を確かめられないため、外しません: ${error.message}`);
    return false;
  }
}

// ラベルの付け外しは、失敗しても、コメントの投稿を妨げない（警告にとどめる）
async function syncRiskLabels({ github, context, core, riskResult, staleRiskResult }) {
  const { owner, repo } = context.repo;
  const issue_number = context.payload.pull_request.number;
  let current = [];
  try {
    const { data } = await github.rest.issues.listLabelsOnIssue({ owner, repo, issue_number, per_page: 100 });
    current = data.map((label) => label.name);
  } catch (error) {
    core.warning(`PRのラベルの取得に失敗しました（足すだけにします）: ${error.message}`);
  }
  const plan = planRiskLabelSync(current, { riskResult, staleRiskResult });
  const { add } = plan;
  let { remove } = plan;
  // risk: highは自動マージを止めるため、手で付けたものを外さない
  const high = LABELS.high.name;
  if (remove.includes(high) && !(await addedByJudge({ github, core, target: { owner, repo, issue_number }, name: high }))) {
    remove = remove.filter((name) => name !== high);
  }
  for (const name of remove) {
    try {
      await github.rest.issues.removeLabel({ owner, repo, issue_number, name });
    } catch (error) {
      core.warning(`Label "${name}" の削除に失敗しました: ${error.message}`);
    }
  }
  for (const name of add) {
    const { color, description } = byName(name);
    try {
      await github.rest.issues.createLabel({ owner, repo, name, color, description });
    } catch (error) {
      core.info(`Label "${name}" の作成をスキップしました（既に存在する等）: ${error.message}`);
    }
    try {
      await github.rest.issues.addLabels({ owner, repo, issue_number, labels: [name] });
    } catch (error) {
      core.warning(`Label "${name}" の付与に失敗しました: ${error.message}`);
    }
  }
  return { remove, add };
}

module.exports = { LABELS, levelOf, planRiskLabelSync, syncRiskLabels };
