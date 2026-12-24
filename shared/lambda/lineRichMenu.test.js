"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { buildRichMenu, staleRichMenuIds, registerRichMenu } = require("./lineRichMenu.js");

const buttons = [
  { type: "uri", label: "スタート", uri: "https://example.com/" },
  { type: "message", label: "つぶやく", text: "つぶやく" },
  { type: "message", label: "ヒント", text: "ヒント" },
];

test("buildRichMenu: ボタンを均等配置し、端数は最後のボタンへ足す", () => {
  const menu = buildRichMenu({ name: "main", buttons });
  assert.equal(menu.name, "main");
  assert.equal(menu.chatBarText, "メニュー");
  assert.deepEqual(menu.size, { width: 2500, height: 843 });
  assert.deepEqual(
    menu.areas.map((a) => a.bounds),
    [
      { x: 0, y: 0, width: 833, height: 843 },
      { x: 833, y: 0, width: 833, height: 843 },
      { x: 1666, y: 0, width: 834, height: 843 },
    ]
  );
  assert.deepEqual(menu.areas.map((a) => a.action), buttons);
});

test("buildRichMenu: name未指定・buttons空はTypeError", () => {
  assert.throws(() => buildRichMenu({ buttons }), TypeError);
  assert.throws(() => buildRichMenu({ name: "main", buttons: [] }), TypeError);
});

test("staleRichMenuIds: 同名だけを返し、新しいメニュー自身は除く", () => {
  const menus = [
    { name: "main", richMenuId: "old-1" },
    { name: "other", richMenuId: "keep" },
    { name: "main", richMenuId: "new" },
  ];
  assert.deepEqual(staleRichMenuIds(menus, "main", "new"), ["old-1"]);
  assert.deepEqual(staleRichMenuIds(undefined, "main", "new"), []);
});

function fakePayload(url) {
  if (url.endsWith("/richmenu/list")) return { richmenus: [{ name: "main", richMenuId: "old-1" }, { name: "other", richMenuId: "keep" }] };
  return url.endsWith("/richmenu") ? { richMenuId: "new" } : {};
}

function fakeFetch(calls, { failAt } = {}) {
  return async (url, options = {}) => {
    const method = options.method || "GET";
    calls.push({ method, url, headers: options.headers, body: options.body });
    const step = `${method} ${url}`;
    if (failAt && step.includes(failAt)) {
      return { ok: false, status: 400, text: async () => "bad request" };
    }
    return { ok: true, status: 200, text: async () => JSON.stringify(fakePayload(url)) };
  };
}

test("registerRichMenu: 作成→画像→既定設定→古い同名の削除の順で実行する", async () => {
  const calls = [];
  const result = await registerRichMenu({
    token: "token-xxx",
    name: "main",
    buttons,
    image: Buffer.from("png"),
    fetchImpl: fakeFetch(calls),
  });
  assert.deepEqual(result, { richMenuId: "new", removed: ["old-1"] });
  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.url}`),
    [
      "GET https://api.line.me/v2/bot/richmenu/list",
      "POST https://api.line.me/v2/bot/richmenu",
      "POST https://api-data.line.me/v2/bot/richmenu/new/content",
      "POST https://api.line.me/v2/bot/user/all/richmenu/new",
      "DELETE https://api.line.me/v2/bot/richmenu/old-1",
    ]
  );
  assert.equal(calls[1].headers["Content-Type"], "application/json");
  assert.equal(JSON.parse(calls[1].body).name, "main");
  assert.equal(calls[2].headers["Content-Type"], "image/png");
  for (const call of calls) assert.equal(call.headers.Authorization, "Bearer token-xxx");
});

test("registerRichMenu: 途中で失敗したら古いメニューを消さず、工程名とステータスで投げる", async () => {
  const calls = [];
  await assert.rejects(
    registerRichMenu({ token: "t", name: "main", buttons, image: Buffer.from("png"), fetchImpl: fakeFetch(calls, { failAt: "/content" }) }),
    /画像アップロードに失敗しました: HTTP 400/
  );
  assert.ok(!calls.some((c) => c.method === "DELETE"));
});

test("registerRichMenu: token・image未指定はTypeError", async () => {
  await assert.rejects(registerRichMenu({ name: "main", buttons, image: Buffer.from("png") }), TypeError);
  await assert.rejects(registerRichMenu({ token: "t", name: "main", buttons }), TypeError);
});
