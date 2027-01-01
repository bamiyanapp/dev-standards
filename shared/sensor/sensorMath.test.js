import test from "node:test";
import assert from "node:assert/strict";
import { angularVelocity, finiteOr, normalizeAngleDelta } from "./sensorMath.js";

test("finiteOr: 有限な数値は、そのまま通す（0・負の値も）", () => {
  assert.equal(finiteOr(3.5), 3.5);
  assert.equal(finiteOr(0), 0);
  assert.equal(finiteOr(-2), -2);
});

test("finiteOr: NaN・無限大は、既定値（0）か、指定した値にする", () => {
  assert.equal(finiteOr(Number.NaN), 0);
  assert.equal(finiteOr(Infinity), 0);
  assert.equal(finiteOr(-Infinity), 0);
  assert.equal(finiteOr(Number.NaN, 7), 7);
});

test("finiteOr: 数値でない値（null・undefined・文字列・オブジェクト）は、指定した値にする", () => {
  for (const value of [null, undefined, "5", {}, []]) {
    assert.equal(finiteOr(value, 9), 9, String(value));
  }
});

test("normalizeAngleDelta: -180より大きく180以下の範囲に丸める", () => {
  const cases = [
    [0, 0], [90, 90], [-90, -90], [180, 180], [-180, 180],
    [181, -179], [-181, 179], [359, -1], [-359, 1],
    [360, 0], [-360, 0], [540, 180], [-540, 180], [720, 0],
  ];
  for (const [input, expected] of cases) {
    assert.equal(normalizeAngleDelta(input), expected, `${input}度`);
  }
});

test("normalizeAngleDelta: 有限でない差は0にする。-0を返さない", () => {
  for (const value of [Number.NaN, Infinity, -Infinity, undefined, null, "10"]) {
    assert.equal(normalizeAngleDelta(value), 0, String(value));
  }
  assert.equal(normalizeAngleDelta(-0), 0);
  assert.equal(normalizeAngleDelta(-360), 0);
});

test("angularVelocity: 変化量を時間で割る", () => {
  assert.equal(angularVelocity(0, 90, 1), 90);
  assert.equal(angularVelocity(10, 20, 0.5), 20);
  assert.equal(angularVelocity(20, 10, 0.5), -20);
});

test("angularVelocity: ±180度の境界をまたいでも、短い方の向きで計算する（kingyo#218）", () => {
  assert.equal(angularVelocity(179, -179, 1), 2);
  assert.equal(angularVelocity(-179, 179, 1), -2);
  assert.equal(angularVelocity(170, -170, 2), 10);
});

test("angularVelocity: 角度が変わらなければ0（-0にしない）", () => {
  assert.equal(angularVelocity(10, 10, 1), 0);
  assert.equal(angularVelocity(-10, -10, 1), 0);
});

test("angularVelocity: 時間が0以下・有限でないときは、0にする", () => {
  assert.equal(angularVelocity(0, 90, 0), 0);
  assert.equal(angularVelocity(0, 90, -1), 0);
  assert.equal(angularVelocity(0, 90, Number.NaN), 0);
  assert.equal(angularVelocity(0, 90, Infinity), 0);
});

test("angularVelocity: 角度が有限でないとき（NaN・無限大・欠損）は、0にする", () => {
  for (const bad of [Number.NaN, Infinity, -Infinity, undefined, null]) {
    assert.equal(angularVelocity(bad, 90, 1), 0, `previous=${bad}`);
    assert.equal(angularVelocity(0, bad, 1), 0, `current=${bad}`);
  }
});
