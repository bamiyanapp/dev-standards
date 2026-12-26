import test from "node:test";
import assert from "node:assert/strict";
import { formatDate, formatDateTime, formatRelativeTime, formatTime } from "./formatDateTime.js";

// UTC 2026-08-29T10:15:00Z は、Asia/Tokyoで2026-08-29 19:15
const ISO = "2026-08-29T10:15:00.000Z";

test("日付・日時・時刻を、Asia/Tokyoで整形する", () => {
  assert.equal(formatDate(ISO), "2026/08/29");
  assert.equal(formatDateTime(ISO), "2026/08/29 19:15");
  assert.equal(formatTime(ISO), "19:15");
  assert.equal(formatDateTime(ISO, { seconds: true }), "2026/08/29 19:15:00");
});

test("入力はDate・数値・ISO文字列のどれでもよい", () => {
  const ms = Date.parse(ISO);
  assert.equal(formatDate(new Date(ms)), "2026/08/29");
  assert.equal(formatDate(ms), "2026/08/29");
});

test("タイムゾーンを指定できる", () => {
  assert.equal(formatDateTime(ISO, { timeZone: "UTC" }), "2026/08/29 10:15");
});

test("読めない入力は空文字列を返す", () => {
  assert.equal(formatDate("not-a-date"), "");
  assert.equal(formatDateTime(null), "");
  assert.equal(formatRelativeTime(undefined), "");
});

test("相対時刻は、nowを固定して確かめられる", () => {
  const now = Date.parse("2026-08-29T12:00:00.000Z");
  assert.equal(formatRelativeTime(now - 30000, { now }), "たった今");
  assert.equal(formatRelativeTime(now - 5 * 60000, { now }), "5分前");
  assert.equal(formatRelativeTime(now - 3 * 3600000, { now }), "3時間前");
  assert.equal(formatRelativeTime(now - 2 * 86400000, { now }), "2日前");
  assert.equal(formatRelativeTime(now + 2 * 86400000, { now }), "2日後");
  assert.equal(formatRelativeTime(now - 30 * 86400000, { now }), "2026/07/30");
});
