# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（7 / 13）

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
[`consumer-repositories.md`](../../ci-cd/test-quality/consumer-repositories/README.md)で全消費側の構成を確認すること。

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

[`frontend-ui-conventions.md`](../frontend-ui-conventions/README.md)「トップページの必須構成」（バージョン・更新日時の表示）を実装するための2つの関数。`getAppVersionDefine.js`はNode.js側（`vite.config.js`）で動く点が他の`shared/ui/`コンポーネントと異なる。ブラウザで動くReactコンポーネントではない。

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
