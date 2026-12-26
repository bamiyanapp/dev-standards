# 共有UIコンポーネント（shared/ui/, shared/pwa/, shared/sfx/, shared/hooks/）（14 / 14）

### `shared/ui/formatDateTime.js`

日時表示の共通関数である。
入力は`Date`・数値（ミリ秒）・ISO文字列のどれかで、タイムゾーンの既定は`Asia/Tokyo`である。
読めない入力は、空文字列を返す。

```js
import { formatDate, formatDateTime, formatRelativeTime } from "./formatDateTime.js"; // symlink
formatDate(value); // "2026/08/29"
formatDateTime(value); // "2026/08/29 19:15"
formatRelativeTime(value); // "5分前"
```

参照側で使われていた書式は、次の関数で表せる。

| 書式 | 共通関数 |
|---|---|
| 日付のみ | `formatDate` |
| 日時（分まで） | `formatDateTime` |
| 日時（秒まで） | `formatDateTime(value, { seconds: true })` |
| 時刻のみ | `formatTime` |
| 相対時刻 | `formatRelativeTime` |
| タイムゾーン指定 | 各関数の`timeZone` |

## QRカードとコピー

`QrCard`は、QRコードとURLとコピーのボタンを、1枚のカードにまとめる。
`useCopyToClipboard`は、コピーのフックである。
クリップボードが使えない環境でも、例外にしない。
その場合は、「長押しでコピーしてください」と案内する。

```jsx
import QrCard from "dev-standards/shared/ui/QrCard.jsx";

<QrCard url="https://example.com/" title="このページのQRコード" />
```

## 音声のフック

音声認識は`useSpeechRecognition`、読み上げは`useSpeechSynthesis`、音声ファイルの再生は`useAudioPlayback`を使う。
未対応環境では、`isSupported`が`false`になり、呼んでも何もしない。
再生の失敗でも、例外にしない。
iPhoneでは、利用者の操作の直後に呼ぶ必要がある。
実機での確認が、別途要る。

## 保存の版の移行

`useLocalStorageState`に`version`と`migrate`を渡すと、保存の形を変えられる。
保存済みの版が古い場合は、`migrate(value, fromVersion)`で移行する。
版が無い旧形式は、`fromVersion`が0になる。
保存の失敗や、壊れた保存値でも、例外にしない。
既定値で、画面は動き続ける。

## 確認と通知への置き換え

`window.confirm`と`window.alert`は、使わない。
確認は`ConfirmDialog`、知らせは`NotificationProvider`を使う。
置き換えの手順は、次のとおりである。

1. `confirm(`と`alert(`の使用箇所を洗い出す。
2. 元に戻せない操作の確認は、`ConfirmDialog`に置き換える。
3. 結果の知らせは、通知に置き換える。
4. 実行ボタンの文言は、「OK」ではなく動詞にする。

確認ダイアログは、見出しと説明を`aria-labelledby`と`aria-describedby`で関連付ける。
初期フォーカスは、キャンセル側に置く。
Escキーと背景のクリックでも、キャンセルできる。
