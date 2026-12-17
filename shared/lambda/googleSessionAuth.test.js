"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { UnauthorizedError, verifyGoogleIdToken, createSessionTokens } = require("./googleSessionAuth.js");

const payload = { sub: "user-1", email: "a@example.com", name: "A", picture: "https://example.com/a.png" };

test("verifyGoogleIdToken: audienceを指定して検証し、ユーザー情報を返す", async () => {
  const seen = [];
  const oAuth2Client = {
    verifyIdToken: async (args) => {
      seen.push(args);
      return { getPayload: () => payload };
    },
  };
  const user = await verifyGoogleIdToken({ idToken: "id-token", clientId: "client-1", oAuth2Client });
  assert.deepEqual(seen, [{ idToken: "id-token", audience: "client-1" }]);
  assert.deepEqual(user, { userId: "user-1", email: "a@example.com", name: "A", picture: "https://example.com/a.png" });
});

test("verifyGoogleIdToken: OAuth2Clientクラスを注入するとclientIdで生成する", async () => {
  class FakeOAuth2Client {
    constructor(clientId) {
      this.clientId = clientId;
    }
    async verifyIdToken({ audience }) {
      assert.equal(audience, this.clientId);
      return { getPayload: () => payload };
    }
  }
  const user = await verifyGoogleIdToken({ idToken: "t", clientId: "client-1", OAuth2Client: FakeOAuth2Client });
  assert.equal(user.userId, "user-1");
});

test("verifyGoogleIdToken: 検証失敗・sub無しは401のUnauthorizedError", async () => {
  const failing = { verifyIdToken: async () => { throw new Error("invalid"); } };
  await assert.rejects(verifyGoogleIdToken({ idToken: "t", clientId: "c", oAuth2Client: failing }), (e) => {
    assert.ok(e instanceof UnauthorizedError);
    assert.equal(e.statusCode, 401);
    return true;
  });
  const noSub = { verifyIdToken: async () => ({ getPayload: () => ({ email: "a@example.com" }) }) };
  await assert.rejects(verifyGoogleIdToken({ idToken: "t", clientId: "c", oAuth2Client: noSub }), UnauthorizedError);
});

test("verifyGoogleIdToken: clientId未指定・依存未注入はTypeError（設定ミスを401にしない）", async () => {
  await assert.rejects(verifyGoogleIdToken({ idToken: "t", oAuth2Client: {} }), TypeError);
  await assert.rejects(verifyGoogleIdToken({ idToken: "t", clientId: "c" }), TypeError);
});

// jsonwebtoken互換のfake。algorithm固定とsecretの受け渡しを記録する
function fakeJwt() {
  const calls = [];
  return {
    calls,
    sign(claims, secret, options) {
      calls.push(["sign", claims, secret, options]);
      return `signed:${options.subject}`;
    },
    verify(token, secret, options) {
      calls.push(["verify", token, secret, options]);
      if (token !== "signed:user-1" || secret !== "secret-xxx") throw new Error("invalid signature");
      return { sub: "user-1", email: "a@example.com", name: "A", picture: "p" };
    },
  };
}

test("createSessionTokens: HS256固定で署名し、検証してユーザー情報を返す", async () => {
  const jwt = fakeJwt();
  const tokens = createSessionTokens({ jwt, secret: "secret-xxx", expiresInSeconds: 2592000 });
  const token = tokens.signSessionToken({ userId: "user-1", email: "a@example.com", name: "A", picture: "p" });
  assert.equal(token, "signed:user-1");
  assert.deepEqual(jwt.calls[0], [
    "sign",
    { email: "a@example.com", name: "A", picture: "p" },
    "secret-xxx",
    { subject: "user-1", expiresIn: 2592000, algorithm: "HS256" },
  ]);
  assert.deepEqual(tokens.verifySessionToken(token), { userId: "user-1", email: "a@example.com", name: "A", picture: "p" });
  assert.deepEqual(jwt.calls[1][3], { algorithms: ["HS256"] });
  assert.deepEqual(await tokens.authenticate({ authorization: `Bearer ${token}` }), {
    userId: "user-1",
    email: "a@example.com",
    name: "A",
    picture: "p",
  });
});

test("createSessionTokens: ヘッダー無し・不正トークンは401のUnauthorizedError", async () => {
  const tokens = createSessionTokens({ jwt: fakeJwt(), secret: "secret-xxx", expiresInSeconds: 60 });
  await assert.rejects(tokens.authenticate({}), /認証情報がありません/);
  await assert.rejects(tokens.authenticate(undefined), UnauthorizedError);
  await assert.rejects(tokens.authenticate({ Authorization: "Bearer forged" }), /認証情報が無効です/);
  assert.throws(() => tokens.verifySessionToken("forged"), UnauthorizedError);
});

test("createSessionTokens: jwt・secret・有効期限の未指定はTypeError", () => {
  assert.throws(() => createSessionTokens({ secret: "s", expiresInSeconds: 60 }), TypeError);
  assert.throws(() => createSessionTokens({ jwt: fakeJwt(), expiresInSeconds: 60 }), TypeError);
  assert.throws(() => createSessionTokens({ jwt: fakeJwt(), secret: "s", expiresInSeconds: 0 }), TypeError);
});
