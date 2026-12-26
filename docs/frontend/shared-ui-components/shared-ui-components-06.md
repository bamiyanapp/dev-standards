# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（6 / 14）

### `shared/ui/BackToTop.jsx`

他ページへ戻るリンク。`href`（既定`"/"`）・`label`（既定`"← トップに戻る"`）をpropsで受け取る。

```jsx
<BackToTop href="/" label="← トップに戻る" />
```


### `shared/ui/OtherApps.jsx`

「他のアプリもどうぞ」の共通表示（#1977）。アプリ一覧の単一ソースは`site/apps.json`で、ハブページ（<https://bamiyanapp.github.io/dev-standards/>）に公開されている。symlink共有では兄弟ファイルを相対importできないため、一覧は`apps` props（`site/apps.json`と同じ形）で受け取る。`currentAppId`で自分自身を除外する。`apps`を渡さない場合は、ハブページへのリンクだけを出す。各アプリは、トップページやフッター等にこの部品を置き、ハブページへ辿れるようにする。

```jsx
import OtherApps from "./OtherApps.jsx"; // symlink
<OtherApps apps={apps} currentAppId="karuta" categoryLabel="遊び・ゲーム" />
```

`apps`に`category`があれば、自分の用途を引いて、絞り込み済みハブ（`#play`）へ飛ぶ。
用途を直接渡すときは`category`、技術で絞り込むときは`tech`を渡す。
同じ用途のアプリは、一覧の先頭に出る。
URLの形は公開の約束であり、[`hub-page-url-contract.md`](../hub-page-url-contract.md)にある。
一覧は、ハブの`apps.json`から取得してもよい。
CSPを付けている場合は、`connect-src`へハブの出どころを足す。


### `shared/ui/SpeculationRules.jsx`

Speculation Rules API（Chrome）による他ページのprefetch。`urls`（先読み対象のURL一覧）をpropsで受け取る。現在ページ自身は自動的に除外する。データセーバー有効時・低速回線時は先読みしない。

CSPを付けている場合は、`script-src`へ`'inline-speculation-rules'`を足す。無いと、インラインの`<script type="speculationrules">`が違反になる（[`security-headers-pattern.md`](../../backend/api-data/security-headers-pattern/README.md)、issue #1742）。

```jsx
<SpeculationRules urls={["/", "/about/"]} />
```


### `shared/pwa/BackendCacheWarmer.jsx`

初回訪問時にバックエンドAPIをバックグラウンドで先読みし、Service Worker（`shared/pwa/sw.js`）のキャッシュを温めておく。`endpoints`（先読みするURL一覧）・`getAuthToken`（認証トークンを取得する非同期関数、任意）をpropsで受け取る。`warmedFlagKey`（`sessionStorage`のフラグキー、プロダクトごとに固有の値にすること）も同様に受け取る。

```jsx
<BackendCacheWarmer
  endpoints={["https://api.example.com/questions"]}
  getAuthToken={async () => {
    const res = await fetch("/_voice-token", { method: "POST" });
    if (!res.ok) return undefined;
    const { token } = await res.json();
    return token;
  }}
  warmedFlagKey="myapp-backend-cache-warmed"
/>
```


### `shared/ui/resizeTextareaToFitContent.js`

textareaを入力内容に応じて高さ可変にする関数。フックではなくプレーンな関数で、`ref`コールバック（マウント時・既存内容の初期表示）と`onInput`ハンドラ（入力のたび）の両方に同じ関数をそのまま渡せる。

```jsx
import resizeTextareaToFitContent from "./components/resizeTextareaToFitContent.js";

<textarea
  value={value}
  onChange={(e) => setValue(e.target.value)}
  onInput={(e) => resizeTextareaToFitContent(e.target)}
  ref={resizeTextareaToFitContent}
  className="form-control"
  style={{ resize: "none", overflow: "hidden" }}
/>
```

`resize: "none"`・`overflow: "hidden"`をtextarea自体に指定する。ブラウザ標準のリサイズハンドル・スクロールバーを出さないようにすること（Bootstrapに`resize-none`等のユーティリティクラスは無いため、インラインスタイルで指定する）。
