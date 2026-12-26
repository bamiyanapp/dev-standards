# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（4 / 13）

| コンポーネント | 用途 |
|---|---|
| [`useSessionStorageState.js`](shared-ui-components-11.md#sharedhooksusesessionstoragestatejs) | `sessionStorage`とReact stateの双方向同期hook（JSON対応） |
| [`useValueChange.js`](shared-ui-components-11.md#sharedhooksusevaluechangejs) | 前回値との比較による同期的state更新hook |
| [`useAutoRefresh.js`](shared-ui-components-11.md#sharedhooksuseautorefreshjs) | 画面の再表示時・表示中の一定間隔で再取得を促すhook |
| [`useWakeLock.js`](shared-ui-components-12.md#sharedhooksusewakelockjs) | 画面スリープ防止hook（フィーチャー検出付き） |
| [`useSpeechRecognition.js`](shared-ui-components-12.md#sharedhooksusespeechrecognitionjs) | ブラウザ標準音声認識hook（フィーチャー検出付き） |
| [`ConfirmDialog.jsx`](shared-ui-components-12.md#shareduiconfirmdialogjsx) | 元に戻せない操作の前に挟む確認ダイアログ |
| [`NotificationProvider.jsx`](shared-ui-components-12.md#shareduinotificationproviderjsx) | `alert()`の代わりに使うトースト通知 |
