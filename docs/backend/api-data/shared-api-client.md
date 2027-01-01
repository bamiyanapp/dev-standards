# フロントエンド共通のAPIクライアント（`shared/api/apiClient.js`）

フレームワーク非依存のESMである。`fetch`の直書きが分散すると、リトライ・エラー判定・URL組み立てが不統一になる。呼び出しを1つのクライアントへ集約する。外部ライブラリ（TanStack Query等）は入れない。

## 使い方

```js
import { createApiClient, ApiError, messageForApiError } from "./shared/apiClient.js"; // symlink先

// baseUrlは環境変数から、この1箇所だけで受け取る
export const api = createApiClient({ baseUrl: import.meta.env.VITE_API_URL });

const items = await api.get("/items", { params: { q: "鳥", page: undefined } }); // undefined・nullは付けない
await api.post("/items", { body: { name: "x" } });
```

- `get`・`delete`は`(path, { params, signal, retry, timeoutMs, responseType })`を取る
- `post`・`put`は`(path, { body, signal, retry, timeoutMs, responseType })`を取る
- `fetch`は`createApiClient({ fetch })`で差し替えられる（テスト・SSR用）
- 応答が204、または本文が空（`content-length: 0`・空文字列）ならnullを返す

## 認証ヘッダー（`getHeaders`）

トークン等のヘッダーは、`getHeaders`で注入する。リクエストのたびに呼ばれ、値が`undefined`・`null`のキーは付けない。

```js
import { getAuth } from "firebase/auth";

export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL,
  getHeaders: async ({ forceRefresh }) => {
    const user = getAuth().currentUser;
    return user ? { Authorization: `Bearer ${await user.getIdToken(forceRefresh)}` } : {};
  },
  shouldRefreshOn401: () => !!getAuth().currentUser,
});
```

- **トークンをstateへ保持せず、都度取得する**。IDトークンの有効期限は約1時間である。起動時の値を使い続けると、1時間後に全APIが401になる（[`lambda-api-firebase-auth-pattern.md`](../../infra-auth/lambda-api-firebase-auth-pattern/README.md)参照）。SDKは、失効が近いトークンを自動で更新して返す
- `shouldRefreshOn401`がtrueを返すとき、401を受けたら`getHeaders({ forceRefresh: true })`で取得し直し、**1回だけ**再試行する。リトライ回数（後述）とは別に数える。再試行後も401なら、`ApiError`を投げる。既定は再試行しない
- `getHeaders`が例外を投げたときは、`ApiError`に変換せず、そのまま投げる。認証SDKの失敗を、通信失敗と区別するためである

## エラー（`ApiError`）

失敗は`ApiError`として投げる。`kind`で区別する。

| kind | 意味 |
|---|---|
| `network` | 通信自体の失敗 |
| `http` | 2xx以外。`status`にHTTPステータス |
| `parse` | 応答がJSONでない |
| `timeout` | `timeoutMs`を超えた |

画面への通知（`alert`等）は、クライアントでは行わない。失敗をどう見せるかは呼び出し側の責務である。

利用者へ見せる文言は、`messageForApiError(error, messages)`で種別から選ぶ。`error.message`（内部メッセージ）は表示しない。`messages`で一部を上書きできる。キーは`network`・`parse`・`timeout`・`http`・`http:<status>`・`default`である。`shared/ui/NotificationProvider.jsx`の`notify`と組み合わせて使う。

## リトライ

`retry: { count, baseDelayMs, maxDelayMs }`で、指数バックオフの再試行ができる。既定はリトライなしである。

- 対象は、`network`と、`http`で`status`が5xxまたは429のものだけである。4xxは再試行しても変わらない
- `post`は、既定でリトライしない。応答を受け取れなかっただけで処理が成功している場合、リトライすると二重登録になるためである。冪等な更新に限り、呼び出し側が指定する
- `AbortSignal`で中断された場合は、リトライせずに`AbortError`を投げる

方針は[`serverless-api-hardening-checklist.md`](serverless-api-hardening-checklist/README.md)の「外部API呼び出し」と同じである。

## タイムアウトとJSON以外の応答

`timeoutMs`は、クライアント全体の既定と、リクエストごとの上書きができる。
既定は無制限である。
対象は、応答ヘッダーの受信から、本文の読み取りの終わりまでである。
ヘッダーが届いたあとで本文が止まった場合も、時間切れになる。
時間切れは`kind`が`timeout`の`ApiError`になる。
既定ではリトライの対象に含めない。
応答が遅いだけの更新系を再送すると、二重登録の恐れがあるためである。
呼び出し側の`AbortSignal`による中断は、`AbortError`のまま投げる。本文の読み取り中でも同じである。

`responseType`は、`"json"`（既定）・`"text"`・`"none"`のどれかである。
JSON以外の応答（プレーンテキスト等）は`"text"`で受け取る。
本文を読まないときは`"none"`にすると、nullを返す。

## 独自のAPI部品からの移行

独自の薄いAPI部品（`api/client.js`等）がある参照側は、次の順で移す。

1. `baseUrl`・認証ヘッダー・401の再取得を、`createApiClient`の引数へ移す
2. タイムアウトを持つ部品は、`timeoutMs`へ置き換える
3. JSON以外の応答を受ける箇所は、`responseType: "text"`へ置き換える
4. 呼び出し側のエラー文言を、`messageForApiError`へ寄せる

移した後の直接呼び出しは、次のlint規則で検知する。

## `fetch`の直接使用の警告（ESLint）

共有ルール`shared/config/eslint.shared-rules.js`の`no-restricted-globals`が、`fetch`の直接使用を警告する。
`sync-manifest.local.json`のsymlinkで配り、flat configへ`createSharedRules()`を足す。
読み込み方は[コード品質規約](../../ci-cd/test-quality/code-quality-conventions/README.md)の「共有ルール」を参照する。
違反がなくなったら、`createSharedRules({ level: 'error' })`へ上げる。
同じ規則を参照側でも設定すると、後に書いた設定だけが効く。
`--max-warnings 0`のパッケージは、警告でもCIが失敗するため、入れる前に移行か例外を済ませる。

1か所だけの例外は、理由を付けた行コメントで許可する。`--`の後ろが理由である。
理由の無いコメントもESLintは受け付けるため、理由の有無はレビューで確認する。

```js
// eslint-disable-next-line no-restricted-globals -- 外部のCDNから、静的ファイルを取得するため
const response = await fetch(url);
```

ファイル単位の例外は、`createSharedRules()`より後ろの設定で`off`にし、理由をコメントで残す。
`fetch`を直接呼ぶ共有部品（`ErrorBoundary.jsx`・`sw.js`等）も、同じように足す。

```js
// api層はfetchを呼ぶ場所である。共有部品（symlink）は、参照側で直せない
{ files: ['src/api/**', 'src/components/ErrorBoundary.jsx'], rules: { 'no-restricted-globals': 'off' } },
```

`window.fetch`・`globalThis.fetch`は、警告しない。
共通クライアント自身が`globalThis.fetch`を既定値にするためである。この書き方で規則を避けない。

## 配布

他の`shared/*`と同様に、`sync-manifest.local.json`のsymlinkで配布する。Viteの`resolve.preserveSymlinks`の注意点は[`shared-ui-components.md`](../../frontend/shared-ui-components/README.md)を参照する。
