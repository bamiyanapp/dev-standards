import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("./theme-init.js", import.meta.url), "utf8");

// 保存値とOS配色を与えて実行し、data-bs-themeと変更リスナーを返す
function run({ stored = null, osDark = false, storageThrows = false } = {}) {
  const attrs = {};
  let listener = null;
  const media = {
    matches: osDark,
    addEventListener: (type, fn) => {
      if (type === "change") listener = fn;
    },
  };
  const sandbox = {
    window: { matchMedia: () => media },
    document: { documentElement: { setAttribute: (k, v) => (attrs[k] = v) } },
    localStorage: {
      getItem: () => {
        if (storageThrows) throw new Error("denied");
        return stored;
      },
    },
  };
  vm.runInNewContext(source, sandbox);
  return { attrs, media, fireChange: () => listener && listener() };
}

test("保存値がdark・lightなら、OS配色より優先する", () => {
  assert.equal(run({ stored: "dark", osDark: false }).attrs["data-bs-theme"], "dark");
  assert.equal(run({ stored: "light", osDark: true }).attrs["data-bs-theme"], "light");
});

test("保存値が無い・system・未知の値なら、OS配色に追従する", () => {
  assert.equal(run({ stored: null, osDark: true }).attrs["data-bs-theme"], "dark");
  assert.equal(run({ stored: "system", osDark: false }).attrs["data-bs-theme"], "light");
  assert.equal(run({ stored: "unknown", osDark: true }).attrs["data-bs-theme"], "dark");
});

test("OS配色の変更で再反映する。保存値が固定なら変わらない", () => {
  const system = run({ stored: "system", osDark: false });
  system.media.matches = true;
  system.fireChange();
  assert.equal(system.attrs["data-bs-theme"], "dark");
  const fixed = run({ stored: "light", osDark: false });
  fixed.media.matches = true;
  fixed.fireChange();
  assert.equal(fixed.attrs["data-bs-theme"], "light");
});

test("localStorageが使えなくても、OS配色で反映する", () => {
  assert.equal(run({ storageThrows: true, osDark: true }).attrs["data-bs-theme"], "dark");
});
