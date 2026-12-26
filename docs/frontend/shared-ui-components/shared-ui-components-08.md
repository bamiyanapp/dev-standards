# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（8 / 13）

### `shared/ui/createVersionJsonPlugin.js`

[`frontend-ui-conventions.md`](../frontend-ui-conventions/README.md)「バージョン情報の外部公開（任意、ブルーグリーン運用等向け）」を実装するためのVite複合プラグイン。`getAppVersionDefine.js`と同様、Node.js側（`vite.config.js`）で動く。`__APP_VERSION__`はJSバンドルへ直接埋め込まれるだけで`index.html`には現れない。このため、`curl`のみで外部から取得できる専用の静的ファイル（`dist/version.json`）をビルド後に書き出す。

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
