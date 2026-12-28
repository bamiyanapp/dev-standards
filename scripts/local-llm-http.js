"use strict";

// ローカルの推論エンジンへ、JSONをPOSTする（#2402）。
// Node標準のfetchは、応答のヘッダが5分来ないと切る（undiciの既定）。
// CPUでの生成は5分を超えるため、非ストリームの応答では、fetchが先に切れてしまう。
// そこで、時間の上限は呼び出し側のAbortSignalだけに任せ、node:httpで直に送る。
// 戻り値は、fetchと同じ形（ok・status・json）の最小限にする。

const http = require("node:http");

function httpPost(url, { headers, body, signal }) {
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method: "POST", headers, signal }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("error", reject);
      response.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        const status = response.statusCode || 0;
        resolve({ ok: status >= 200 && status < 300, status, json: async () => JSON.parse(text) });
      });
    });
    request.on("error", reject);
    request.end(body);
  });
}

module.exports = { httpPost };
