"use strict";

// Google IDトークン検証＋自社セッショントークン発行（dev-standards#1832 候補21）。
// Camp-Stock（backend/src/lib/googleAuth.js・sessionToken.js・errors.js）を共通化したもの。
// 資料: docs/infra-auth/serverless-api-dynamodb-pattern/README.md「認証パターン（Cognitoを使わない）」
//
// GoogleのIDトークンは有効期限が約1時間で延長できない。初回ログイン時だけ検証し、
// 以降はバックエンドが発行する長期セッショントークン（HS256 JWT）で認証する。
//
// 他のshared/lambdaと同じくnpmパッケージをrequireしない（symlink共有時に
// 呼び出し側のnode_modulesを解決できないため）。google-auth-libraryのOAuth2Clientと
// jsonwebtokenは、呼び出し側でrequireして注入する。秘密情報（clientId・secret）は
// 呼び出し側が環境変数等から渡し、このモジュールは保持・出力しない。

const { extractBearerToken } = require("./bearerToken.js");

// 認証失敗を表すエラー。呼び出し側のエラーハンドラがstatusCodeで401へ変換する想定。
class UnauthorizedError extends Error {
  constructor(message) {
    super(message);
    this.name = "UnauthorizedError";
    this.statusCode = 401;
  }
}

// Google IDトークン文字列そのものを検証する（ヘッダー解析は含まない）。
// options:
//   idToken: 検証するIDトークン
//   clientId: audienceとして検証するGoogle OAuthクライアントID
//   oAuth2Client: verifyIdTokenを持つクライアント（テストではfakeを注入する）
//   OAuth2Client: google-auth-libraryのクラス（oAuth2Client未指定時に生成する）
// 戻り値: { userId, email, name, picture }（userIdはGoogleのsub）
async function verifyGoogleIdToken({ idToken, clientId, oAuth2Client, OAuth2Client }) {
  if (!clientId) throw new TypeError("verifyGoogleIdToken: clientIdが未指定です");
  const client = oAuth2Client || (OAuth2Client ? new OAuth2Client(clientId) : null);
  if (!client) {
    throw new TypeError("verifyGoogleIdToken: oAuth2ClientかOAuth2Client（google-auth-library）を注入してください");
  }
  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken, audience: clientId });
    payload = ticket.getPayload();
  } catch {
    throw new UnauthorizedError("認証情報が無効です");
  }
  if (!payload?.sub) throw new UnauthorizedError("認証情報が無効です");
  return { userId: payload.sub, email: payload.email, name: payload.name, picture: payload.picture };
}

// セッショントークンの発行・検証一式を作る。
// options:
//   jwt: jsonwebtoken互換（sign/verifyを持つ）。呼び出し側でrequireして渡す
//   secret: 署名鍵（呼び出し側が環境変数等から渡す）
//   expiresInSeconds: 有効期限（秒）。フロントのCookie保持期間と揃えること
// 戻り値: { signSessionToken, verifySessionToken, authenticate }
//   signSessionToken(user): userはverifyGoogleIdTokenの戻り値形。subにuserIdを設定する
//   verifySessionToken(token): 検証して{ userId, email, name, picture }を返す。失敗はUnauthorizedError
//   authenticate(headers): Authorization: Bearer <token>を検証する（routerの認証口にそのまま使える）
function createSessionTokens({ jwt, secret, expiresInSeconds }) {
  if (!jwt?.sign || !jwt?.verify) throw new TypeError("createSessionTokens: jwt（jsonwebtoken）を注入してください");
  if (!secret) throw new TypeError("createSessionTokens: secretが未指定です");
  if (!Number.isFinite(expiresInSeconds) || expiresInSeconds <= 0) {
    throw new TypeError("createSessionTokens: expiresInSecondsは正の秒数で指定してください");
  }

  function signSessionToken(user) {
    return jwt.sign({ email: user.email, name: user.name, picture: user.picture }, secret, {
      subject: user.userId,
      expiresIn: expiresInSeconds,
      // algorithmを固定し、alg混同（none・RS256への差し替え等）を防ぐ
      algorithm: "HS256",
    });
  }

  function verifySessionToken(token) {
    let payload;
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    } catch {
      throw new UnauthorizedError("認証情報が無効です");
    }
    if (!payload?.sub) throw new UnauthorizedError("認証情報が無効です");
    return { userId: payload.sub, email: payload.email, name: payload.name, picture: payload.picture };
  }

  async function authenticate(headers) {
    const token = extractBearerToken({ headers });
    if (!token) throw new UnauthorizedError("認証情報がありません");
    return verifySessionToken(token);
  }

  return { signSessionToken, verifySessionToken, authenticate };
}

module.exports = { UnauthorizedError, verifyGoogleIdToken, createSessionTokens };
