import "./jsdomSetup.js";
import test, { describe, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { renderHook, act } from "@testing-library/react";
import { useLocalStorageState } from "./useLocalStorageState.js";
import { resetStorageWriteWarningsForTests } from "./storageWriteWarning.js";

describe("useLocalStorageState", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test("未保存の場合はdefaultValueを返す", () => {
    const { result } = renderHook(() => useLocalStorageState("myKey", "default"));
    assert.equal(result.current[0], "default");
  });

  test("localStorageに保存済みの値があればそれを返す（parseあり）", () => {
    localStorage.setItem("count", "5");
    const { result } = renderHook(() => useLocalStorageState("count", 2, (v) => parseInt(v, 10)));
    assert.equal(result.current[0], 5);
  });

  test("値を更新するとlocalStorageに永続化される", () => {
    const { result } = renderHook(() => useLocalStorageState("myKey", "default"));

    act(() => {
      result.current[1]("updated");
    });

    assert.equal(result.current[0], "updated");
    assert.equal(localStorage.getItem("myKey"), "updated");
  });

  test("数値・真偽値もformatを介さずlocalStorageに正しく文字列化される", () => {
    const { result } = renderHook(() => useLocalStorageState("flag", false, (v) => v === "true"));

    act(() => {
      result.current[1](true);
    });

    assert.equal(localStorage.getItem("flag"), "true");
    assert.equal(result.current[0], true);
  });
});

describe("useLocalStorageStateの版の移行と例外（#2257）", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test("版が古い保存値は、migrateで移行する", () => {
    localStorage.setItem("settings", JSON.stringify({ version: 1, value: "dark" }));
    const { result } = renderHook(() =>
      useLocalStorageState("settings", { theme: "light" }, (v) => v, (v) => v, {
        version: 2,
        migrate: (value, from) => ({ theme: value, migratedFrom: from }),
      }),
    );
    assert.deepEqual(result.current[0], { theme: "dark", migratedFrom: 1 });
  });

  test("版が無い旧形式は、fromVersion=0で移行する", () => {
    localStorage.setItem("settings", "dark");
    const { result } = renderHook(() =>
      useLocalStorageState("settings", "light", (v) => v, (v) => v, {
        version: 1,
        migrate: (value, from) => `${value}:${from}`,
      }),
    );
    assert.equal(result.current[0], "dark:0");
  });

  test("壊れた保存値でも、既定値で動き続ける", () => {
    localStorage.setItem("settings", "{壊れたJSON");
    const { result } = renderHook(() =>
      useLocalStorageState("settings", "light", (v) => v, (v) => v, { version: 1 }),
    );
    assert.equal(result.current[0], "light");
  });

  describe("書き込みの失敗（dev-standards#2720）", () => {
    beforeEach(() => resetStorageWriteWarningsForTests());
    afterEach(() => mock.restoreAll());

    test("setItemが例外を投げても、フックは例外を投げず、値は更新される", () => {
      const proto = Object.getPrototypeOf(localStorage);
      mock.method(proto, "setItem", () => {
        throw new DOMException("quota", "QuotaExceededError");
      });
      mock.method(console, "warn", () => {});
      const { result } = renderHook(() => useLocalStorageState("k", "a"));
      act(() => result.current[1]("b"));
      assert.equal(result.current[0], "b");
    });

    test("失敗の警告は、同じkeyで1回だけ出る（sessionStorage版と同じ扱い）", () => {
      const proto = Object.getPrototypeOf(localStorage);
      mock.method(proto, "setItem", () => {
        throw new DOMException("quota", "QuotaExceededError");
      });
      const warn = mock.method(console, "warn", () => {});
      const { result } = renderHook(() => useLocalStorageState("k", "a"));
      act(() => result.current[1]("b"));
      act(() => result.current[1]("c"));
      assert.equal(warn.mock.callCount(), 1);
    });
  });
});
