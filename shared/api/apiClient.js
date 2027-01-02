// フロントエンド共通のAPIクライアント（フレームワーク非依存のESM）。
// fetch直書きが分散すると、リトライ・エラー判定・URL組み立てが不統一になる。
// 外部ライブラリ（TanStack Query等）は入れない。小規模アプリでは、バンドルサイズの負担のほうが大きい。
//
// createApiClient({ baseUrl, fetch })が、get・postを持つオブジェクトを返す。
//   - baseUrlは呼び出し側が注入する（環境変数→createApiClientの1箇所だけで受け取る）
//   - fetchは差し替え可能（既定はグローバルfetch）。テストやSSRで使う
//   - クエリ文字列はURLSearchParamsで組み立てる。undefined・nullの値は付けない
//   - 失敗はApiErrorとして投げる。kindは次の4つ
//       "network": 通信自体の失敗（fetchが例外を投げた。中断は除く）
//       "http":    2xx以外（statusにHTTPステータス）
//       "parse":   応答がJSONでない
//       "timeout": timeoutMsを超えた（既定ではリトライしない）
//   - timeoutMsは、クライアント全体の既定と、リクエストごとの上書きができる。既定は無制限。本文の受信までを対象にする
//   - responseTypeは "json"（既定）・"text"・"none" のどれか。JSON以外の応答は"text"で受ける
//   - 画面への通知（alert等）は行わない。失敗をどう見せるかは呼び出し側の責務
//
// リトライ（retry: { count, baseDelayMs, maxDelayMs }）は指数バックオフで、既定はリトライなし。
//   - 対象は、kind "network"と、kind "http"のstatusが5xxまたは429のみ。4xxは再試行しても変わらない
//   - 更新系（post）は、既定でリトライしない。応答を受け取れなかっただけで処理が成功している場合、
//     リトライすると二重登録になるため。冪等な更新（冪等キーがある等）に限り、呼び出し側が指定する
//   - AbortSignalで中断された場合は、リトライせずそのままAbortErrorを投げる

