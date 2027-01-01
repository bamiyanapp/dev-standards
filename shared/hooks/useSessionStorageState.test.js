import "./jsdomSetup.js";
import test, { describe, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { renderHook, act } from "@testing-library/react";
import { useSessionStorageState } from "./useSessionStorageState.js";
import { resetStorageWriteWarningsForTests } from "./storageWriteWarning.js";

describe("useSessionStorageState", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  test("未保存の場合はdefaultValueを返す", () => {
    const { result } = renderHook(() => useSessionStorageState("myKey", []));
    assert.deepEqual(result.current[0], []);
  });

  test("sessionStorageに保存済みのJSONがあればパースして返す", () => {
    sessionStorage.setItem("players", JSON.stringify(["たろう"]));
    const { result } = renderHook(() => useSessionStorageState("players", []));
    assert.deepEqual(result.current[0], ["たろう"]);
  });

  test("壊れたJSONが保存されている場合はdefaultValueにフォールバックする", () => {
    sessionStorage.setItem("broken", "{not valid json");
    const { result } = renderHook(() => useSessionStorageState("broken", { fallback: true }));
    assert.deepEqual(result.current[0], { fallback: true });
  });

  test("値を更新するとsessionStorageにJSONとして永続化される", () => {
    const { result } = renderHook(() => useSessionStorageState("myKey", {}));

    act(() => {
      result.current[1]({ a: 1 });
    });

    assert.deepEqual(result.current[0], { a: 1 });
    assert.equal(sessionStorage.getItem("myKey"), JSON.stringify({ a: 1 }));
  });

  describe("書き込みの失敗（dev-standards#2720）", () => {
    beforeEach(() => resetStorageWriteWarningsForTests());
    afterEach(() => mock.restoreAll());

    test("setItemが容量超過で例外を投げても、フックは例外を投げず、値は更新される", () => {
      const proto = Object.getPrototypeOf(sessionStorage);
      mock.method(proto, "setItem", () => {
        throw new DOMException("quota", "QuotaExceededError");
      });
      mock.method(console, "warn", () => {});
      const { result } = renderHook(() => useSessionStorageState("history", []));
      act(() => result.current[1](["a", "b"]));
      assert.deepEqual(result.current[0], ["a", "b"]);
    });

    test("失敗の警告は、同じkeyで1回だけ出る", () => {
      const proto = Object.getPrototypeOf(sessionStorage);
      mock.method(proto, "setItem", () => {
        throw new DOMException("quota", "QuotaExceededError");
      });
      const warn = mock.method(console, "warn", () => {});
      const { result } = renderHook(() => useSessionStorageState("history", []));
      act(() => result.current[1](["a"]));
      act(() => result.current[1](["a", "b"]));
      assert.equal(warn.mock.callCount(), 1);
    });

    test("JSON.stringifyが失敗する値（循環参照）でも、例外を投げない", () => {
      const circular = {};
      circular.self = circular;
      mock.method(console, "warn", () => {});
      const { result } = renderHook(() => useSessionStorageState("loop", {}));
      act(() => result.current[1](circular));
      assert.equal(result.current[0], circular);
    });
  });
});
