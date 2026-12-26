"use strict";

// S3へのアップロードの共通パターン（dev-standards#2271）。
// 署名付きURLの発行・容量と形式の制限・孤児の掃除を、揃える。
// 実際のS3の操作は、呼び出し側が関数で渡す。
// SDKの依存を、共有部品に持ち込まないためである。

class UploadError extends Error {
  constructor(message) {
    super(message);
    this.name = "UploadError";
    this.statusCode = 400;
    this.code = "UPLOAD";
  }
}

const DEFAULTS = {
  maxBytes: 10 * 1024 * 1024,
  expiresInSeconds: 300,
  allowedContentTypes: ["image/png", "image/jpeg", "image/webp"],
};

// アップロードの可否を判定する。駄目な場合は、日本語の理由で例外にする
function checkUpload({ contentType, sizeBytes }, options = {}) {
  const config = { ...DEFAULTS, ...options };
  if (!config.allowedContentTypes.includes(contentType)) {
    throw new UploadError("この形式のファイルは、アップロードできません");
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    throw new UploadError("ファイルの大きさが、不正です");
  }
  if (sizeBytes > config.maxBytes) {
    throw new UploadError(`ファイルは、${Math.floor(config.maxBytes / 1024 / 1024)}MB以内にしてください`);
  }
  return config;
}

// sign: ({ key, contentType, expiresInSeconds }) => Promise<string>
// keyFor: () => string（推測できないキーを作る）
async function issueUploadUrl({ contentType, sizeBytes, sign, keyFor }, options = {}) {
  const config = checkUpload({ contentType, sizeBytes }, options);
  const key = keyFor();
  const url = await sign({ key, contentType, expiresInSeconds: config.expiresInSeconds });
  return { key, url, expiresInSeconds: config.expiresInSeconds };
}

// 孤児（参照されていないオブジェクト）の掃除の対象を選ぶ。
// objects: [{ key, lastModified }]。referencedKeys: 参照されているキーの集合
function selectOrphans(objects, referencedKeys, { now = Date.now(), graceMs = 86400000 } = {}) {
  return objects
    .filter((object) => !referencedKeys.has(object.key))
    .filter((object) => now - new Date(object.lastModified).getTime() > graceMs)
    .map((object) => object.key);
}

module.exports = { DEFAULTS, UploadError, checkUpload, issueUploadUrl, selectOrphans };
