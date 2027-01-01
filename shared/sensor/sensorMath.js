// 端末の動きセンサー（傾き・加速度）の値を、安全に計算するための共通関数（dev-standards#2615）。
// 端末のセンサー値は、NaNや無限大で届くことがある。そのまま使うと、位置や角速度が壊れたまま戻らない（kingyo#221・#218）。
// 依存する兄弟ファイルは無い。symlinkで取り込める（shared/hooks/と同じ決まり）。

const isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);

/** 有限な数値だけを通す。NaN・無限大・数値でない値は、fallback（既定0）にする */
export function finiteOr(value, fallback = 0) {
  return isFiniteNumber(value) ? value : fallback;
}

/**
 * 角度（度）の差を、-180より大きく180以下の範囲に丸める。
 * 傾きが±180度の境界をまたぐときに、短い方の向きの変化量にするための関数である。
 * 有限でない差は0にする。
 */
export function normalizeAngleDelta(delta) {
  if (!isFiniteNumber(delta)) return 0;
  const wrapped = ((delta % 360) + 360) % 360; // 0以上360未満
  return wrapped > 180 ? wrapped - 360 : wrapped;
}

/**
 * 角速度（度/秒）。変化量を、-180より大きく180以下へ丸めてから、時間（秒）で割る。
 * 角度・時間が有限でないとき、または時間が0以下のときは、0を返す。
 */
export function angularVelocity(previousDegrees, currentDegrees, dtSeconds) {
  if (![previousDegrees, currentDegrees, dtSeconds].every(isFiniteNumber)) return 0;
  if (dtSeconds <= 0) return 0;
  return normalizeAngleDelta(currentDegrees - previousDegrees) / dtSeconds;
}
