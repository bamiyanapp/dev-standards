"use strict";

// 運用監視（CloudWatch Alarm経由でのサイレント障害検知、youtube-radar issue #122由来）が
// 発報した際に、どのアプリの何が異常かをLINEへ通知するための共有ロジック。ユーザー向け
// 通知用のLINE公式アカウント（各プロダクトが個別に持つもの）とは別に、運用監視専用の
// LINE公式アカウントを全プロダクト共通で1つ新規開設し、そこへ通知する想定。
//
// dailyRateLimit.js・clientErrorReporting.jsと同様、このファイル自体はnpmパッケージを
// requireしない（symlink経由で共有する場合、Node.jsのrequire()はシンボリックリンクの
// 実体パスを起点にnode_modulesを探索するため、呼び出し側のnode_modulesにあるパッケージを
// 見つけられずMODULE_NOT_FOUNDになる。詳細はdocs/backend/ops-integration/daily-rate-limit-pattern.md参照）。
// SNSイベントのパース等、実際のLambdaハンドラの実装は呼び出し側に委ねる。

// CloudWatch AlarmのSNS通知内容から、どのアプリの何が異常かが分かるLINEメッセージ本文を
// 組み立てる純粋関数。
function buildOpsAlertMessage({ appName, alarmName, newState, reason }) {
  return [
    "【運用アラート】",
    `アプリ: ${appName}`,
    `アラーム: ${alarmName}`,
    `状態: ${newState}`,
    reason ? `詳細: ${reason}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

// LINE Messaging APIのpushエンドポイントへメッセージを送信する。
async function sendOpsAlert({ message, channelAccessToken, userId, fetchImpl = fetch }) {
  const res = await fetchImpl("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${channelAccessToken}`,
    },
    body: JSON.stringify({ to: userId, messages: [{ type: "text", text: message }] }),
  });
  if (!res.ok) {
    throw new Error(`LINE通知の送信に失敗しました: HTTP ${res.status}`);
  }
}

// ---- 日本語の通知（原因・影響・対応つき。examination#1115由来、dev-standards#1724）----
// 既存のbuildOpsAlertMessage・sendOpsAlertは変えない。日本語で、原因・影響・対応を分けて通知したい
// 参照側が、追加で使う（任意）。アラーム名→案内（guide）の表と、Lambda関数名の表示名は、参照側が持つ。

const KNOWN_REASON_PATTERN =
  /Threshold Crossed: (\d+) (?:out of the last (\d+) )?datapoints? \[(.*?)\] (?:were|was) (not )?greater than or equal to the threshold \(([\d.]+)\)/;

// AWSの「10/12/26 07:28:00」（日/月/年 時:分:秒。UTC）を、日本時間の「12/10 16:28」にする
function toJst(text) {
  const m = /(\d{2})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):\d{2}/.exec(text);
  if (!m) return text;
  const [, day, month, year, hour, minute] = m;
  const utc = new Date(Date.UTC(2000 + Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute)));
  const jst = new Date(utc.getTime() + 9 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(jst.getUTCMonth() + 1)}/${pad(jst.getUTCDate())} ${pad(jst.getUTCHours())}:${pad(jst.getUTCMinutes())}`;
}

function formatDatapoints(raw) {
  return raw
    .split(/,\s*(?=[\d.]+ \()/)
    .map((point) => {
      const m = /^([\d.]+) \((.*)\)$/.exec(point.trim());
      return m ? `${Number(m[1])}（${toJst(m[2])}）` : point;
    })
    .join("、");
}

// AWSの理由（英語）を、日本語に直す。直せない文言は、AWSの記載（英語）として、そのまま添える
function translateAlarmReason(reason) {
  const text = String(reason ?? "");
  const m = KNOWN_REASON_PATTERN.exec(text);
  if (!m) return text === "" ? "" : `AWSの記載（英語）: ${text}`;
  const [, hit, total, points, not, threshold] = m;
  const span = total ? `直近${total}期間のうち${hit}期間で、` : "";
  const state = not ? "しきい値に達しませんでした" : "しきい値に達しました";
  return `${span}値が、${state}（しきい値: ${Number(threshold)}以上）。値（日時は日本時間）: ${formatDatapoints(points)}`;
}

const MAX_REASON_LENGTH = 300;

const clip = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);

// 時刻は、日本時間で表示する（ISO文字列でなければ、そのまま）
function formatJst(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("month")}/${get("day")} ${get("hour")}:${get("minute")}`;
}

// アラーム名の末尾（suffix）で、案内を探す。見つからなければ、null
function matchGuideBySuffix(alarmName, guides) {
  return guides.find((guide) => alarmName.endsWith(guide.suffix)) ?? null;
}

const DEFAULT_GUIDE = {
  title: "運用アラーム",
  cause: "CloudWatchのアラームが、発報しました。詳しい原因は、アラーム名と「内容」から判断します。",
  impact: "影響する機能は、アラーム名から判断します。",
  action: "もう一度、操作してください。続く場合は、アラーム名と時刻を、開発者に伝えてください。",
};

// SNSのMessage（CloudWatchアラームのJSON文字列）から、日本語の通知文を作る。
// 通知するのは、ALARM（発報）のときだけ。戻り値がnullなら、通知しない。
// JSONでないメッセージ（手動のテスト等）は、本文をそのまま通知する。
// guideFor(alarmName)は、{ title, cause, impact, action }を返す関数（参照側が渡す）。省略時は、既定の案内
function formatAlarmGuideMessage(rawMessage, { guideFor = () => DEFAULT_GUIDE } = {}) {
  let alarm;
  try {
    alarm = JSON.parse(rawMessage);
  } catch {
    return rawMessage ? `【システム通知】\n${clip(String(rawMessage), MAX_REASON_LENGTH)}` : null;
  }
  if (!alarm || typeof alarm !== "object" || !alarm.AlarmName) return null;
  if (alarm.NewStateValue !== "ALARM") return null;
  const guide = guideFor(String(alarm.AlarmName)) ?? DEFAULT_GUIDE;
  const lines = [`【エラー通知】${guide.title}`];
  if (alarm.StateChangeTime) lines.push(`発生: ${formatJst(alarm.StateChangeTime)}（日本時間）`);
  if (alarm.NewStateReason) lines.push(`内容: ${clip(translateAlarmReason(alarm.NewStateReason), MAX_REASON_LENGTH)}`);
  lines.push("", "■原因", guide.cause, "", "■影響", guide.impact, "", "■対応", guide.action, "", `アラーム名: ${alarm.AlarmName}`);
  return lines.join("\n");
}

module.exports = { buildOpsAlertMessage, sendOpsAlert, translateAlarmReason, matchGuideBySuffix, formatAlarmGuideMessage, formatJst, DEFAULT_GUIDE };
