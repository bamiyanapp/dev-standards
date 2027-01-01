import { useEffect, useState } from "react";
import { warnStorageWriteFailureOnce } from "./storageWriteWarning.js";

// localStorageと同期するstate。parse/formatを省略すると素の文字列として扱う。
// 保存の失敗（容量不足・プライベートモード等）でも、例外にしない。
// 画面の動きを、保存の都合で止めないためである。
// 警告は、同じkeyで1回だけ出す。useSessionStorageStateと同じ扱いである（dev-standards#2720）。
//
// 版の移行（dev-standards#2257）:
// options.versionを渡すと、{ version, value }の形で保存する。
// 保存済みの版が古い場合は、options.migrate(value, fromVersion)で移行する。
// 版が無い旧形式は、fromVersion=0として移行する。
export function useLocalStorageState(key, defaultValue, parse = (v) => v, format = (v) => v, options = {}) {
  const { version = null, migrate = null } = options;

  const [value, setValue] = useState(() => {
    let stored;
    try {
      stored = localStorage.getItem(key);
    } catch {
      return defaultValue;
    }
    if (stored === null) return defaultValue;
    try {
      if (version === null) return parse(stored);
      let envelope = null;
      try {
        envelope = JSON.parse(stored);
      } catch {
        envelope = null;
      }
      if (envelope && typeof envelope === "object" && "version" in envelope && "value" in envelope) {
        if (envelope.version === version) return parse(envelope.value);
        return migrate ? migrate(parse(envelope.value), envelope.version) : defaultValue;
      }
      return migrate ? migrate(parse(stored), 0) : defaultValue;
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    try {
      const stored = version === null ? format(value) : JSON.stringify({ version, value: format(value) });
      localStorage.setItem(key, stored);
    } catch (error) {
      // 保存できなくても、画面は動き続ける
      warnStorageWriteFailureOnce("localStorage", key, error);
    }
    // parse/formatは呼び出し側で毎回新しい関数参照になり得るが、
    // 実際に永続化したいのはkey/valueの変化のみであるため依存配列には含めない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, value]);

  return [value, setValue];
}
