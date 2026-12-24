# 共有UIコンポーネント（`shared/ui/`, `shared/pwa/`, `shared/sfx/`, `shared/hooks/`）

複数の独立ビルドフロントエンドアプリで同一サイトを構成するプロダクト（examination等）を対象とする。プロダクト固有の値を持たない、または小さなpropsで汎用化できる横断的UIコンポーネントを`shared/ui/`へ集約する。PWAキャッシュ更新パターン（`shared/pwa/`）・効果音（`shared/sfx/`）・汎用Reactフック（`shared/hooks/`）と同様の扱いである。`sync-manifest.local.json`経由でsymlink共有する。セットアップ手順は[`service-worker-update-pattern.md`](service-worker-update-pattern.md)「セットアップ手順」を参照する（考え方は共通）。

## 提供するコンポーネント

目的のコンポーネントを探しやすくするため、一覧表を示す。詳細は各項目のリンク先を参照する。

| コンポーネント | 用途 |
|---|---|
| [`common-theme.css`](#sharedui-common-themecss) | フレームワーク非依存の共通テーマ（フォント・フェードイン/アウト等） |
| [`bootstrap-theme.css`](#sharedui-bootstrap-themecss) | Bootstrap 5.3向けダークモード対応テーマ |
| [`theme-init.js`](#shareduitheme-initjs) | 描画前にテーマを`<html>`へ反映する初期化スクリプト |
| [`NavigationOverlay.jsx`](#shareduinavigationoverlayjsx) | 全ページ遷移時の読み込み中オーバーレイ |
| [`BackToTop.jsx`](#shareduibacktotopjsx) | 他ページへ戻るリンク |
| [`OtherApps.jsx`](#shareduiotherappsjsx) | 「他のアプリもどうぞ」の共通表示・ハブページへのリンク |
| [`SpeculationRules.jsx`](#shareduispeculationrulesjsx) | Speculation Rules APIによる他ページのprefetch |
| [`BackendCacheWarmer.jsx`](#sharedpwabackendcachewarmerjsx) | 初回訪問時のバックエンドAPIキャッシュ温め |
| [`resizeTextareaToFitContent.js`](#shareduiresizetextareatofitcontentjs) | textareaを入力内容に応じて高さ可変にする |
| [`ShareButton.jsx`](#shareduisharebuttonjsx) | QRコード表示・URLコピーの共有ボタン＋モーダル |
| [`getAppVersionDefine.js`・`formatBuildTime.js`](#shareduigetappversiondefinejsshareduiformatbuildtimejs) | トップページのバージョン・更新日時表示 |
| [`createVersionJsonPlugin.js`](#shareduicreateversionjsonpluginjs) | `dist/version.json`書き出しVite複合プラグイン |
| [`wadodon.mp3`](#sharedsfxwadodonmp3) | 太鼓のイントロ音（出題の合図等） |
| [`click.mp3`・`shock.mp3`](#sharedsfxclickmp3sharedsfxshockmp3) | 決定/クリック音、不正解・警告のブザー音 |
| [`success.mp3`・`failure.mp3`](#sharedsfxsuccessmp3--sharedsfxfailuremp3) | 操作の成功・失敗を通知する汎用効果音 |
| [`success-2.mp3`](#sharedsfxsuccess-2mp3) | `success.mp3`の別バリエーション |
| [`ErrorBoundary.jsx`](#shareduierrorboundaryjsx) | 未捕捉例外時のError Boundary・クライアントエラー報告 |
| [`renderApp.jsx`](#shareduirenderappjsx) | StrictModeとErrorBoundaryで包んでアプリを描画する |
| [`AppShell.jsx`](#shareduiappshelljsx) | 起動時の定型の部品を、決まった順序で組み立てる |
| [手動切り替えリンクパターン](#手動切り替えリンクパターンブルーグリーンカナリアデプロイ) | ブルーグリーン/カナリアでのstable切り替え導線（パターンのみ、コンポーネント非提供） |
| [`useLocalStorageState.js`](#sharedhooksuselocalstoragestatejs) | `localStorage`とReact stateの双方向同期hook |
| [`useSessionStorageState.js`](#sharedhooksusesessionstoragestatejs) | `sessionStorage`とReact stateの双方向同期hook（JSON対応） |
| [`useValueChange.js`](#sharedhooksusevaluechangejs) | 前回値との比較による同期的state更新hook |
| [`useAutoRefresh.js`](#sharedhooksuseautorefreshjs) | 画面の再表示時・表示中の一定間隔で再取得を促すhook |
| [`useWakeLock.js`](#sharedhooksusewakelockjs) | 画面スリープ防止hook（フィーチャー検出付き） |
| [`useSpeechRecognition.js`](#sharedhooksusespeechrecognitionjs) | ブラウザ標準音声認識hook（フィーチャー検出付き） |
| [`ConfirmDialog.jsx`](#shareduiconfirmdialogjsx) | 元に戻せない操作の前に挟む確認ダイアログ |
| [`NotificationProvider.jsx`](#shareduinotificationproviderjsx) | `alert()`の代わりに使うトースト通知 |

### `shared/ui/common-theme.css`

フレームワーク非依存の共通テーマ（issue #236）。共通フォント（[`frontend-ui-conventions.md`](frontend-ui-conventions.md)）・フェードイン/アウトの共通ユーティリティ（`.fade-in`/`.fade-out`）を提供する。ボタン押下時の軽い触覚的フィードバックも提供する。Bootstrap・Tailwind等どのCSSフレームワークを使うプロダクトでも利用できる。Bootstrap固有のダークモード対応は含まない。それが必要な場合は下記`bootstrap-theme.css`を使う。

利用側のグローバルCSSへ`@import`する。

```css
@import "./common-theme.css";
```

「M PLUS Rounded 1c」フォント自体の読み込みは利用側の既存の資産管理方針に従う。本ファイルは`font-family`の指定のみ行う。Google Fonts CDNからの読み込みは避ける。追加のDNS解決・TLSハンドシェイクがレンダリングをブロックし、Lighthouse Performanceスコアを悪化させるためである。代わりに`@fontsource/m-plus-rounded-1c`パッケージ（400・700ウェイト）によるnpmバンドルを推奨する（karuta#1761で実機確認）。

`.fade-in`/`.fade-out`は**トグル駆動**のユーティリティである。要素をopacity: 0の状態でマウントしておき、その後任意のタイミングでクラスを付与・削除してtransitionさせる仕組みである。トースト通知等、表示⇄非表示を繰り返す用途に向いている。「要素がDOMに挿入された瞬間に1回だけ自動再生したい」（起動時のオープニング演出等）というユースケースを考える。呼び出し側の状態管理（マウント直後はopacity: 0でレンダリングし、次のレンダリングでクラスを付与する等）が別途必要になり、素直には使えない。そのような用途には`@keyframes` + `animation`ベースの独自実装が適する（`uchi-stock/kingyo`の`.app-opening-fade-in`が実例）。両者は解決する問題自体が異なるため、意図的に別実装のままとした。詳細は[uchi-stock/kingyo#140](https://github.com/uchi-stock/kingyo/issues/140)参照。

### `shared/ui/bootstrap-theme.css`

Bootstrap 5.3ベースのアプリ向け共通テーマ（issue #232）。ダークモード（`data-bs-theme="dark"`）対応・Bootstrapボタンコンポーネントのダークモード配色等、Bootstrap固有の部分を提供する。フレームワーク非依存の部分（共通フォント・フェードイン/アウト・ボタン押下時の触覚的フィードバック）は上記`common-theme.css`を`@import`している。このため**本ファイルを利用する場合は`common-theme.css`も同じディレクトリへ併せてsymlinkすること**（`@import`の相対パス解決に必要）。かるた札の意匠等プロダクト固有のスタイルは含まない。

利用側でBootstrap 5.3本体を読み込み、以下のようにグローバルCSSへ`@import`する。読み込み元は`bootstrap`パッケージによるnpmバンドルを推奨する。外部CDNは追加のDNS解決・TLSハンドシェイクがレンダリングをブロックし、Lighthouse Performanceスコアを悪化させるため避ける（karuta#1761で実機確認）。

```css
@import "./bootstrap-theme.css";
```

ダークモードの切り替え（`<html data-bs-theme="dark">`等の付与・トグルUI）自体は利用側アプリの責務であり、本ファイルはCSS側の追従のみを担う。

### `shared/ui/theme-init.js`

描画前に、保存済みのテーマを`<html>`の`data-bs-theme`へ反映する初期化スクリプトである（issue #1843）。保存値は`localStorage`の`theme`で、`light`・`dark`・`system`のいずれかである。CSP（`script-src 'self'`）でインラインスクリプトを禁止するプロダクト向けに、外部ファイルとして提供する。設定画面を持たないプロダクトは、保存値が無いため「システム」として動き、OSの配色変更にも追従する。

`sync-manifest.local.json`で公開ディレクトリ（`frontend/public/`等）へsymlinkし、`index.html`の`<head>`で通常スクリプトとして同期実行する。モジュール（`type="module"`）にすると実行が描画後へ遅れ、ちらつき防止にならない。

```html
<script src="/theme-init.js"></script>
```

配置先のパスは、配信構成（サブパス配信等）に合わせて利用側で決める。テーマの保存・切り替えUI自体は利用側アプリの責務である。

### `shared/ui/NavigationOverlay.jsx`

SPAクライアントサイドルーティングを導入しない全ページ遷移の設計で、リンククリックから実際の画面遷移までの間、読み込み中であることが分かるオーバーレイを表示する。プロダクト固有の値は無い。ただし利用側のCSSに、JSがclickイベントでvisibleクラスを付け外しする状態遷移を表現する以下のルールが必要（Bootstrapのユーティリティだけでは表現できないため）。

```css
.nav-overlay {
  display: none;
}

.nav-overlay.visible {
  display: flex;
}
```

### `shared/ui/BackToTop.jsx`

他ページへ戻るリンク。`href`（既定`"/"`）・`label`（既定`"← トップに戻る"`）をpropsで受け取る。

```jsx
<BackToTop href="/" label="← トップに戻る" />
```

### `shared/ui/OtherApps.jsx`

「他のアプリもどうぞ」の共通表示（#1977）。アプリ一覧の単一ソースは`site/apps.json`で、ハブページ（<https://bamiyanapp.github.io/dev-standards/>）に公開されている。symlink共有では兄弟ファイルを相対importできないため、一覧は`apps` props（`site/apps.json`と同じ形）で受け取る。`currentAppId`で自分自身を除外する。`apps`を渡さない場合は、ハブページへのリンクだけを出す。各アプリは、トップページやフッター等にこの部品を置き、ハブページへ辿れるようにする。

```jsx
import OtherApps from "./OtherApps.jsx"; // symlink
<OtherApps apps={apps} currentAppId="karuta" />
```

### `shared/ui/SpeculationRules.jsx`

Speculation Rules API（Chrome）による他ページのprefetch。`urls`（先読み対象のURL一覧）をpropsで受け取る。現在ページ自身は自動的に除外する。データセーバー有効時・低速回線時は先読みしない。

CSPを付けている場合は、`script-src`へ`'inline-speculation-rules'`を足す。無いと、インラインの`<script type="speculationrules">`が違反になる（[`security-headers-pattern.md`](security-headers-pattern.md)、issue #1742）。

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

### `shared/ui/ShareButton.jsx`

現在のページをQRコードで表示し、URLをワンタップコピーできるボタン＋モーダル。スマートフォンオンリーの利用環境での画面共有を想定。

**既定表示はBootstrap 5.3クラス実装（issue #328・PR #349）**。
daisyUI（Tailwind）構成では、`renderModal`でモーダルの表示だけを差し替えられる。
ロジック（開閉・URL取得・コピー）を書き写さずにsymlinkで使える。
ErrorBoundaryの`renderFallback`と同型である（Camp-Stock#582）。
`renderModal({ label, shareUrl, copied, onCopy, onClose })`の戻り値を表示する。
QRコードは、参照側で`qrcode.react`の`QRCodeSVG`へ`shareUrl`を渡す。
差し替え前は、クラス名をdaisyUI用に書き換えたローカルコピーを持つ方式だった。
実例はCamp-Stock `frontend/src/components/ShareButton.jsx`である（issue #393）。

TypeScriptから使うときは、型定義（`ShareButton.d.ts`）を、`ShareButton.jsx`と同じ名前でsymlinkする。型定義があれば、`renderModal`等の使わないpropsは、渡さなくてよい（#1927）。
特定のCSSフレームワークのクラスを固定する共有部品には制約がある。
異なるフレームワークの消費者に同時対応できないという制約である。
そのため、この種の部品を追加・変更する際は注意する。
[`consumer-repositories.md`](consumer-repositories.md)で全消費側の構成を確認すること。

```jsx
<ShareButton label="このページを共有" />
```

**依存関係**: `qrcode.react`を利用側の`package.json`へ追加する必要がある（dev-standards側では強制できない）。

**Viteの`resolve.preserveSymlinks`が必須**: `ShareButton.jsx`のようにnpmパッケージをimportするコンポーネントをsymlink経由で共有する場合を考える。Viteは既定でシンボリックリンクの実体パス（dev-standards配下）を起点に`node_modules`を探索する。このため利用側にインストール済みの`qrcode.react`を見つけられずビルドエラーになる。利用側の`vite.config.js`へ以下を追加すること。PRECACHE等プロダクト固有値を持たないコンポーネント同士でも、npmパッケージに依存する共有コンポーネントを1つでも導入する場合はアプリ全体でこの設定が必要になる。

```js
export default defineConfig({
  // ...
  resolve: {
    preserveSymlinks: true,
  },
});
```

**karutaの招待画面は意図的に非採用（issue #1168）**: `ShareButton.jsx`はボタン押下でモーダルを開くUXである。karutaのクイズ大会招待画面（`QuizRoomInfoView`）は、画面遷移直後からQRコード・招待URLを常時表示する設計（issue #547）である。モーダル化すると閲覧に追加のタップが必要になり、この設計意図に反するため、QRコード生成・URLコピーのロジックのみを画面側で個別実装し、`ShareButton.jsx`自体はsymlinkしていない。CSSフレームワーク不一致（daisyUI等）以外にも、インタラクションモデルの不一致（常時表示 vs. モーダル）が非採用理由になり得る一例である。

### `shared/ui/getAppVersionDefine.js`・`shared/ui/formatBuildTime.js`

[`frontend-ui-conventions.md`](frontend-ui-conventions.md)「トップページの必須構成」（バージョン・更新日時の表示）を実装するための2つの関数。`getAppVersionDefine.js`はNode.js側（`vite.config.js`）で動く点が他の`shared/ui/`コンポーネントと異なる。ブラウザで動くReactコンポーネントではない。

`vite.config.js`:

```js
import getAppVersionDefine from "./getAppVersionDefine.js"; // symlink

export default defineConfig({
  define: {
    ...getAppVersionDefine(new URL("../package.json", import.meta.url)),
  },
});
```

`package.json`のパスは呼び出し側で指定する。semantic-releaseがバージョンを更新するリポジトリルートの`package.json`か、アプリ自身の`package.json`かはプロダクトの構成による。`getAppVersionDefine.js`は`vite.config.js`から直接importするNode.js側のファイルである。そのため、他の`shared/ui/`コンポーネント（`src/components/`配下）とは異なる場所に置く。`vite.config.js`と同じディレクトリへsymlinkすること。

アプリ側のコンポーネントの実装例を以下に示す（表示位置・マークアップはプロダクトごとに異なるため、この部分は共有しない）。

```jsx
import formatBuildTime from "./formatBuildTime.js"; // symlink

function AppHeader() {
  return (
    <p>
      v{__APP_VERSION__} / 更新日時: {formatBuildTime(__APP_BUILD_TIME__)}
    </p>
  );
}
```

### `shared/ui/createVersionJsonPlugin.js`

[`frontend-ui-conventions.md`](frontend-ui-conventions.md)「バージョン情報の外部公開（任意、ブルーグリーン運用等向け）」を実装するためのVite複合プラグイン。`getAppVersionDefine.js`と同様、Node.js側（`vite.config.js`）で動く。`__APP_VERSION__`はJSバンドルへ直接埋め込まれるだけで`index.html`には現れない。このため、`curl`のみで外部から取得できる専用の静的ファイル（`dist/version.json`）をビルド後に書き出す。

`vite.config.js`:

```js
import createVersionJsonPlugin from "./createVersionJsonPlugin.js"; // symlink

export default defineConfig({
  plugins: [
    createVersionJsonPlugin(new URL("../package.json", import.meta.url)),
  ],
});
```

`getAppVersionDefine.js`と同じディレクトリへsymlinkし、同じ`package.json`パスを渡す。必須構成ではなく、stable/canary等の複数stageを並行デプロイするプロダクトが運用状態の可視化に使う任意機能である。

### `shared/sfx/wadodon.mp3`

太鼓のイントロ音（issue #786）。クイズ・ゲーム系プロダクトで「出題の合図」等に使える汎用的な効果音で、karuta（`bamiyanapp/karuta`）から切り出したもの。プロダクト固有の値は無いプレーンな音声ファイルのため、propsやAPIは無く、利用側で`new Audio("wadodon.mp3")`のように直接参照するだけでよい。

Viteの`public/`ディレクトリ配下へsymlinkすることを想定している（`public/`配下はビルド時に加工されずそのままコピーされるため、`base`設定に関わらず相対パスでの参照が崩れない）。iOS Safari等の自動再生ポリシー対策（ユーザー操作の中で一度再生してから使い回す）が必要な場合を考える。karutaの`frontend/src/utils/audioUnlock.js`の実装を参考にする。

### `shared/sfx/click.mp3`・`shared/sfx/shock.mp3`

決定/クリック音（`click.mp3`）と、不正解・失敗・警告を強く印象付けるブザー/アラート音（`shock.mp3`）（issue #314）。Electric-Chair-Arena（`bamiyanapp/Electric-Chair-Arena`）から切り出したもの。`click.mp3`は椅子選択・クイズの回答決定・メニュー選択等の「選択を確定した」汎用UIフィードバック音である。`shock.mp3`はクイズの不正解演出・ゲームオーバー演出等の「失敗・警告」を印象付けたい場面で使える。いずれもプロダクト固有の値は無いプレーンな音声ファイルのため、propsやAPIは無く、利用側で`new Audio("click.mp3")`のように直接参照するだけでよい。

Next.jsの`public/`ディレクトリもVite同様、ビルド時に加工されずそのままコピーされるため、同じ考え方でsymlinkできる。

### `shared/sfx/success.mp3` / `shared/sfx/failure.mp3`

操作の成功・失敗を通知する汎用的な効果音（`uchi-stock/kingyo`issue #144〜由来の「捕獲成功」「掬い失敗」の音を、プロダクト固有の演出を含まない部分として切り出したもの）。ゲーム・ツール系プロダクトで、何らかの操作の成否をフィードバックする場面に広く使える。`shock.mp3`（不正解・警告を強く印象付けるブザー音）に対し、こちらはより穏やかな「掬い損ねた」程度の一般的なミス演出向け。

```jsx
import successSoundUrl from './assets/sounds/success.mp3'
import failureSoundUrl from './assets/sounds/failure.mp3'

const playSuccessSound = usePlaySound(successSoundUrl)
const playFailureSound = usePlaySound(failureSoundUrl)
```

（`usePlaySound`のようなHTMLAudioElement再生用フック自体は本ドキュメントの対象外。利用側で用意する）

プロダクト固有の追加演出（例: kingyoの「ポイが破れる」効果音）は対象外で、各プロダクト側で個別に用意する。

### `shared/sfx/success-2.mp3`

`success.mp3`の別バリエーション（issue #316）。Electric-Chair-Arenaの「セーフ」演出音から切り出したもの。役割は`success.mp3`と同じ「操作の成功を通知する汎用音」だが、音自体が別物のため、片方へ統合せず選べるバリエーションとして追加した。プロダクトの雰囲気に合わせて`success.mp3`・`success-2.mp3`のどちらかを選ぶ。`failure.mp3`との組み合わせは利用側の判断に委ねる（`success-2.mp3`用の専用`failure`バリエーションは無い）。

### `shared/ui/renderApp.jsx`

アプリを、`StrictMode`と`ErrorBoundary`で包んで描画する（[#1380](https://github.com/bamiyanapp/dev-standards/issues/1380)）。
どのプロダクトの`main.jsx`も、同じ包み方をする。違うのは、報告先URL等の値だけである。

```jsx
import renderApp from "./renderApp.jsx"; // symlink
renderApp(<><App /><PwaUpdatePrompt /></>, { reportUrl: `${API_BASE_URL}/report-client-error` });
```

- 第2引数は、`reportUrl`・`fallbackUrl`・`renderFallback`・`rootElement`である。前の3つは`ErrorBoundary`へ渡す
- `rootElement`を省略すると、`id="root"`の要素へ描画する。無ければ、分かる文言のエラーにする
- 戻り値は、`createRoot`が返すrootである

### `shared/ui/AppShell.jsx`

アプリ起動時の定型の部品を、決まった順序で組み立てる（[#1380](https://github.com/bamiyanapp/dev-standards/issues/1380)）。
順序は、Service Worker登録・バックエンドの先読み・更新通知・URLの先読み・遷移オーバーレイ・ユーザーメニュー・トップへ戻る・ページである。

```jsx
import AppShell from "./AppShell.jsx"; // symlink
<AppShell
  parts={{ ServiceWorkerRegistration, BackendCacheWarmer, UpdateNotifier, SpeculationRules, NavigationOverlay, UserMenu, BackToTop }}
  prefetchUrls={["/", "/settings/"]}
  backendEndpoints={[`${API_BASE_URL}/items`]}
  getBackendAuthToken={getToken}
  warmedFlagKey="my-app-backend-cache-warmed"
  page={<Page />}
/>
```

- 部品は、`parts`で注入する。symlink共有では、兄弟のファイルを相対importできないためである
- 渡さなかった部品は、描画しない。使わない部品は、省けばよい
- `prefetchUrls`・`backendEndpoints`が空なら、`SpeculationRules`・`BackendCacheWarmer`を描画しない
- `swUrl`・`warmedFlagKey`を渡さなければ、部品の既定値に任せる
- `showBackToTop={false}`で、トップページ等の`BackToTop`を省く
- `UserMenu`は、プロダクト固有の部品として、呼び出し側から渡す。汎用化はしない（理由は、下の「`UserMenu`を汎用化しない理由」）
- TypeScriptから使うときは、型定義（`AppShell.d.ts`）を、`AppShell.jsx`と同じ名前でsymlinkする。symlinkの名前が`SharedAppShell.jsx`なら、`SharedAppShell.d.ts`にする。TypeScriptは、importした名前に対応する`.d.ts`を探すためである。型定義があれば、使わないprops（`swUrl`等）は、渡さなくてよい

#### `UserMenu`を汎用化しない理由（#1666）

- ログイン・ログアウトのリンク先（`/_login`・`/_logout`等）は、認証基盤に依存する。examinationは、Cognito + Lambda@Edge（[`serverless-static-site-pattern.md`](serverless-static-site-pattern.md)）である。Firebase Authenticationを使うuchi-stockは、認証の仕組みが違う
- 参照側のうち、同じ認証基盤で、同種のユーザーメニューを持つのは、examinationだけである。karutaは、ログインを持たず、ユーザーメニューが無い
- iOS Safariのフォーカス挙動への対応を含み、実機での確認が要る。利用者が1つの段階で、共有の部品にすると、変更のたびに、他の参照側へ影響の確認が要る
- 同じ認証基盤の参照側が、2つ目に現れたら、そのときに汎用化を再検討する。認証の汎用部分は、すでに`shared/lambda`にある（#1378）。画面側の部品を足すのは、その後でよい

### `shared/ui/ErrorBoundary.jsx`

レンダリング中の未捕捉例外で画面が真っ白なまま操作不能になる事象への対策となるReact Error Boundary。`reportUrl`（任意）propを渡すと、捕捉した例外情報をサーバーサイドのログへ残すエンドポイントへfire-and-forgetで送信する。対になる`shared/lambda/clientErrorReporting.js`と合わせ、詳細は[`client-error-reporting-pattern.md`](client-error-reporting-pattern.md)を参照。

```jsx
<ErrorBoundary reportUrl={`${API_BASE_URL}/report-client-error`}>
  <App />
</ErrorBoundary>
```

`fallbackUrl`（任意）propを渡すと、例外検知時に`window.location.reload()`の代わりに自動的にそのURLへ遷移する（karuta issue #1328由来）。A/Bテスト等で複数バリアントを配信している環境で、現在表示中のバリアントに問題がある場合に別バリアントへ明示的に退避させたいケースを想定している。本コンポーネント自体はどのバリアント機構にも依存せず、遷移先URLの文字列を受け取るだけの汎用的なインターフェースである。ブルーグリーン/カナリアデプロイでの利用例は後述の「手動切り替えリンクパターン」を参照。

```jsx
<ErrorBoundary fallbackUrl={`/stable${window.location.search}`}>
  <App />
</ErrorBoundary>
```

#### Bootstrap以外のCSSフレームワークの場合（`renderFallback`）

フォールバック画面のマークアップは、既定ではBootstrap 5.3のクラスを前提にしている。Tailwind CSS等の参照側は、`renderFallback`を渡すと、ロジック（例外の捕捉・報告・遷移）を書き写さずに、symlinkで使える（issue #1420）。

```jsx
<ErrorBoundary
  reportUrl={`${API_BASE_URL}/report-client-error`}
  renderFallback={({ reload, error }) => (
    <div className="flex h-screen flex-col items-center justify-center gap-4">
      <p className="font-bold">エラーが発生しました</p>
      <button type="button" className="rounded bg-blue-600 px-4 py-2 text-white" onClick={reload}>
        再読み込み
      </button>
    </div>
  )}
>
  <App />
</ErrorBoundary>
```

- `reload`は、再読み込みの操作である。`fallbackUrl`があればそこへ遷移し、無ければ`window.location.reload()`を呼ぶ。参照側が同じ分岐を書かずに済む
- `error`は、捕捉した例外である。画面に表示する場合は、利用者へ内部情報を見せないよう注意する
- 未指定のときは、従来のBootstrapの表示になる。既存の参照側には影響しない
- 同じ制約（CSSフレームワークの固定）があった`ShareButton.jsx`にも、同じ方式（`renderModal`）を広げた（Camp-Stock#582）

### 手動切り替えリンクパターン（ブルーグリーン/カナリアデプロイ）

ErrorBoundaryが検知できない軽微な不具合（クラッシュに至らない表示崩れ等）向けに、ユーザー自身が安定版（stable）へ切り替えられる導線のパターンを考える。karuta（issue #1329）での実装を元にした。dev-standards#733（ブルーグリーンデプロイ方式の開発共通化）の検討対象の1つとして、独立した共有コンポーネントではなくパターンとして文書化する。CloudFront Functions側のCookie制御・stage別ビルド構成等、プロダクト固有のインフラ実装に依存する部分が大きいためである。

- ビルド時のmode判定（例: Viteの`import.meta.env.MODE`）でcanaryビルドの場合のみ表示する
- クリック時は単純に`/stable${検索クエリ}`等の固定パスへ遷移するだけでよい。CloudFront Functions（viewer-request）側は「`/stable/`への明示アクセス」をきっかけに、stableへ固定する（sticky Cookie発行等）。以後の通常アクセスもstableへ固定される。こうしておけばリンク自体に複雑なロジックは不要になる

```jsx
export default function StableSwitchLink() {
  if (import.meta.env.MODE !== "canary") {
    return null;
  }

  return (
    <p className="small mt-2">
      <a href={`/stable${window.location.search}`} className="text-muted">
        画面に問題がある場合はこちら（安定版への切り替え）
      </a>
    </p>
  );
}
```

`shared/ui/`配下の共有コンポーネントとしては提供しない。CloudFront Functions側の対応するロジック（stage固定ヘッダーの設定等）が無いと単に404になるだけで機能しない。このため、ブルーグリーンデプロイ基盤全体（dev-standards#733の他のサブissue）を導入したプロダクトでのみ意味を持つ。

### `shared/hooks/useLocalStorageState.js`

`localStorage`とReact stateを双方向同期する汎用hook（issue #559）。karuta（`bamiyanapp/karuta`）から切り出したもの。キー名・値の型はすべて呼び出し側から注入され、プロダクト固有のロジックは含まない。`parse`/`format`関数（任意）を渡すと文字列以外の値も扱える。

```jsx
import { useLocalStorageState } from "./hooks/useLocalStorageState.js";

const [volume, setVolume] = useLocalStorageState(
  "myapp-volume",
  1,
  (v) => Number(v),
  (v) => String(v)
);
```

`parse`/`format`を省略すると素の文字列としてそのまま扱う。

### `shared/hooks/useSessionStorageState.js`

`sessionStorage`とReact stateをJSONシリアライズで双方向同期する汎用hook（issue #559）。karutaから切り出したもの。オブジェクト・配列等、JSONで表現できる値をそのまま渡せる。

```jsx
import { useSessionStorageState } from "./hooks/useSessionStorageState.js";

const [answers, setAnswers] = useSessionStorageState("myapp-answers", []);
```

読み書きに失敗した場合（プライベートブラウジング等でのストレージアクセス不可を含む）は`defaultValue`にフォールバックする。

### `shared/hooks/useValueChange.js`

「前回レンダー時の値と比較し、変わっていれば副作用の無いstate更新を同期的に行う」パターンの共通化hook（issue #560）。karutaから切り出したもの。`useEffect`内での無条件`setState`は`react-hooks/set-state-in-effect`ルールに抵触する。これを避けるため、Reactが推奨する「レンダー中のstate調整」の代替手段にあたる。外部キーの変化・接続状態の監視等、値の変化検知一般に同型で繰り返し現れる。

```jsx
import { useValueChange } from "./hooks/useValueChange.js";

useValueChange(connectionStatus, (current, previous) => {
  setLastStatusChangeAt(Date.now());
});
```

`onChange`は副作用を伴わない同期的なstate更新のみを行うこと（レンダー中に呼ばれるため、fetch等の非同期処理やDOM操作は別途`useEffect`に書く）。`value`自体の導出ロジック（前回値への依存を含む複雑な分岐等）はこのhookの対象外とし、呼び出し側に委ねる。

### `shared/hooks/useAutoRefresh.js`

`useAutoRefresh(callback, { intervalMs })`は、画面の再表示時と、表示中の一定間隔で`callback`を呼ぶ。複数人が同じデータを操作するPWAで、他の人の変更を反映するために使う。

- `visibilitychange`で再表示されたときに、`callback`を呼ぶ。非表示の間は、タイマーを止める
- `intervalMs`を省略すると、再表示時だけ呼ぶ
- アンマウント時に、リスナーとタイマーを解除する。`document.visibilityState`が無い環境でも例外を投げない
- データの取得と反映は呼び出し側に残す。方式の規約は[`frontend-ui-conventions.md`](frontend-ui-conventions.md)の「データ更新方式」を参照する

### `shared/hooks/useWakeLock.js`

`active`がtrueの間、画面のスリープを防止するhook（issue #561）。karutaから切り出したもの。Wake Lock API未対応環境（iOS Safari等）でも例外を投げず何もしない（フィーチャー検出）。「開発環境の制約（スマホオンリー）」で述べているiOS Safari非対応APIへの対策の実装例。タブ非表示による自動解放後は、`visibilitychange`イベントで再取得する。

```jsx
useWakeLock(isPlayingQuiz);
```

<!-- jscpd:ignore-start -->
<details>
<summary>ソースを表示（mermaid記法）</summary>

```mermaid
flowchart TD
    A[activeがtrueに変化] --> B{Wake Lock API対応?}
    B -->|"未対応（'wakeLock' in navigatorがfalse）"| C[何もしない]
    B -->|対応| D[navigator.wakeLock.request 'screen']
    D --> E[画面スリープを防止]
    E --> F[タブが非表示になる]
    F --> G[ブラウザが自動でロックを解放]
    G --> H[releaseイベント発火、sentinelRefをクリア]
    H --> I[visibilitychangeでタブが可視状態に戻る]
    I --> D
```

（mermaid記法のソースは畳み込んで維持し、下に`enable_mermaid_render`の再レンダリング画像を貼る理由・運用は[`documentation-format-conventions.md`](documentation-format-conventions.md)「`enable_mermaid_render`との関係」を参照）

</details>
<!-- jscpd:ignore-end -->

![useWakeLockの状態遷移 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/shared-ui-components.png?beb71737bdbeb49528789ad5abe978120c826f13)

### `shared/hooks/useSpeechRecognition.js`

ブラウザ標準の音声認識（`SpeechRecognition`/`webkitSpeechRecognition`）を1回分（`start()`〜結果またはエラーまで）実行するhook。examination#78で導入したロジックをdev-standards#1270で切り出した。標準のDOM型定義に含まれていない（Chrome系ブラウザ独自実装が事実上の標準として広く使われているのみ）ため、`useWakeLock.js`と同様にフィーチャー検出のみ行う。未対応環境（iOS Safari・Firefox等）では`isSupported`が`false`になり、`start()`は何もしない。

```jsx
const { isSupported, start } = useSpeechRecognition({
  lang: "ja-JP", // 既定値のため省略可
  onResult: (transcript) => {
    /* 認識結果を受け取ったとき */
  },
  onError: (error) => {
    /* ブラウザから認識エラーが通知されたとき */
  },
  onNoResult: () => {
    /* 発話が検出できずに終了したとき（結果・エラーいずれも無いまま終了） */
  },
});

<button onClick={start} disabled={!isSupported}>話す</button>
```

音声合成（`SpeechSynthesis`）側は標準のDOM型定義に含まれるため、本hookの対象外とする（プロダクト固有の声選択ロジック等は利用側に委ねる）。

### `shared/ui/ConfirmDialog.jsx`

元に戻せない操作（削除・共有リンクの無効化・メンバーの除外等）の実行前に挟む確認ダイアログである。ネイティブの`<dialog>`を使う。フォーカスの閉じ込めとEscキーでのキャンセルは、ブラウザに任せる。

- props: `open`・`title`・`message`・`confirmLabel`・`onConfirm`・`onCancel`
- 初期フォーカスは、キャンセル側に置く。`onConfirm`がPromiseを返す間は、実行ボタンを無効にする
- 見た目は`className`・`confirmClassName`・`cancelClassName`で上書きできる。既定はBootstrap 5.3のクラスである。Tailwind等の参照側は、クラス名を渡す
- `window.confirm`は使わない（ボタン文言を変えられず、何が起きるかを伝えにくい）

### `shared/ui/NotificationProvider.jsx`

`alert()`の代わりに使うトースト通知である。`NotificationProvider`でアプリを包み、`useNotify()`で`notify({ type, message })`を呼ぶ。

- `type`は`error`・`success`・`info`。`success`・`info`は4秒で消える。`error`は利用者が閉じるまで残す
- 同じ文言は重ねて出さない。同時に表示するのは最大3件で、超えたら古いものから消す
- `error`は`role="alert"`、それ以外は`role="status"`である
- 見た目は`containerClassName`・`itemClassName`・`closeLabel`で上書きできる
- 画面の主要な内容が取得できなかった場合は、トーストではなく、画面内のエラー表示と再試行ボタンを出す
- `ApiError`の種別から固定の文言を選ぶ`messageForApiError`は、[`shared-api-client.md`](shared-api-client.md)にある

### 共有コンポーネントのテスト規約

共有コンポーネントを追加・変更するときは、テストを伴う。

- `shared/ui`・`shared/pwa`のコンポーネントは、同じディレクトリの`*.test.jsx`でテストする
- `*.test.jsx`はVitest（jsdom）が実行する。設定は`vitest.config.mjs`である
- `*.test.js`は従来どおり`node --test`が実行する。拡張子で実行系が分かれる
- どちらも`npm test`で実行され、dev-standardsのCIで検証される
- 参照側は、symlinkで取り込んだ共有コンポーネントのテストを複製しない

### `sync-manifest.local.json`への追加例

```json
{
  "symlinks": [
    { "source": "shared/ui/common-theme.css", "target": "app/top/src/common-theme.css" },
    { "source": "shared/ui/bootstrap-theme.css", "target": "app/top/src/bootstrap-theme.css" },
    { "source": "shared/ui/NavigationOverlay.jsx", "target": "app/top/src/components/NavigationOverlay.jsx" },
    { "source": "shared/ui/BackToTop.jsx", "target": "app/top/src/components/BackToTop.jsx" },
    { "source": "shared/ui/SpeculationRules.jsx", "target": "app/top/src/components/SpeculationRules.jsx" },
    { "source": "shared/pwa/BackendCacheWarmer.jsx", "target": "app/top/src/components/BackendCacheWarmer.jsx" },
    { "source": "shared/ui/ShareButton.jsx", "target": "app/top/src/components/ShareButton.jsx" },
    { "source": "shared/ui/resizeTextareaToFitContent.js", "target": "app/top/src/components/resizeTextareaToFitContent.js" },
    { "source": "shared/ui/getAppVersionDefine.js", "target": "app/top/getAppVersionDefine.js" },
    { "source": "shared/ui/formatBuildTime.js", "target": "app/top/src/components/formatBuildTime.js" },
    { "source": "shared/ui/ErrorBoundary.jsx", "target": "app/top/src/components/ErrorBoundary.jsx" },
    { "source": "shared/hooks/useLocalStorageState.js", "target": "app/top/src/hooks/useLocalStorageState.js" },
    { "source": "shared/hooks/useSessionStorageState.js", "target": "app/top/src/hooks/useSessionStorageState.js" },
    { "source": "shared/hooks/useValueChange.js", "target": "app/top/src/hooks/useValueChange.js" },
    { "source": "shared/hooks/useWakeLock.js", "target": "app/top/src/hooks/useWakeLock.js" },
    { "source": "shared/hooks/useSpeechRecognition.js", "target": "app/top/src/hooks/useSpeechRecognition.js" },
    { "source": "shared/sfx/wadodon.mp3", "target": "app/top/public/wadodon.mp3" },
    { "source": "shared/sfx/click.mp3", "target": "app/top/public/click.mp3" },
    { "source": "shared/sfx/shock.mp3", "target": "app/top/public/shock.mp3" },
    { "source": "shared/sfx/success.mp3", "target": "app/top/src/assets/sounds/success.mp3" },
    { "source": "shared/sfx/failure.mp3", "target": "app/top/src/assets/sounds/failure.mp3" },
    { "source": "shared/sfx/success-2.mp3", "target": "app/top/public/success.mp3" }
  ]
}
```

複数の独立ビルドアプリで同一コンポーネントを使う場合は、アプリの数だけエントリを追加する（`source`は同じでよい）。
