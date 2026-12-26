# 単一パッケージReactアプリ構成（Vite + TypeScript + Bootstrap、client-only-vite-spa-pattern）（2 / 5）

## 状態管理パターン（Zustand）

バックエンドAPIを持たない場合、外部データフェッチが無いためReduxやサーバーステート管理ライブラリ（TanStack Query等）は過剰でZustandのみで十分なことが多い。バックエンドAPIを持つ場合、API呼び出し結果のキャッシュ・再検証が必要ならTanStack Query等の導入を検討する。UIローカルな状態（フォーム入力・モーダル開閉等）はZustandで管理する、という役割分担が目安になる。

```ts
interface AppState {
  config: Config;
  setConfig: (config: Partial<Config>) => void;
  reset: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  config: DEFAULT_CONFIG,
  setConfig: (config) =>
    set((state) => ({ config: { ...state.config, ...config } })), // ネストしたオブジェクトはセクションごとにマージする
  reset: () => set({ config: DEFAULT_CONFIG }),
}));
```

- `set()`のアクションは全てstore内に閉じ、コンポーネント側は`useAppStore((state) => state.xxx)`のセレクタ経由でのみ状態を読む
- 「値を更新すると副作用として重い処理（Canvas上のシミュレーション世界の再構築等）を再実行したい」場合を考える。対象オブジェクトの参照を毎回作り直す（上記の`config`のように新しいオブジェクトを返す）。これにより、`useEffect`の依存配列にそのオブジェクトを含めるだけで自然に再実行させられる
- 「同じ値でも強制的に再実行したい」（例: 一時停止中の状態を初期位置へ戻して再開する）場合を考える。単調増加するトークン値（例: `runToken: number`）をstateに持たせる。インクリメントすることを専用アクションにする。`useEffect`の依存配列へこのトークンを含めれば、値そのものは使わずとも「変化したら再構築する」トリガーとして機能する


## テスト戦略


### PlaywrightでのBootstrap CDN読み込み実画面検証（Claude Codeサンドボックス環境）

Claude Codeのサンドボックス実行環境では、outbound HTTPSがポリシー適用のegressプロキシを経由する構成になっている。組織ポリシーにより`cdn.jsdelivr.net`等の一部CDNホストへの接続が拒否される（`CONNECT`が403で拒否される）ことがある。この状態でPlaywright等により`index.html`のBootstrap CDN `<link>`を含むページを実際にブラウザで開いても問題が見えにくい。CDNリクエストが失敗するだけでコンソールエラー以外の分かりやすい兆候が出ない。そのため「Bootstrapが読み込まれず素のHTML要素が描画されているだけ」の状態を「Bootstrapスタイルが適用された状態」と誤認しやすい。実際にこの誤認がexamination#309（family-create）で発生し、CDNが到達不能なままの状態を「スクリーンショットで見た目を確認済み」と誤って報告してしまった。

同じポリシーでも`registry.npmjs.org`は多くの場合noProxy（直接到達可能）対象に含まれる。視覚検証だけが目的であれば、検証対象と同じバージョンのBootstrapを`npm install bootstrap@<version>`で取得する。Playwrightの`page.route()`でCDNのURLパターンをインターセプトする。ローカルの`dist/css/bootstrap.min.css`の内容を返すことで、実際のBootstrap CSSを使った検証ができる。ただし本番のCDN到達性そのものはこの方法では検証できない点に注意する（CDN到達性は既存プロダクト（`bamiyanapp/kingyo`等）での実績を根拠とする）。

```js
const bootstrapCss = fs.readFileSync("node_modules/bootstrap/dist/css/bootstrap.min.css", "utf-8");
await page.route("**/bootstrap@5.3.8/dist/css/bootstrap.min.css", (route) =>
  route.fulfill({ status: 200, contentType: "text/css", body: bootstrapCss })
);
```

見た目の確認をPlaywrightで行う際は、必ずスクリーンショット取得前に対象CSSリクエストの成否を確認する。実際に200で成功しているか（`page.on("response", ...)`等で）確認してから「確認済み」と報告する。


### Canvas・物理演算等、jsdomで再現できない描画のモック

jsdomはCanvasの2Dコンテキストを提供しない。Matter.js等の物理演算エンジンやCanvas描画を伴うコンポーネントは、上位のレイアウトテストではモックに差し替え、UI要素の存在・操作のみを検証する。

```tsx
vi.mock("./components/PhysicsCanvas", () => ({
  PhysicsCanvas: () => <div data-testid="physics-canvas-stub" />,
}));
```

Canvas内部のロジック自体（物理演算の計算式、座標変換等）は、Canvas/DOMに依存しない純粋関数へ切り出す。その関数を単体テストする（Reactコンポーネント側は「純粋関数の戻り値をCanvasへ描画するだけ」の薄い層に保つ）。
