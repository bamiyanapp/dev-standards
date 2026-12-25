# 条件ベースの待機

## 概要

不安定なテストは、任意の遅延でタイミングを推測することが多い。これにより競合状態が生じる。高速なマシンでは合格しても、負荷時や CI では失敗する。

**中心原則:** 所要時間の推測ではなく、実際に気にする条件を待つ。

## 使う場面

```dot
digraph when_to_use {
    "テストで setTimeout/sleep を使うか" [shape=diamond];
    "タイミングの挙動をテストするか" [shape=diamond];
    "タイムアウトが必要な理由を記録する" [shape=box];
    "条件ベースの待機を使う" [shape=box];

    "テストで setTimeout/sleep を使うか" -> "タイミングの挙動をテストするか" [label="はい"];
    "タイミングの挙動をテストするか" -> "タイムアウトが必要な理由を記録する" [label="はい"];
    "タイミングの挙動をテストするか" -> "条件ベースの待機を使う" [label="いいえ"];
}
```

**使う場合:**
- テストに任意の遅延がある（`setTimeout`、`sleep`、`time.sleep()`）
- テストが不安定である（ときどき合格し、負荷時に失敗する）
- 並列実行時にテストがタイムアウトする
- 非同期処理の完了を待つ

**使わない場合:**
- 実際のタイミングの挙動をテストする（デバウンス、スロットル間隔）
- 任意のタイムアウトを使う場合は、常に理由を記録する

## 基本パターン

```typescript
// ❌ 変更前: タイミングを推測する
await new Promise(r => setTimeout(r, 50));
const result = getResult();
expect(result).toBeDefined();

// ✅ 変更後: 条件を待つ
await waitFor(() => getResult() !== undefined);
const result = getResult();
expect(result).toBeDefined();
```

## 簡易パターン

| 状況 | パターン |
|----------|---------|
| イベントを待つ | `waitFor(() => events.find(e => e.type === 'DONE'))` |
| 状態を待つ | `waitFor(() => machine.state === 'ready')` |
| 件数を待つ | `waitFor(() => items.length >= 5)` |
| ファイルを待つ | `waitFor(() => fs.existsSync(path))` |
| 複雑な条件 | `waitFor(() => obj.ready && obj.value > 10)` |

## 実装

汎用的なポーリング関数は、次のとおりである。
```typescript
async function waitFor<T>(
  condition: () => T | undefined | null | false,
  description: string,
  timeoutMs = 5000
): Promise<T> {
  const startTime = Date.now();

  while (true) {
    const result = condition();
    if (result) return result;

    if (Date.now() - startTime > timeoutMs) {
      throw new Error(`${description} の待機が ${timeoutMs}ms でタイムアウトした`);
    }

    await new Promise(r => setTimeout(r, 10)); // 10ms ごとにポーリングする。
  }
}
```

完全な実装は、このディレクトリの `condition-based-waiting-example.ts` を参照する。実際のデバッグセッションから得た、ドメイン固有のヘルパーを含む。ヘルパーは `waitForEvent`、`waitForEventCount`、`waitForEventMatch` である。

## よくある誤り

**❌ ポーリングが速すぎる:** `setTimeout(check, 1)` は CPU を浪費する。
**✅ 修正:** 10ms ごとにポーリングする。

**❌ タイムアウトがない:** 条件が満たされなければ永久にループする。
**✅ 修正:** 明確なエラー付きのタイムアウトを常に含める。

**❌ 古いデータ:** ループ前に状態をキャッシュする。
**✅ 修正:** 新しいデータを得るため、ループ内でゲッターを呼ぶ。

## 任意のタイムアウトが正しい場合

```typescript
// ツールは 100ms ごとに刻む。部分出力を確認するには 2 回の刻みが必要である
await waitForEvent(manager, 'TOOL_STARTED'); // まず条件を待つ
await new Promise(r => setTimeout(r, 200));   // 次に時間依存の挙動を待つ
// 200ms は 100ms 間隔で 2 回の刻みに等しい。記録し、正当化されている
```

**要件:**
1. まずトリガー条件を待つ
2. 既知のタイミングに基づく（推測しない）
3. 理由を説明するコメントを書く

## 実世界での効果

デバッグセッション（2025-10-03）からの実例である。
- 3 ファイルにわたる不安定なテスト 15 件を修正した
- 合格率: 60% → 100%
- 実行時間: 40% 高速化した
- 競合状態がなくなった
