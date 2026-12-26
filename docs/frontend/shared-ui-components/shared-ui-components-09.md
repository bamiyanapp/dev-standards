# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（9 / 13）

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

- ログイン・ログアウトのリンク先（`/_login`・`/_logout`等）は、認証基盤に依存する。examinationは、Cognito + Lambda@Edge（[`serverless-static-site-pattern.md`](../../infra-auth/serverless-static-site-pattern/README.md)）である。Firebase Authenticationを使うuchi-stockは、認証の仕組みが違う
- 参照側のうち、同じ認証基盤で、同種のユーザーメニューを持つのは、examinationだけである。karutaは、ログインを持たず、ユーザーメニューが無い
- iOS Safariのフォーカス挙動への対応を含み、実機での確認が要る。利用者が1つの段階で、共有の部品にすると、変更のたびに、他の参照側へ影響の確認が要る
- 同じ認証基盤の参照側が、2つ目に現れたら、そのときに汎用化を再検討する。認証の汎用部分は、すでに`shared/lambda`にある（#1378）。画面側の部品を足すのは、その後でよい
