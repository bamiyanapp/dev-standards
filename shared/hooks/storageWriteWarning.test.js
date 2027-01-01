import test, { describe, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { warnStorageWriteFailureOnce, resetStorageWriteWarningsForTests } from "./storageWriteWarning.js";

describe("warnStorageWriteFailureOnce", () => {
  beforeEach(() => {
    resetStorageWriteWarningsForTests();
    mock.restoreAll();
  });

  test("同じ種類・同じkeyの失敗は、警告を1回だけ出す", () => {
    const warn = mock.method(console, "warn", () => {});
    warnStorageWriteFailureOnce("sessionStorage", "history", new Error("Quota"));
    warnStorageWriteFailureOnce("sessionStorage", "history", new Error("Quota"));
    assert.equal(warn.mock.callCount(), 1);
    assert.match(String(warn.mock.calls[0].arguments[0]), /sessionStorage.*history/);
  });

  test("keyが違えば、それぞれ1回ずつ出す", () => {
    const warn = mock.method(console, "warn", () => {});
    warnStorageWriteFailureOnce("sessionStorage", "a", new Error("x"));
    warnStorageWriteFailureOnce("sessionStorage", "b", new Error("x"));
    assert.equal(warn.mock.callCount(), 2);
  });

  test("保存先（localStorageとsessionStorage）が違えば、同じkeyでも別に数える", () => {
    const warn = mock.method(console, "warn", () => {});
    warnStorageWriteFailureOnce("sessionStorage", "k", new Error("x"));
    warnStorageWriteFailureOnce("localStorage", "k", new Error("x"));
    assert.equal(warn.mock.callCount(), 2);
  });
});
