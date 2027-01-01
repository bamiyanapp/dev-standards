"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { httpPost } = require("./local-llm-http.js");
const { generateViaEndpoint } = require("./local-llm-run.js");

function listen(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, "127.0.0.1", () => resolve({ server, endpoint: `http://127.0.0.1:${server.address().port}` }));
  });
}

test("httpPost: JSONを送り、状態と本文を返す", async () => {
  let received = "";
  const { server, endpoint } = await listen((req, res) => {
    req.on("data", (c) => { received += c; });
    req.on("end", () => { res.writeHead(201, { "content-type": "application/json" }); res.end('{"a":1}'); });
  });
  try {
    const response = await httpPost(new URL("/x", endpoint), { headers: { "content-type": "application/json" }, body: '{"q":2}' });
    assert.equal(response.status, 201);
    assert.equal(response.ok, true);
    assert.deepEqual(await response.json(), { a: 1 });
    assert.equal(received, '{"q":2}');
  } finally {
    server.close();
  }
});

test("httpPost: 200以外は、okがfalseになる", async () => {
  const { server, endpoint } = await listen((req, res) => { req.resume(); req.on("end", () => { res.writeHead(500); res.end("{}"); }); });
  try {
    const response = await httpPost(new URL("/x", endpoint), { headers: {}, body: "{}" });
    assert.equal(response.ok, false);
    assert.equal(response.status, 500);
  } finally {
    server.close();
  }
});

test("generateViaEndpoint: 既定の通信でも、遅い応答を待って本文を返す", async () => {
  const { server, endpoint } = await listen((req, res) => {
    req.resume();
    req.on("end", () => setTimeout(() => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { content: "遅れて届いた" } }] }));
    }, 300));
  });
  try {
    assert.deepEqual(await generateViaEndpoint({ endpoint, prompt: "p" }), { text: "遅れて届いた", finishReason: null });
  } finally {
    server.close();
  }
});

test("generateViaEndpoint: 上限を過ぎたら、通信を打ち切って失敗にする", async () => {
  const { server, endpoint } = await listen((req) => { req.resume(); });
  try {
    await assert.rejects(generateViaEndpoint({ endpoint, prompt: "p", timeoutMs: 100 }), (error) => error.stage === "generate-timeout");
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
