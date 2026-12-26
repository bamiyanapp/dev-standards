"use strict";

// リクエストボディの入力検証を行う小さな純粋関数群。外部パッケージには依存しない。
// いずれも失敗時は、statusCode: 400・code: "VALIDATION"を持つ例外を投げる。
// 例外のクラスは参照側ごとに異なってよい。参照側のルーターは、statusCodeだけを見て
// そのまま400へ変換できる。
// エラー文言には、入力値そのものを含めない（ログ・応答への個人情報の混入を避ける）。
// 上限値の目安: 名前100文字、メモ1000文字。

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
    this.statusCode = 400;
    this.code = "VALIDATION";
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requireObject(body) {
  if (!isPlainObject(body)) throw new ValidationError("リクエストボディはオブジェクトで指定してください");
  return body;
}

// 文字列・前後の空白を除いて空でない・max文字以下。前後の空白を除いた値を返す
function requireString(value, field, { max } = {}) {
  if (typeof value !== "string") throw new ValidationError(`${field}は文字列で指定してください`);
  const trimmed = value.trim();
  if (trimmed === "") throw new ValidationError(`${field}は必須です`);
  if (max !== undefined && trimmed.length > max) throw new ValidationError(`${field}は${max}文字以内で指定してください`);
  return trimmed;
}

// undefined・null・空文字（空白のみを含む）はnullを返す。それ以外はrequireStringと同じ
function optionalString(value, field, { max } = {}) {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  return requireString(value, field, { max });
}

// 有限の数値（NaN・Infinity・数値の文字列は拒否）。min・max（含む）の範囲と、integer（整数）を指定できる。
// ランキングの記録のような、匿名の公開書き込みAPIでは、ドメイン知識から導ける上限・下限を、
// 第一の防御線にする（docs/backend/api-data/anonymous-write-api-pattern.md）
function requireNumber(value, field, { min, max, integer = false } = {}) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new ValidationError(`${field}は数値で指定してください`);
  if (integer && !Number.isInteger(value)) throw new ValidationError(`${field}は整数で指定してください`);
  if (min !== undefined && value < min) throw new ValidationError(`${field}は${min}以上で指定してください`);
  if (max !== undefined && value > max) throw new ValidationError(`${field}は${max}以下で指定してください`);
  return value;
}

function requireBoolean(value, field) {
  if (typeof value !== "boolean") throw new ValidationError(`${field}は真偽値で指定してください`);
  return value;
}

function isRealDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// YYYY-MM-DD形式で、実在する日付。undefined・null・空文字はnullを返す
function optionalDate(value, field) {
  if (value === undefined || value === null || value === "") return null;
  const valid =
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    isRealDate(value);
  if (!valid) throw new ValidationError(`${field}はYYYY-MM-DD形式の日付で指定してください`);
  return value;
}

// 指定した項目のうち、ちょうど1つ（値がundefinedでないもの）が存在すること。存在した項目名を返す
function requireExactlyOneOf(body, fields) {
  const present = fields.filter((f) => body[f] !== undefined);
  if (present.length !== 1) throw new ValidationError(`${fields.join("・")}のうち、ちょうど1つを指定してください`);
  return present[0];
}

// スキーマ定義から検証関数を作る（dev-standards#2270）。
// 画面側とサーバー側で、同じスキーマを使うための形である。
// 外部パッケージに依存しないため、配布の制約（symlink・依存は製品側）に合う。
// 例: defineSchema({ name: { type: "string", required: true, max: 100 },
//                     count: { type: "number", min: 0, integer: true } })
function validateField(value, field, rule) {
  const missing = value === undefined || value === null;
  if (rule.type === "string") {
    return rule.required ? requireString(value, field, { max: rule.max }) : optionalString(value, field, { max: rule.max });
  }
  if (rule.type === "number") {
    if (missing && !rule.required) return null;
    return requireNumber(value, field, rule);
  }
  if (rule.type === "boolean") {
    if (missing && !rule.required) return null;
    return requireBoolean(value, field);
  }
  if (rule.type === "date") {
    const date = optionalDate(value, field);
    if (rule.required && date === null) throw new ValidationError(`${field}は必須です`);
    return date;
  }
  throw new Error(`未知の型です: ${rule.type}`);
}

function defineSchema(fields) {
  return function validate(body) {
    requireObject(body);
    const result = {};
    for (const [field, rule] of Object.entries(fields)) {
      result[field] = validateField(body[field], field, rule);
    }
    return result;
  };
}
module.exports = { ValidationError, requireObject, requireString, optionalString, requireNumber, requireBoolean, optionalDate, requireExactlyOneOf, defineSchema };
