# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（12 / 13）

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

（mermaid記法のソースは畳み込んで維持する。理由・運用は[文書形式の規約](../../intro/documentation-format-conventions.md)の該当節を参照）

</details>
<!-- jscpd:ignore-end -->

![useWakeLockの状態遷移 (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/shared-ui-components-12.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)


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
- `ApiError`の種別から固定の文言を選ぶ`messageForApiError`は、[`shared-api-client.md`](../../backend/api-data/shared-api-client.md)にある
