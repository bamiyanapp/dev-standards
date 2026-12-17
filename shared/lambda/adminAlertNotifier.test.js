"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createAdminNotifier, CHANNELS, DEFAULT_GAP_SEC } = require("./adminAlertNotifier.js");

const fixedNow = () => Date.UTC(2026, 11, 17, 3, 0, 0); // 日本時間 12/17 12:00

function memoryRepo({ target = "U-admin", settings = null } = {}) {
  const claimed = new Map();
  return {
    getAdminTarget: async () => target,
    getAlertSettings: async () => settings,
    claimAlert: async (key, nowSec, gapSec) => {
      const last = claimed.get(key);
      if (last !== undefined && nowSec - last < gapSec) return false;
      claimed.set(key, nowSec);
      return true;
    },
  };
}

test("sends a LINE push with kind, place and JST time only", async () => {
  const sent = [];
  const notify = createAdminNotifier({
    repo: memoryRepo(),
    push: async (to, text) => sent.push([to, text]),
    now: fixedNow,
  });
  assert.equal(await notify("uncaught", "handler"), true);
  assert.deepEqual(sent, [["U-admin", "⚠️ システムエラー\n種別: uncaught\n場所: handler\n時刻: 12-17 12:00（日本時間）"]]);
});

test("throttles the same kind and place within the gap", async () => {
  let t = fixedNow();
  const sent = [];
  const notify = createAdminNotifier({
    repo: memoryRepo(),
    push: async () => sent.push(1),
    now: () => t,
  });
  assert.equal(await notify("uncaught", "handler"), true);
  t += (DEFAULT_GAP_SEC - 1) * 1000;
  assert.equal(await notify("uncaught", "handler"), false);
  assert.equal(await notify("uncaught", "bot"), true); // 場所が違えば送る
  t += 1000;
  assert.equal(await notify("uncaught", "handler"), true); // 間隔を過ぎれば送る
  assert.equal(sent.length, 3);
});

test("does nothing without a target, and never throws on channel failure", async () => {
  const noTarget = createAdminNotifier({ repo: memoryRepo({ target: null }), push: async () => {}, now: fixedNow });
  assert.equal(await noTarget("uncaught", "handler"), false);

  const failing = createAdminNotifier({
    repo: memoryRepo(),
    push: async () => { throw new Error("down"); },
    now: fixedNow,
  });
  assert.equal(await failing("uncaught", "handler"), false);
});

test("channel setting routes to email, both, or falls back to LINE", async () => {
  const run = async (settings) => {
    const pushed = [];
    const mails = [];
    const notify = createAdminNotifier({
      repo: memoryRepo({ settings }),
      push: async (to) => pushed.push(to),
      mailer: { send: async (address, subject) => mails.push([address, subject]) },
      appName: "machiasobi",
      now: fixedNow,
    });
    assert.equal(await notify("uncaught", "handler"), true);
    return { pushed, mails };
  };

  assert.deepEqual(await run({ channel: "email", email: "admin@example.com" }), {
    pushed: [],
    mails: [["admin@example.com", "[machiasobi] システムエラー"]],
  });
  const both = await run({ channel: "both", email: "admin@example.com" });
  assert.equal(both.pushed.length, 1);
  assert.equal(both.mails.length, 1);
  const invalid = await run({ channel: "sms", email: "admin@example.com" });
  assert.equal(invalid.pushed.length, 1);
  assert.equal(invalid.mails.length, 0);
});

test("one channel failing does not stop the other", async () => {
  const mails = [];
  const notify = createAdminNotifier({
    repo: memoryRepo({ settings: { channel: "both", email: "admin@example.com" } }),
    push: async () => { throw new Error("down"); },
    mailer: { send: async (address) => mails.push(address) },
    now: fixedNow,
  });
  assert.equal(await notify("uncaught", "handler"), true);
  assert.deepEqual(mails, ["admin@example.com"]);
});

test("exports the channel set for settings validation", () => {
  assert.deepEqual([...CHANNELS].sort(), ["both", "email", "line"]);
});
