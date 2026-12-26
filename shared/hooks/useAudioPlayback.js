import { useCallback, useRef, useState } from "react";

// 音声ファイルの再生のフック（dev-standards#2263）。
// 再生の失敗（自動再生の制限等）でも、例外にしない。
// iPhoneでは、利用者の操作の直後に呼ぶ必要がある。
// 実機での確認が、別途要る。

/**
 * @returns {{ play: (src: string) => Promise<boolean>, stop: () => void, isPlaying: boolean }}
 */
export function useAudioPlayback() {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const play = useCallback(
    async (src) => {
      stop();
      const audio = new Audio(src);
      audioRef.current = audio;
      audio.addEventListener("ended", () => setIsPlaying(false));
      try {
        await audio.play();
        setIsPlaying(true);
        return true;
      } catch {
        setIsPlaying(false);
        return false;
      }
    },
    [stop],
  );

  return { play, stop, isPlaying };
}
