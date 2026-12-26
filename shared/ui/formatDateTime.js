// 日時表示の共通関数（dev-standards#2259）。
// 入力はDate・数値（ミリ秒）・ISO文字列のどれか。タイムゾーンの既定はAsia/Tokyo。
// 読めない入力は、空文字列を返す。画面に「Invalid Date」を出さないためである。
//
// 使い方:
//   import { formatDate, formatDateTime, formatRelativeTime } from "./formatDateTime.js"; // symlink
//   formatDate("2026-08-29T10:15:00Z") // => "2026/08/29"
//   formatDateTime("2026-08-29T10:15:00Z") // => "2026/08/29 19:15"
//   formatRelativeTime(Date.now() - 60000) // => "1分前"

const DEFAULT_TIME_ZONE = "Asia/Tokyo";

function toDate(value) {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function format(value, options, timeZone) {
  const date = toDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("ja-JP", { timeZone: timeZone || DEFAULT_TIME_ZONE, ...options }).format(date);
}

export function formatDate(value, { timeZone } = {}) {
  return format(value, { year: "numeric", month: "2-digit", day: "2-digit" }, timeZone);
}

export function formatDateTime(value, { timeZone, seconds = false } = {}) {
  return format(
    value,
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      ...(seconds ? { second: "2-digit" } : {}),
    },
    timeZone,
  );
}

export function formatTime(value, { timeZone } = {}) {
  return format(value, { hour: "2-digit", minute: "2-digit" }, timeZone);
}

// 相対時刻。nowはテストと表示の固定のために差し替えられる。
// 1週間以上離れたら、日付で出す。未来も同じ形で出す。
export function formatRelativeTime(value, { now = Date.now(), timeZone } = {}) {
  const date = toDate(value);
  if (!date) return "";
  const diffMs = date.getTime() - toDate(now).getTime();
  const absMinutes = Math.floor(Math.abs(diffMs) / 60000);
  if (absMinutes < 1) return "たった今";
  const suffix = diffMs < 0 ? "前" : "後";
  if (absMinutes < 60) return `${absMinutes}分${suffix}`;
  const hours = Math.floor(absMinutes / 60);
  if (hours < 24) return `${hours}時間${suffix}`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}日${suffix}`;
  return formatDate(date, { timeZone });
}