export class ApiError extends Error {
  constructor(kind, message, { status, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

// 末尾のスラッシュを除く。参照側のsonarjs（super-linear-regex）に違反しないよう、正規表現を使わない（#1470）
function trimTrailingSlashes(text) {
  let end = text.length;
  while (end > 0 && text[end - 1] === "/") end--;
  return text.slice(0, end);
}

export function buildUrl(baseUrl, path, params) {
  const base = trimTrailingSlashes(baseUrl);
  const url = `${base}/${String(path).replace(/^\/+/, "")}`;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null) query.append(key, String(value));
  }
  const qs = query.toString();
  return qs ? `${url}?${qs}` : url;
}

export function isRetryable(error) {
  if (!(error instanceof ApiError)) return false;
  if (error.kind === "network") return true;
  return error.kind === "http" && (error.status === 429 || error.status >= 500);
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 空本文（204、content-lengthが0、本文が空文字列）はnullを返す。DELETE等が200で空本文を返す構成に対応する
async function readBody(response, responseType) {
  if (responseType === "none" || response.status === 204 || response.headers?.get?.("content-length") === "0") return null;
  try {
    if (responseType === "text") return await response.text();
    if (typeof response.text !== "function") return await response.json();
    const text = await response.text();
    return text === "" ? null : JSON.parse(text);
  } catch (cause) {
    if (cause?.name === "AbortError") throw cause; // 中断・時間切れは、呼び出し側（fetchOnce）が判定する
    throw new ApiError("parse", "応答がJSONではありません", { cause });
  }
}

// 本文の読み取りを、signalの中断と競わせる。fetchはヘッダー受信で解決するため、本文の受信が止まると、
// timeoutMsや呼び出し側の中断が効かなくなる（#2687）。signalに反応しないfetchの実装でも、終われるようにする
function abortable(promise, signal) {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
    if (signal.aborted) return onAbort();
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

// timeoutMsがあれば、呼び出し側のsignalと合成したsignalを作る。
// 時間切れかどうかは、timedOut()で分かる。呼び出し側の中断は、AbortErrorのまま投げる
function withTimeout(signal, timeoutMs) {
  if (!timeoutMs || timeoutMs <= 0) return { signal, timedOut: () => false, done: () => {} };
  const controller = new AbortController();
  let expired = false;
  const timer = setTimeout(() => {
    expired = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener?.("abort", onAbort, { once: true });
  return {
    signal: controller.signal,
    timedOut: () => expired,
    done: () => {
      clearTimeout(timer);
      signal?.removeEventListener?.("abort", onAbort);
    },
  };
}

// getHeadersの値を、undefined・nullを除いて取り込む。例外はApiErrorにせずそのまま投げる（認証SDKの失敗を通信失敗と区別する）
async function buildHeaders(getHeaders, hasBody, forceRefresh) {
  const headers = hasBody ? { "Content-Type": "application/json" } : {};
  for (const [key, value] of Object.entries((await getHeaders?.({ forceRefresh })) || {})) {
    if (value !== undefined && value !== null) headers[key] = value;
  }
  return headers;
}

// 通信の失敗（fetch・本文の読み取りの例外）を、ApiErrorまたはAbortErrorへそろえる。
// 時間切れ（timeoutMs）はkind "timeout"、呼び出し側の中断はAbortErrorのまま、それ以外はkind "network"
function toTransportError(cause, timeout) {
  if (timeout.timedOut()) return new ApiError("timeout", "通信が時間切れになりました", { cause });
  if (cause?.name === "AbortError") return cause;
  return new ApiError("network", "通信に失敗しました", { cause });
}

// 本文の読み取り。ここで止まっても、時間切れ・中断で終わる。JSONでない本文は、kind "parse"のまま
async function readWithin(response, responseType, timeout) {
  try {
    return await abortable(readBody(response, responseType), timeout.signal);
  } catch (cause) {
    if (cause instanceof ApiError) throw cause;
    throw toTransportError(cause, timeout);
  }
}

// 1回分の通信。失敗はApiError（中断はAbortErrorのまま）で投げる。timeoutMsは、本文の受信までを対象にする。
// request関数の複雑度を、参照側のsonarjs（cognitive-complexity、上限15）に収めるため分けている（#1470・#1486）
async function fetchOnce(fetchImpl, url, init, { timeoutMs, responseType } = {}) {
  const timeout = withTimeout(init.signal, timeoutMs);
  try {
    let response;
    try {
      response = await fetchImpl(url, { ...init, signal: timeout.signal });
    } catch (cause) {
      throw toTransportError(cause, timeout);
    }
    if (!response.ok) throw new ApiError("http", `HTTP ${response.status}`, { status: response.status });
    return await readWithin(response, responseType, timeout);
  } finally {
    timeout.done();
  }
}

async function buildInit(ctx, method, { body, signal }, forceRefresh) {
  const headers = await buildHeaders(ctx.getHeaders, body !== undefined, forceRefresh);
  return {
    method,
    signal,
    ...(Object.keys(headers).length ? { headers } : {}),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  };
}

// 401は、リトライ回数とは別に最大1回だけ、トークンを強制更新して再試行する
function isRefreshable401(error, ctx, refreshed) {
  return error instanceof ApiError && error.kind === "http" && error.status === 401 && !refreshed && Boolean(ctx.shouldRefreshOn401?.());
}

async function request(ctx, method, url, options = {}) {
  const { count = 0, baseDelayMs = 300, maxDelayMs = 3000 } = options.retry || {};
  let refreshed = false;
  let forceRefresh = false;
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetchOnce(ctx.fetchImpl, url, await buildInit(ctx, method, options, forceRefresh), {
        timeoutMs: options.timeoutMs ?? ctx.timeoutMs,
        responseType: options.responseType,
      });
    } catch (error) {
      if (isRefreshable401(error, ctx, refreshed)) {
        refreshed = true;
        forceRefresh = true;
        attempt--;
        continue;
      }
      if (attempt >= count || !isRetryable(error)) throw error;
      await ctx.sleep(Math.min(maxDelayMs, baseDelayMs * 2 ** attempt));
    }
  }
}

export function createApiClient({ baseUrl, fetch: fetchImpl = globalThis.fetch, sleep = defaultSleep, getHeaders, shouldRefreshOn401, timeoutMs }) {
  if (!baseUrl) throw new Error("baseUrlは必須です");
  const ctx = { fetchImpl, sleep, getHeaders, shouldRefreshOn401, timeoutMs };
  const pick = ({ signal, retry, timeoutMs: perRequest, responseType }) => ({ signal, retry, timeoutMs: perRequest, responseType });
  return {
    get: (path, { params, ...rest } = {}) => request(ctx, "GET", buildUrl(baseUrl, path, params), pick(rest)),
    delete: (path, { params, ...rest } = {}) => request(ctx, "DELETE", buildUrl(baseUrl, path, params), pick(rest)),
    post: (path, { body, ...rest } = {}) => request(ctx, "POST", buildUrl(baseUrl, path), { body: body ?? {}, ...pick(rest) }),
    put: (path, { body, ...rest } = {}) => request(ctx, "PUT", buildUrl(baseUrl, path), { body: body ?? {}, ...pick(rest) }),
  };
}

// ApiErrorの種別から、利用者へ見せる固定の文言を選ぶ。error.message（内部メッセージ）は表示しない。
// messagesで一部を上書きできる。キーは、"network"・"parse"・"http"・"http:<status>"・"default"。
const DEFAULT_MESSAGES = {
  network: "通信に失敗しました。接続を確認して、もう一度お試しください。",
  timeout: "通信が時間切れになりました。接続を確認して、もう一度お試しください。",
  parse: "データを読み取れませんでした。時間をおいてお試しください。",
  http: "処理に失敗しました。時間をおいてお試しください。",
  "http:401": "ログインの有効期限が切れました。もう一度ログインしてください。",
  "http:403": "この操作は許可されていません。",
  "http:404": "対象が見つかりませんでした。",
  "http:429": "アクセスが集中しています。時間をおいてお試しください。",
  default: "エラーが発生しました。時間をおいてお試しください。",
};

export function messageForApiError(error, messages = {}) {
  const table = { ...DEFAULT_MESSAGES, ...messages };
  if (!(error instanceof ApiError)) return table.default;
  if (error.kind === "http") return table[`http:${error.status}`] ?? table.http;
  return table[error.kind] ?? table.default;
}
