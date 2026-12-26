# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（3 / 13）

| コンポーネント | 用途 |
|---|---|
| [`common-theme.css`](shared-ui-components-05.md#shareduicommon-themecss) | フレームワーク非依存の共通テーマ（フォント・フェードイン/アウト等） |
| [`bootstrap-theme.css`](shared-ui-components-05.md#shareduibootstrap-themecss) | Bootstrap 5.3向けダークモード対応テーマ |
| [`theme-init.js`](shared-ui-components-05.md#shareduitheme-initjs) | 描画前にテーマを`<html>`へ反映する初期化スクリプト |
| [`NavigationOverlay.jsx`](shared-ui-components-05.md#shareduinavigationoverlayjsx) | 全ページ遷移時の読み込み中オーバーレイ |
| [`BackToTop.jsx`](shared-ui-components-06.md#shareduibacktotopjsx) | 他ページへ戻るリンク |
| [`OtherApps.jsx`](shared-ui-components-06.md#shareduiotherappsjsx) | 「他のアプリもどうぞ」の共通表示・ハブページへのリンク |
| [`SpeculationRules.jsx`](shared-ui-components-06.md#shareduispeculationrulesjsx) | Speculation Rules APIによる他ページのprefetch |
| [`BackendCacheWarmer.jsx`](shared-ui-components-06.md#sharedpwabackendcachewarmerjsx) | 初回訪問時のバックエンドAPIキャッシュ温め |
| [`resizeTextareaToFitContent.js`](shared-ui-components-06.md#shareduiresizetextareatofitcontentjs) | textareaを入力内容に応じて高さ可変にする |
| [`ShareButton.jsx`](shared-ui-components-07.md#shareduisharebuttonjsx) | QRコード表示・URLコピーの共有ボタン＋モーダル |
| [`getAppVersionDefine.js`・`formatBuildTime.js`](shared-ui-components-07.md#shareduigetappversiondefinejsshareduiformatbuildtimejs) | トップページのバージョン・更新日時表示 |
| [`createVersionJsonPlugin.js`](shared-ui-components-08.md#shareduicreateversionjsonpluginjs) | `dist/version.json`書き出しVite複合プラグイン |
| [`wadodon.mp3`](shared-ui-components-08.md#sharedsfxwadodonmp3) | 太鼓のイントロ音（出題の合図等） |
| [`click.mp3`・`shock.mp3`](shared-ui-components-08.md#sharedsfxclickmp3sharedsfxshockmp3) | 決定/クリック音、不正解・警告のブザー音 |
| [`success.mp3`・`failure.mp3`](shared-ui-components-08.md#sharedsfxsuccessmp3--sharedsfxfailuremp3) | 操作の成功・失敗を通知する汎用効果音 |
| [`success-2.mp3`](shared-ui-components-08.md#sharedsfxsuccess-2mp3) | `success.mp3`の別バリエーション |
| [`ErrorBoundary.jsx`](shared-ui-components-10.md#shareduierrorboundaryjsx) | 未捕捉例外時のError Boundary・クライアントエラー報告 |
| [`renderApp.jsx`](shared-ui-components-09.md#shareduirenderappjsx) | StrictModeとErrorBoundaryで包んでアプリを描画する |
| [`AppShell.jsx`](shared-ui-components-09.md#shareduiappshelljsx) | 起動時の定型の部品を、決まった順序で組み立てる |
| [手動切り替えリンクパターン](shared-ui-components-10.md#手動切り替えリンクパターンブルーグリーンカナリアデプロイ) | ブルーグリーン/カナリアでのstable切り替え導線（パターンのみ、コンポーネント非提供） |
| [`useLocalStorageState.js`](shared-ui-components-11.md#sharedhooksuselocalstoragestatejs) | `localStorage`とReact stateの双方向同期hook |
