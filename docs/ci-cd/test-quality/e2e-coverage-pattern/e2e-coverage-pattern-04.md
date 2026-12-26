# E2Eテストのカバレッジ収集パターン（monocart-reporter）（4 / 5）

## モバイルviewportでの実行

検証端末がスマートフォンのプロダクトでは、デスクトップ向けのE2Eだけでは見えない不具合がある。実例は、縦持ちでの横スクロールと、回転表示したcanvasによるタップの奪い合いである（shock-lab#444・#452）。

`buildPlaywrightConfig()`へ`mobile: true`を渡すと、iPhone 13相当のproject（`mobile-iphone`）を足せる。

```js
export default buildPlaywrightConfig({ defineConfig, devices, reportName: 'アプリ名 E2E Report', basePath: '/', mobile: true });
```

- ブラウザはWebKitではなくchromiumにする。CIのブラウザインストールをchromiumだけにするためである。
- `mobile-iphone`ではカバレッジを収集しない。収集は従来どおり`chromium`だけで行う。
- 画面の確認は`captureScreenshot`で記録し、PRコメントで確認する。スクリーンショット名にはproject名を付ける。デスクトップとモバイルで同名のファイルが上書きされるためである。
- モバイル専用のspecは、`testIgnore`でデスクトップのprojectから外す。


## Claude Codeサンドボックスでのローカル実行

サンドボックスでは、`npx playwright install`が`cdn.playwright.dev`への403で失敗する。egressプロキシの許可リスト外のためである。このコマンドは実行しない。

ブラウザは`/opt/pw-browsers/chromium`へ事前に入っている。環境変数で実行パスを指定すると、参照側のコードを変えずに実行できる。

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/pw-browsers/chromium npx playwright test --trace off
```

- 環境変数は、全projectの`use.launchOptions.executablePath`へ反映される。
- 未設定または空文字なら、何も変わらない。CIには影響しない。
- サンドボックスのchromiumでは、`--no-sandbox`が必要になる場合がある。その場合は、参照側の一時的な設定ファイルで`launchOptions.args`を足す。コミットはしない。


## 認証済みの状態を作る（`shared/e2e/auth.js`）

Cognito + Lambda@Edgeの認証パターンを採るプロダクトを考える。対象パターンは[`serverless-static-site-pattern.md`](../../../infra-auth/serverless-static-site-pattern/README.md)である。この場合は、`loginWithCookies()`で認証済みの状態を作れる。対話的なログインは自動操作しない。事前に取得したrefresh token等を、Cookieとして注入する。

```js
import { loginWithCookies } from './auth.js'; // symlink先

test.beforeEach(async ({ context }) => {
  await loginWithCookies(context, { baseURL: process.env.E2E_BASE_URL, cookies: { refresh_token: process.env.E2E_REFRESH_TOKEN } });
});
```

- Cookie名は引数である。値を環境変数から直接読まない。どのSecretを使うかは、参照側が決める
- 値が空のCookieは注入しない。すべて空なら、例外を投げる。Secretが未設定であることに気づける


## 変更に関係するアプリだけE2Eを実行する（`enable_e2e_path_selection`）

E2Eが本番APIを叩く構成では、無関係なPRでも全アプリを回すと、日次上限（AI呼び出し等）を使い切る（#1705）。

`enable_e2e_path_selection: true`（`self_ref`も必要）を指定すると、PRの変更ファイルに関係する`e2e_packages`の要素だけを実行する。

- 要素に`paths`（globの配列）を足す。例: `{"dir":"app/voice-practice","paths":["shared/**","infra/bot-stack/functions/ai*.js"]}`
- 次のどれかに当てはまる要素を実行する: 自身のdir配下の変更、`paths`に一致する変更、`paths`を持たない要素
- `.github/workflows/`・ルートの`package.json`・`package-lock.json`の変更や、変更ファイルの取得失敗では、全要素を実行する
- 選択結果は、`E2E 対象の選択`ジョブのJob Summaryで確認できる
- 実行しなかった要素は、ジョブ自体がmatrixに現れない。pushイベント（main）では選択せず、全要素を実行する
