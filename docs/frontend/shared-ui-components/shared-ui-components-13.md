# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（13 / 13）

### 共有コンポーネントのテスト規約

共有コンポーネントを追加・変更するときは、テストを伴う。

- `shared/ui`・`shared/pwa`のコンポーネントは、同じディレクトリの`*.test.jsx`でテストする
- `*.test.jsx`はVitest（jsdom）が実行する。設定は`vitest.config.mjs`である
- `*.test.js`は従来どおり`node --test`が実行する。拡張子で実行系が分かれる
- どちらも`npm test`で実行され、dev-standardsのCIで検証される
- 参照側は、symlinkで取り込んだ共有コンポーネントのテストを複製しない


### `sync-manifest.local.json`への追加例

```json
{
  "symlinks": [
    { "source": "shared/ui/common-theme.css", "target": "app/top/src/common-theme.css" },
    { "source": "shared/ui/bootstrap-theme.css", "target": "app/top/src/bootstrap-theme.css" },
    { "source": "shared/ui/NavigationOverlay.jsx", "target": "app/top/src/components/NavigationOverlay.jsx" },
    { "source": "shared/ui/BackToTop.jsx", "target": "app/top/src/components/BackToTop.jsx" },
    { "source": "shared/ui/SpeculationRules.jsx", "target": "app/top/src/components/SpeculationRules.jsx" },
    { "source": "shared/pwa/BackendCacheWarmer.jsx", "target": "app/top/src/components/BackendCacheWarmer.jsx" },
    { "source": "shared/ui/ShareButton.jsx", "target": "app/top/src/components/ShareButton.jsx" },
    { "source": "shared/ui/resizeTextareaToFitContent.js", "target": "app/top/src/components/resizeTextareaToFitContent.js" },
    { "source": "shared/ui/getAppVersionDefine.js", "target": "app/top/getAppVersionDefine.js" },
    { "source": "shared/ui/formatBuildTime.js", "target": "app/top/src/components/formatBuildTime.js" },
    { "source": "shared/ui/ErrorBoundary.jsx", "target": "app/top/src/components/ErrorBoundary.jsx" },
    { "source": "shared/hooks/useLocalStorageState.js", "target": "app/top/src/hooks/useLocalStorageState.js" },
    { "source": "shared/hooks/useSessionStorageState.js", "target": "app/top/src/hooks/useSessionStorageState.js" },
    { "source": "shared/hooks/useValueChange.js", "target": "app/top/src/hooks/useValueChange.js" },
    { "source": "shared/hooks/useWakeLock.js", "target": "app/top/src/hooks/useWakeLock.js" },
    { "source": "shared/hooks/useSpeechRecognition.js", "target": "app/top/src/hooks/useSpeechRecognition.js" },
    { "source": "shared/sfx/wadodon.mp3", "target": "app/top/public/wadodon.mp3" },
    { "source": "shared/sfx/click.mp3", "target": "app/top/public/click.mp3" },
    { "source": "shared/sfx/shock.mp3", "target": "app/top/public/shock.mp3" },
    { "source": "shared/sfx/success.mp3", "target": "app/top/src/assets/sounds/success.mp3" },
    { "source": "shared/sfx/failure.mp3", "target": "app/top/src/assets/sounds/failure.mp3" },
    { "source": "shared/sfx/success-2.mp3", "target": "app/top/public/success.mp3" }
  ]
}
```

複数の独立ビルドアプリで同一コンポーネントを使う場合は、アプリの数だけエントリを追加する（`source`は同じでよい）。
