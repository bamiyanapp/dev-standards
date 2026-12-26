import "./jsdomSetup.js";
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { renderHook, act } from "@testing-library/react";
import { useAudioPlayback } from "./useAudioPlayback.js";
import { useSpeechSynthesis } from "./useSpeechSynthesis.js";

describe("useSpeechSynthesis", () => {
  test("対応環境では、言語付きで読み上げる", () => {
    const spoken = [];
    let cancelled = 0;
    window.speechSynthesis = {
      speak: (utterance) => spoken.push(utterance),
      cancel: () => cancelled++,
    };
    globalThis.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
    const { result } = renderHook(() => useSpeechSynthesis());
    assert.equal(result.current.isSupported, true);
    act(() => result.current.speak("こんにちは"));
    assert.equal(cancelled, 1);
    assert.equal(spoken[0].text, "こんにちは");
    assert.equal(spoken[0].lang, "ja-JP");
  });

  test("未対応環境では、何もしない", () => {
    window.speechSynthesis = undefined;
    const { result } = renderHook(() => useSpeechSynthesis());
    assert.equal(result.current.isSupported, false);
    result.current.speak("x");
  });
});

describe("useAudioPlayback", () => {
  test("再生できたらtrue、失敗しても例外にしない", async () => {
    globalThis.Audio = class {
      addEventListener() {}
      pause() {}
      play() {
        return Promise.resolve();
      }
    };
    const { result } = renderHook(() => useAudioPlayback());
    await act(async () => {
      assert.equal(await result.current.play("/a.mp3"), true);
    });
    assert.equal(result.current.isPlaying, true);

    globalThis.Audio = class {
      addEventListener() {}
      pause() {}
      play() {
        return Promise.reject(new Error("blocked"));
      }
    };
    await act(async () => {
      assert.equal(await result.current.play("/b.mp3"), false);
    });
    assert.equal(result.current.isPlaying, false);
  });
});
