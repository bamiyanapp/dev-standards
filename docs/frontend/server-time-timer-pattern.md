# サーバー時刻を基準にしたタイマー表示（端末時計のずれ対策）

締め切りまでの残り時間を`deadlineAt - Date.now()`で出すと、端末時計がずれた分だけ表示が誤る。
APIの応答にサーバーの現在時刻`serverNow`を含め、画面は`serverNow`を基準に残り時間を出す。
由来は、opinion-mapのissue #216の決定である。

## 応答に含める値

| 項目 | 内容 |
|---|---|
| `deadlineAt` | 締め切りの時刻（UNIX時間、ミリ秒） |
| `serverNow` | 応答を作った時点のサーバーの現在時刻（UNIX時間、ミリ秒） |

- `deadlineAt`を返すAPIは、すべて`serverNow`も返す。
- `serverNow`を含む応答は、キャッシュさせない。古い`serverNow`が再利用されると、残り時間が実際より長くなる。
- Service Workerでも、この応答はキャッシュしない。

```js
const response = jsonResponse(allowedOrigin, 200, {
  deadlineAt: theme.deadlineAt,
  serverNow: Date.now(), // 応答を作る直前に取る
});
response.headers["Cache-Control"] = "no-store";
return response;
```

## 画面側の持ち方

応答を受け取ったときに、`serverNow`と受信時点の`performance.now()`を組にして保持する。
現在のサーバー時刻は、`serverNow`に受信からの経過時間を足して求める。
`performance.now()`は、端末時計を変更しても影響を受けない。

次の形は使わない。

```js
// 誤り: 再描画のたびに差を作り直すため、経過が打ち消されて残り時間が減らない
const offset = serverNow - Date.now();
const remaining = deadlineAt - (Date.now() + offset);
```

差を1回だけ作って保持しても、`Date.now()`を使うと、表示中の時計の修正で残り時間が飛ぶ。

```js
// serverTimer.js
import { useCallback, useEffect, useState } from "react";

// serverNowが無い応答では、前の基準を引き継ぐ。端末時計（Date.now()）は使わない
export const mergeTimer = (previous, { deadlineAt, serverNow }, receivedAt) => {
  const clock = Number.isFinite(serverNow) ? { serverNow, receivedAt } : previous?.clock;
  const nextDeadlineAt = deadlineAt ?? previous?.deadlineAt;
  if (!clock || !Number.isFinite(nextDeadlineAt)) return null;
  return { deadlineAt: nextDeadlineAt, clock };
};

const remainingOf = ({ deadlineAt, clock }, now) =>
  Math.max(0, deadlineAt - (clock.serverNow + (now - clock.receivedAt)));

export function useServerTimer() {
  const [timer, setTimer] = useState(null);
  const [now, setNow] = useState(0);

  // 取得に成功したときだけ呼ぶ
  const applyResponse = useCallback((body) => {
    const receivedAt = performance.now();
    setNow(receivedAt);
    setTimer((previous) => mergeTimer(previous, body, receivedAt));
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(performance.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // nullは「基準が無く、残り時間を出せない」を表す
  return { remainingMs: timer ? remainingOf(timer, now) : null, applyResponse };
}
```

`remainingMs`が`null`の間は、残り時間を出さず、読み込み中の表示などにする。

## 取得先APIが変わるとき

最初の取得とは別のAPI（ポーリング用、投稿の応答など）で締め切りを更新することがある。

- どのAPIの応答も、同じ`applyResponse`へ渡す。画面ごとに別の基準を作らない。
- 新しい応答に`serverNow`があれば、基準を置き換える。
- `serverNow`が無ければ、前の基準を引き継ぐ。`serverNow ?? Date.now()`のような代替は書かない。
- APIを差し替えるときは、差し替え先が`serverNow`を返すことを確かめる。

## 画面に戻ったときの取り直し

端末のスリープ中に、`performance.now()`が進まないブラウザがある。
その場合、復帰後の残り時間は実際より長く出る。
画面が表示に戻ったら、応答を取り直して`applyResponse`へ渡す。

```js
useEffect(() => {
  const onVisible = () => {
    if (document.visibilityState === "visible") reload(); // 取得してapplyResponseを呼ぶ関数
  };
  document.addEventListener("visibilitychange", onVisible);
  return () => document.removeEventListener("visibilitychange", onVisible);
}, [reload]);
```

## 表示の誤差と締め切りの判定

`serverNow`は、応答が端末に届くまでの時間だけ古い。
このため、残り時間はその分だけ長く出る。
画面のタイマーは表示用とし、締め切り後の投稿を受け付けるかは、サーバーの時刻で判定する。

## 端末時計をずらしたテスト

Vitestの偽タイマーで、端末時計（`Date`）をサーバー時刻からずらす。
`toFake`に`performance`を含め、経過時間もテストから進める。
`vi.setSystemTime`は端末時計だけを変え、`performance.now()`は変えない。

```js
// serverTimer.test.js
// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useServerTimer } from "./serverTimer.js";

const SERVER_NOW = Date.parse("2027-01-01T12:00:00Z");
const DEADLINE_AT = SERVER_NOW + 60_000;
const ONE_DAY = 24 * 60 * 60 * 1000;

describe.each([
  ["1日進んでいる", ONE_DAY],
  ["1日遅れている", -ONE_DAY],
])("端末時計が%s", (_label, skew) => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "performance", "setInterval", "clearInterval"] });
    vi.setSystemTime(SERVER_NOW + skew);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const renderTimer = (body) => {
    const view = renderHook(() => useServerTimer());
    act(() => view.result.current.applyResponse(body));
    return view;
  };
  const advance = (ms) => act(() => vi.advanceTimersByTime(ms));

  it("サーバー時刻を基準にした残り時間を出し、再描画しても作り直さない", () => {
    const { result, rerender } = renderTimer({ deadlineAt: DEADLINE_AT, serverNow: SERVER_NOW });
    expect(result.current.remainingMs).toBe(60_000);

    advance(10_000);
    rerender();
    expect(result.current.remainingMs).toBe(50_000);
  });

  it("表示中に端末時計が直っても、残り時間は飛ばない", () => {
    const { result } = renderTimer({ deadlineAt: DEADLINE_AT, serverNow: SERVER_NOW });

    vi.setSystemTime(SERVER_NOW);
    advance(1_000);
    expect(result.current.remainingMs).toBe(59_000);
  });

  it("後の応答にserverNowが無くても、端末時計へ戻さない", () => {
    const { result } = renderTimer({ deadlineAt: DEADLINE_AT, serverNow: SERVER_NOW });

    advance(10_000);
    act(() => result.current.applyResponse({ deadlineAt: DEADLINE_AT + 30_000 }));
    expect(result.current.remainingMs).toBe(80_000);
  });

  it("最初の応答にserverNowが無ければ、残り時間を出さない", () => {
    const { result } = renderTimer({ deadlineAt: DEADLINE_AT });
    expect(result.current.remainingMs).toBeNull();
  });
});
```
