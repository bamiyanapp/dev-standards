import { useCallback, useState } from "react";

// クリップボードへのコピー（dev-standards#2261）。
// 使えない環境でも、例外にしない。
// その場合は、案内文を返して、利用者に手でコピーしてもらう。

export const COPY_GUIDANCE = "コピーできませんでした。長押しでコピーしてください";

export async function copyText(text, clipboard = globalThis.navigator?.clipboard) {
  if (!clipboard?.writeText) return { ok: false, message: COPY_GUIDANCE };
  try {
    await clipboard.writeText(text);
    return { ok: true, message: "コピーしました" };
  } catch {
    return { ok: false, message: COPY_GUIDANCE };
  }
}

export function useCopyToClipboard() {
  const [message, setMessage] = useState("");
  const copy = useCallback(async (text) => {
    const result = await copyText(text);
    setMessage(result.message);
    return result;
  }, []);
  return { copy, message };
}
