import { useEffect, useState } from "react";

// 書き込み失敗（容量超過・プライベートモード等）の警告は、同じkeyで1回だけ出す（dev-standards#2720）。
// 1ファイルで完結させる。隣のファイルを読むと、symlinkで取り込む参照側で、lintが失敗する（#2729）。
const warnedKeys = new Set();
function warnWriteFailureOnce(key, error) {
  if (warnedKeys.has(key)) return;
  warnedKeys.add(key);
  const reason = error && error.name ? `${error.name}` : "unknown";
  console.warn(`sessionStorageへ"${key}"を保存できませんでした（${reason}）。画面の状態は、メモリ上で保ちます`);
}

// sessionStorageとJSONでシリアライズして同期するstate。
// 保存の失敗（容量超過・循環参照のJSON化失敗等）でも、例外にしない。
// 画面の状態は、メモリ上の値で使い続ける。警告は、同じkeyで1回だけ出す（dev-standards#2720）。
export function useSessionStorageState(key, defaultValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = sessionStorage.getItem(key);
      return stored ? JSON.parse(stored) : defaultValue;
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      warnWriteFailureOnce(key, error);
    }
  }, [key, value]);

  return [value, setValue];
}
