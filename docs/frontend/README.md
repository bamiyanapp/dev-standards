# フロントエンド

フロントエンドのドキュメントを置く。

## 構成とUI部品

- [`client-only-vite-spa-pattern/`](client-only-vite-spa-pattern/README.md): 単一パッケージReactアプリ（Vite + TypeScript + Bootstrap）構成
- [`vite-spa-shared-presets.md`](vite-spa-shared-presets.md): Vite + Reactアプリの共有プリセット（tsconfig・`createViteConfig`・oxlint）。不安定なテストのリトライ標準（pytestを含む）
- [`shared-ui-components/`](shared-ui-components/README.md): 横断的UIコンポーネントのsymlink共有（`shared/ui/`・`shared/pwa/`・`shared/sfx/`）
- [`frontend-ui-conventions/`](frontend-ui-conventions/README.md): 共通フォント・トップページの必須の表示項目等のUI規約
- [`self-hosted-font-pattern.md`](self-hosted-font-pattern.md): 共通フォントを`@fontsource`で同梱する手順と、CDN読み込みの検査の有効化
- [`derived-state-pattern.md`](derived-state-pattern.md): propをstateへ同期せず、利用者の上書きだけを持つ導出値のパターン（取得条件・見直し・テストの観点）
- [`api-error-display-pattern.md`](api-error-display-pattern.md): API失敗の表示（文言の選び方・一覧と詳細の見せ分け・補助データの失敗）
- [`pwa-initial-loading-indicator.md`](pwa-initial-loading-indicator.md): PWA起動時の白画面対策
- [`pwa-icon-generation-pattern.md`](pwa-icon-generation-pattern.md): PWAホーム画面アイコンの生成手順・manifest.json構成。SVGを正本に一式を再生成する方法も含む

## 端末・配信・監視

- [`device-capability-matrix-pattern.md`](device-capability-matrix-pattern.md): 端末・ブラウザ能力差を表で棚卸しし、非対応時の代替と実機確認を手順化する型
- [`service-worker-update-pattern.md`](service-worker-update-pattern.md): Service Workerのキャッシュ更新・反映パターン
- [`large-list-performance-pattern.md`](large-list-performance-pattern.md): 大量一覧の性能計測と描画上限。大量データを作るテスト用の入口、スマホ設定での測り方と記録例、ページ分けを設計判断へ戻す条件
- [`ios-simulator-verification-pattern.md`](ios-simulator-verification-pattern.md): iOSシミュレーター検証の標準パターン（週次・手動の実行、対象OSは2環境、結果はJob Summaryの画像）
- [`ios-safari-audio-unlock-pattern.md`](ios-safari-audio-unlock-pattern.md): iOS Safari自動再生ポリシー対策（音声要素シングルトン解錠パターン）
- [`render-blocking-resources-pattern.md`](render-blocking-resources-pattern.md): 外部CDNの重要レンダリングパスCSS/フォントを避けるパターンである。npmバンドル化でLighthouse Performanceスコアを改善する
- [`client-error-reporting-pattern.md`](client-error-reporting-pattern.md): レンダリング中の未捕捉例外でReactがツリー全体をアンマウントし、画面が真っ白なまま操作不能になる事象への対策（karuta issue #1106由来）。アプリ全体をError Boundaryで包み、例外発生時にリロードで復帰できるフォールバック画面を出す。加えて、開発環境の制約（スマホオンリー等）でブラウザのコンソール出力を事後に確認できない場合に備える。捕捉した例外をバックエンドAPI経由でサーバーサイドのログ（CloudWatch Logs等）にも残せるようにする（issue #1110由来）。
- [`server-time-timer-pattern.md`](server-time-timer-pattern.md): API応答の`serverNow`を基準に残り時間を出し、端末時計のずれに影響されないタイマー表示の型。端末時計をずらしたテストの書き方を含む
- [`hub-page-url-contract.md`](hub-page-url-contract.md): ハブページの絞り込みURLとアプリ一覧JSONの公開の約束
- [`ogp-sharing-pattern.md`](ogp-sharing-pattern.md): URLをFacebook・Xに貼ったときの共有用の情報（OGP）と画像（1200×630）の書き方。コピーして使えるタグの一式と、画像の作り方・テスト・確認手順
