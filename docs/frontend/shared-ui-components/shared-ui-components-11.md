# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（11 / 14）

### `shared/hooks/useLocalStorageState.js`

`localStorage`とReact stateを双方向同期する汎用hook（issue #559）。karuta（`bamiyanapp/karuta`）から切り出したもの。キー名・値の型はすべて呼び出し側から注入され、プロダクト固有のロジックは含まない。`parse`/`format`関数（任意）を渡すと文字列以外の値も扱える。

```jsx
import { useLocalStorageState } from "./hooks/useLocalStorageState.js";

const [volume, setVolume] = useLocalStorageState(
  "myapp-volume",
  1,
  (v) => Number(v),
  (v) => String(v)
);
```

`parse`/`format`を省略すると素の文字列としてそのまま扱う。


### `shared/hooks/useSessionStorageState.js`

`sessionStorage`とReact stateをJSONシリアライズで双方向同期する汎用hook（issue #559）。karutaから切り出したもの。オブジェクト・配列等、JSONで表現できる値をそのまま渡せる。

```jsx
import { useSessionStorageState } from "./hooks/useSessionStorageState.js";

const [answers, setAnswers] = useSessionStorageState("myapp-answers", []);
```

読み書きに失敗した場合（プライベートブラウジング等でのストレージアクセス不可を含む）は`defaultValue`にフォールバックする。
書き込みに失敗した場合（容量超過・循環参照のJSON化失敗等）は、例外を投げない。画面の状態は、メモリ上の値で使い続ける。
警告は、同じkeyで1回だけ`console.warn`に出す（dev-standards#2720）。`useLocalStorageState`も、同じ扱いである。
共有フックは、1ファイルで完結させる。隣のファイルを相対importしない。1ファイルずつsymlinkで取り込む参照側で、lintが失敗するためである（[#2729](https://github.com/bamiyanapp/dev-standards/issues/2729)）。`scripts/shared-hooks-self-contained.test.js`が確かめる。


### `shared/hooks/useValueChange.js`

「前回レンダー時の値と比較し、変わっていれば副作用の無いstate更新を同期的に行う」パターンの共通化hook（issue #560）。karutaから切り出したもの。`useEffect`内での無条件`setState`は`react-hooks/set-state-in-effect`ルールに抵触する。これを避けるため、Reactが推奨する「レンダー中のstate調整」の代替手段にあたる。外部キーの変化・接続状態の監視等、値の変化検知一般に同型で繰り返し現れる。

```jsx
import { useValueChange } from "./hooks/useValueChange.js";

useValueChange(connectionStatus, (current, previous) => {
  setLastStatusChangeAt(Date.now());
});
```

`onChange`は副作用を伴わない同期的なstate更新のみを行うこと（レンダー中に呼ばれるため、fetch等の非同期処理やDOM操作は別途`useEffect`に書く）。`value`自体の導出ロジック（前回値への依存を含む複雑な分岐等）はこのhookの対象外とし、呼び出し側に委ねる。


### `shared/hooks/useAutoRefresh.js`

`useAutoRefresh(callback, { intervalMs })`は、画面の再表示時と、表示中の一定間隔で`callback`を呼ぶ。複数人が同じデータを操作するPWAで、他の人の変更を反映するために使う。

- `visibilitychange`で再表示されたときに、`callback`を呼ぶ。非表示の間は、タイマーを止める
- `intervalMs`を省略すると、再表示時だけ呼ぶ
- アンマウント時に、リスナーとタイマーを解除する。`document.visibilityState`が無い環境でも例外を投げない
- データの取得と反映は呼び出し側に残す。方式の規約は[`frontend-ui-conventions.md`](../frontend-ui-conventions/README.md)の「データ更新方式」を参照する
