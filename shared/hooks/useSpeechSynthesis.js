import { useCallback, useState } from "react";

// 音声合成（読み上げ）のフック（dev-standards#2263）。
// 未対応環境ではisSupportedがfalseになり、speak()は何もしない。
// iPhoneでは、利用者の操作の直後に呼ぶ必要がある。
// 実機での確認が、別途要る。

function getSynthesis() {
  if (typeof window === "undefined") return undefined;
  return window.speechSynthesis;
}

/**
 * @param {object} [options]
 * @param {string} [options.lang] 読み上げの言語（既定"ja-JP"）
 * @returns {{ isSupported: boolean, speak: (text: string) => void, cancel: () => void }}
 */
export function useSpeechSynthesis({ lang = "ja-JP" } = {}) {
  const [synthesis] = useState(() => getSynthesis());

  const speak = useCallback(
    (text) => {
      if (!synthesis || !text) return;
      synthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      synthesis.speak(utterance);
    },
    [synthesis, lang],
  );

  const cancel = useCallback(() => {
    synthesis?.cancel();
  }, [synthesis]);

  return { isSupported: Boolean(synthesis), speak, cancel };
}
