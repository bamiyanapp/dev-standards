# propをstateへ同期せず、上書きだけを持つ導出値のパターン

propで渡された選択値を、effectでstateへ同期すると、描画のずれと取得漏れが起きる。
利用者の上書きだけをstateに持ち、表示値は導出する形に揃える。
uchi-stock #719 の不具合が出どころである。

## 問題: effectでの同期が、取得条件と重なる

```jsx
// 悪い例: propをstateへ同期している
const [selected, setSelected] = useState("");
useEffect(() => {
  setSelected(propValue);
}, [propValue]);
```

- 最初の描画では、stateが古い値（空）のままで、1回描画がずれる
- 取得のeffectの条件が、この`selected`に依存していると、同期の前後で条件が分かれる。取得が一度も走らないことがある
- `react-hooks/set-state-in-effect`の警告が出る。`eslint-disable`で黙らせたまま、残りやすい

uchi-stock #719 では、家族の一覧が一度も取得されず、切り替えの表示が常に隠れていた。

## 解決: 上書きだけをstateに持ち、表示値は導出する

```jsx
// 良い例: 利用者の上書きだけをstateに持つ
const [selectedOverride, setSelectedOverride] = useState(undefined);
const selected = selectedOverride ?? propValue ?? fallback;

const reset = () => setSelectedOverride(undefined); // 元の値へ戻す
```

- 表示値`selected`は、毎回の描画で計算する。effectで同期しない
- 利用者が選ぶと、`selectedOverride`に入る。propが後から変わっても、上書きが無ければ追従する
- `undefined`（または`null`）に戻すと、元のpropの値へ戻る。`0`や空文字は、有効な値として扱われる

### 取得のeffectの条件

データ取得のeffectは、**表示用のpropの有無ではなく**、認証・デモ・ゲスト等の、本来の条件で決める。

```jsx
useEffect(() => {
  if (!isLoggedIn || isDemo) return; // 本来の条件
  fetchFamilies();
}, [isLoggedIn, isDemo]);
```

表示値に依存させると、取得するかどうかが、表示の状態で変わってしまう。

## 既存コードの見直し

`set-state-in-effect`の無効化コメントが残る箇所を探し、この形へ寄せられるか確かめる。

```sh
grep -rn "set-state-in-effect" src
```

- propやstateから、計算で求まる値のときは、導出値に直す
- 前回の値との比較が要るときは、[`useValueChange`](shared-ui-components/shared-ui-components-11.md)を使う
- 外部の仕組み（ブラウザのAPI・購読）との同期のためで、直せないときは、理由をコメントに残す

## テストの観点

- 初期表示で、propの値が出る
- 利用者が切り替えると、上書きの値が出る
- 元の値へ戻す操作で、propの値に戻る
- 上書きが無いとき、propが後から変わると、表示が追従する
- 取得は、認証・デモ・ゲストの条件だけで決まり、表示値の有無に左右されない
