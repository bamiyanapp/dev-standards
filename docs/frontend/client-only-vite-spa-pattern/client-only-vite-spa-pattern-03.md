# 単一パッケージReactアプリ構成（Vite + TypeScript + Bootstrap、client-only-vite-spa-pattern）（3 / 5）

### カバレッジ閾値運用

`coverage_threshold`（`reusable-ci.yml`の`packages`要素）を有効にする場合を考える。`package.json`の`test`スクリプト自体がjson-summaryレポートを出力する必要がある。`packages`構成のCIは`npm test --if-present`をそのまま実行するのみで、`--coverage`オプションを付与しない。

```json
{
  "scripts": {
    "test": "vitest run --coverage --coverage.reporter=text --coverage.reporter=json-summary"
  }
}
```

閾値は実測値（`npm test`実行時の各指標）のうち最も低いものに、多少の余裕を持たせた値から始める。

Vitestの既定では、**テストから読み込まれたファイルだけ**が集計対象になる。テストの無いファイルは0%としても数えられず、レポートの一覧からも消える。その結果、閾値を満たしているように見えても、中核のコードが計測外のままになる。実例は、約330行のコンポーネントが計測外のまま、Statements 92%と表示されたことである（shock-lab#450）。

`vite.config.ts`の`test`へ`coverage.include`を指定して、`src`配下の全ファイルを対象にする。

```ts
test: {
  coverage: {
    include: ['src/**/*.{ts,tsx,jsx,js}'],
    exclude: ['src/**/*.test.*', 'src/setupTests.ts', 'src/vite-env.d.ts', 'src/main.tsx'],
  },
},
```

`check-coverage-threshold`は、サマリーに現れない`src`配下のソースファイルを検知する。`reusable-ci.yml`の`coverage_unmeasured_mode`で、動作を選べる。

- `warn`（既定）: 警告注釈とJob Summaryの一覧を出す。
- `fail`: 失敗にする。
- `off`: 検知しない。

E2Eカバレッジ（monocart-reporter）には適用しない。実行されたコードだけが集計されるためである。


### `userEvent`のClipboardスタブに関する落とし穴

クリップボードコピー機能をテストする際、`navigator.clipboard`を`Object.defineProperty`で手動モックしても効果が無いことがある。`@testing-library/user-event`の`userEvent.setup()`が独自のClipboard実装（EventTargetベースの疑似実装）を後から設定する。そのため、手動モックが上書きされて呼ばれない。

```ts
// ✗ 動かない: userEvent.setup()が後からnavigator.clipboardを上書きする
Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn() } });
const user = userEvent.setup();

// ✓ userEvent自身が提供する擬似Clipboardをそのまま使い、実際に書き込まれた内容を読み戻して検証する
const user = userEvent.setup();
await user.click(copyButton);
const copiedText = await navigator.clipboard.readText();
expect(copiedText).toBe(expectedUrl);
```


### Node.js 22+の`localStorage`グローバルがjsdomの実装を覆ってしまう落とし穴

Node.js 22以降はフラグなしで`localStorage`グローバルを提供する。しかし`--localstorage-file`（ファイルへの永続化先）を指定しない場合を考える。この組み込み`localStorage`は`getItem`/`setItem`が機能しない状態のままである。それがjsdomが提供する動作するはずの`localStorage`実装を上書きしてしまう。`localStorage`を使うコンポーネント・hookのテストが、値の永続化を検証する箇所で原因不明に失敗する場合はこれを疑う。

`setupTests.js`（vitestの`setupFiles`）で、`setItem`が関数でない場合にのみメモリ実装を補完する。

```js
// Node 22+ がフラグなしの `localStorage` グローバルを提供するが、
// `--localstorage-file` 未指定だと getItem/setItem が機能せず jsdom の実装を覆ってしまう。
// テスト用にメモリ上で動作する localStorage を明示的に補完する。
if (typeof globalThis.localStorage?.setItem !== 'function') {
  class MemoryStorage {
    constructor() {
      this.store = new Map();
    }
    getItem(key) {
      return this.store.has(key) ? this.store.get(key) : null;
    }
    setItem(key, value) {
      this.store.set(key, String(value));
    }
    removeItem(key) {
      this.store.delete(key);
    }
    clear() {
      this.store.clear();
    }
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: new MemoryStorage(),
    configurable: true,
  });
}
```

jsdom v30とNode 20の非互換（前述の`node_version`節参照）とは別種だが、同じ「Node.jsバージョンとjsdomの相互作用」に起因する既知の落とし穴がある。CIで`localStorage`関連のテストのみ不可解に失敗する場合は、まずNode.jsのバージョン・この補完コードの有無を確認する。

なお、CI実行はローカルより遅くなることがあり、`waitFor`系のデフォルトタイムアウト（1000ms）では音声再生・アニメーション待ちを伴うテストがまれにタイムアウトすることがある。同じ`setupTests.js`で`@testing-library/react`の`configure({ asyncUtilTimeout: 3000 })`により底上げしておくと安定する。
