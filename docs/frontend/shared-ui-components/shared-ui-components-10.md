# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（10 / 13）

### `shared/ui/ErrorBoundary.jsx`

レンダリング中の未捕捉例外で画面が真っ白なまま操作不能になる事象への対策となるReact Error Boundary。`reportUrl`（任意）propを渡すと、捕捉した例外情報をサーバーサイドのログへ残すエンドポイントへfire-and-forgetで送信する。対になる`shared/lambda/clientErrorReporting.js`と合わせ、詳細は[`client-error-reporting-pattern.md`](../client-error-reporting-pattern.md)を参照。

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
