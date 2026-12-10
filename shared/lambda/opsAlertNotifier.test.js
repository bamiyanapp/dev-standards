"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { buildOpsAlertMessage, sendOpsAlert, translateAlarmReason, matchGuideBySuffix, formatAlarmGuideMessage, DEFAULT_GUIDE } = require("./opsAlertNotifier.js");

test("builds a message including app name, alarm name, state and reason", () => {
  const message = buildOpsAlertMessage({
    appName: "youtube-radar",
    alarmName: "transcriptApi-no-invocations",
    newState: "ALARM",
    reason: "Threshold Crossed: 1 datapoint was less than the threshold",
  });

  assert.equal(
    message,
    [
      "【運用アラート】",
      "アプリ: youtube-radar",
      "アラーム: transcriptApi-no-invocations",
      "状態: ALARM",
      "詳細: Threshold Crossed: 1 datapoint was less than the threshold",
    ].join("\n"),
  );
});

test("omits the reason line when reason is not provided", () => {
  const message = buildOpsAlertMessage({
    appName: "youtube-radar",
    alarmName: "transcriptApi-no-invocations",
    newState: "ALARM",
  });

  assert.equal(message, ["【運用アラート】", "アプリ: youtube-radar", "アラーム: transcriptApi-no-invocations", "状態: ALARM"].join("\n"));
});

test("sendOpsAlert posts to the LINE push endpoint with the message", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return { ok: true, status: 200 };
  };

  await sendOpsAlert({ message: "テスト通知", channelAccessToken: "token", userId: "user1", fetchImpl });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.line.me/v2/bot/message/push");
  assert.equal(calls[0].init.headers.authorization, "Bearer token");
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    to: "user1",
    messages: [{ type: "text", text: "テスト通知" }],
  });
});

test("sendOpsAlert throws when the LINE API responds with an error", async () => {
  const fetchImpl = async () => ({ ok: false, status: 500 });

  await assert.rejects(
    () => sendOpsAlert({ message: "テスト通知", channelAccessToken: "token", userId: "user1", fetchImpl }),
    /HTTP 500/,
  );
});

const REASON_2OF2 =
  "Threshold Crossed: 2 out of the last 2 datapoints [1.0 (10/12/26 06:21:00), 5.0 (10/12/26 06:16:00)] were greater than or equal to the threshold (1.0) (minimum 2 datapoints for OK -> ALARM transition).";
const GUIDES = [{ suffix: "-httpapi-5xx", title: "APIの5xx", cause: "原因の文", impact: "影響の文", action: "対応の文" }];
const alarm = (overrides = {}) => JSON.stringify({ AlarmName: "app-prod-httpapi-5xx", NewStateValue: "ALARM", StateChangeTime: "2026-12-10T07:33:00.000+0000", NewStateReason: REASON_2OF2, ...overrides });

test("translateAlarmReason: AWSの英語の理由を、日本語（日本時間）に直す", () => {
  const text = translateAlarmReason(REASON_2OF2);
  assert.match(text, /直近2期間のうち2期間で/);
  assert.match(text, /しきい値に達しました（しきい値: 1以上）/);
  assert.match(text, /1（12\/10 15:21）、5（12\/10 15:16）/);
});

test("translateAlarmReason: 1期間だけの理由も直す。直せない文言は、AWSの記載（英語）として添える。空は空", () => {
  assert.match(translateAlarmReason("Threshold Crossed: 1 datapoint [7.0 (09/12/26 23:53:00)] was greater than or equal to the threshold (1.0)."), /値が、しきい値に達しました/);
  assert.equal(translateAlarmReason("Something else happened"), "AWSの記載（英語）: Something else happened");
  assert.equal(translateAlarmReason(""), "");
  assert.equal(translateAlarmReason(undefined), "");
});

test("matchGuideBySuffix: アラーム名の末尾で、案内を探す。無ければnull", () => {
  assert.equal(matchGuideBySuffix("app-prod-httpapi-5xx", GUIDES), GUIDES[0]);
  assert.equal(matchGuideBySuffix("app-prod-other", GUIDES), null);
});

test("formatAlarmGuideMessage: ALARMを、原因・影響・対応つきの日本語にする", () => {
  const text = formatAlarmGuideMessage(alarm(), { guideFor: (name) => matchGuideBySuffix(name, GUIDES) });
  assert.match(text, /^【エラー通知】APIの5xx\n発生: 12\/10 16:33（日本時間）\n内容: /);
  assert.match(text, /■原因\n原因の文\n\n■影響\n影響の文\n\n■対応\n対応の文\n\nアラーム名: app-prod-httpapi-5xx$/);
});

test("formatAlarmGuideMessage: guideForを省略、またはnullを返すと、既定の案内を使う", () => {
  assert.match(formatAlarmGuideMessage(alarm()), new RegExp(`■原因\\n${DEFAULT_GUIDE.cause}`));
  assert.match(formatAlarmGuideMessage(alarm(), { guideFor: () => null }), /【エラー通知】運用アラーム/);
});

test("formatAlarmGuideMessage: ALARM以外・アラーム名なしは通知しない。JSONでない本文は、そのまま通知する", () => {
  assert.equal(formatAlarmGuideMessage(alarm({ NewStateValue: "OK" })), null);
  assert.equal(formatAlarmGuideMessage(alarm({ AlarmName: undefined })), null);
  assert.equal(formatAlarmGuideMessage(""), null);
  assert.equal(formatAlarmGuideMessage("手動のテスト"), "【システム通知】\n手動のテスト");
});

test("formatAlarmGuideMessage: 長い理由は切り詰める。時刻が不正ならそのまま出す", () => {
  const long = formatAlarmGuideMessage(alarm({ NewStateReason: "x".repeat(400) }));
  assert.match(long, /内容: .{0,320}…\n/);
  assert.match(formatAlarmGuideMessage(alarm({ StateChangeTime: "不明" })), /発生: 不明（日本時間）/);
});

test("既存のbuildOpsAlertMessageの出力は変わらない", () => {
  assert.equal(
    buildOpsAlertMessage({ appName: "a", alarmName: "b", newState: "ALARM", reason: "r" }),
    "【運用アラート】\nアプリ: a\nアラーム: b\n状態: ALARM\n詳細: r",
  );
});
