# 根本原因の追跡

## 概要

バグはコールスタックの深部に現れることが多い。
例として、誤ったディレクトリでのgit init、誤った場所でのファイル作成、誤ったパスでのデータベース開放がある。
直感ではエラーが現れる場所を直したくなるが、それは症状への対処である。

**中核原則:** 元のきっかけが見つかるまで呼び出し連鎖を逆向きにたどり、出所で直す。

## 使う場面

```dot
digraph when_to_use {
    "スタック深部でバグが現れる" [shape=diamond];
    "逆向きにたどれる" [shape=diamond];
    "症状の地点で直す" [shape=box];
    "元のきっかけまでたどる" [shape=box];
    "より良い方法: 多層防御も追加する" [shape=box];

    "スタック深部でバグが現れる" -> "逆向きにたどれる" [label="はい"];
    "逆向きにたどれる" -> "元のきっかけまでたどる" [label="はい"];
    "逆向きにたどれる" -> "症状の地点で直す" [label="いいえ - 行き止まり"];
    "元のきっかけまでたどる" -> "より良い方法: 多層防御も追加する";
}
```

**次の場合に使う。**
- エラーが実行の深部で起きる（入口ではない）
- スタックトレースに長い呼び出し連鎖が示される
- 不正なデータの出所が不明である
- 問題を引き起こすテストやコードを見つける必要がある

## 追跡の手順

### 1. 症状を観察する
```
エラー: ~/project/packages/core で git init に失敗した
```

### 2. 直接の原因を見つける
**これを直接引き起こすコードを確認する。**
```typescript
await execFileAsync('git', ['init'], { cwd: projectDir });
```

### 3. 呼んだものを問う
```typescript
WorktreeManager.createSessionWorktree(projectDir, sessionId)
  → Session.initializeWorkspace() が呼ぶ
  → Session.create() が呼ぶ
  → Project.create() のテストが呼ぶ
```

### 4. 上向きにたどり続ける
**渡された値を確認する。**
- `projectDir = ''`（空文字列である）
- `cwd` としての空文字列は `process.cwd()` に解決される
- それはソースコードのディレクトリである

### 5. 元のきっかけを見つける
**空文字列の出所を確認する。**
```typescript
const context = setupCoreTest(); // { tempDir: '' } を返す
Project.create('name', context.tempDir); // beforeEach の前にアクセスされた
```

## スタックトレースの追加

手動でたどれなければ、計装を追加する。

```typescript
// 問題のある操作の前
async function gitInit(directory: string) {
  const stack = new Error().stack;
  console.error('DEBUG git init:', {
    directory,
    cwd: process.cwd(),
    nodeEnv: process.env.NODE_ENV,
    stack,
  });

  await execFileAsync('git', ['init'], { cwd: directory });
}
```

**重要:** テストでは `console.error()` を使う（ロガーでは表示されない場合がある）。

**実行して捕捉する。**
```bash
npm test 2>&1 | grep 'DEBUG git init'
```

**スタックトレースを分析する。**
- テストファイル名を探す
- 呼び出しを引き起こす行番号を見つける
- パターンを特定する（同じテストか、同じ引数かを確認する）

## 汚染を引き起こすテストの特定

テスト中に何かが現れるが、どのテストか分からない場合に使う。

このディレクトリの二分探索スクリプト `find-polluter.sh` を使う。

```bash
bash ./find-polluter.sh '.git' 'src/**/*.test.ts'
```

テストを1件ずつ実行し、最初の汚染源で止まる。使い方はスクリプトを参照する。

## 実例: 空のprojectDir

**症状:** `packages/core/`（ソースコード）に `.git` が作成された。

**追跡の連鎖:**
1. 空のcwd引数のため、`git init` が `process.cwd()` で実行される
2. 空のprojectDirでWorktreeManagerが呼ばれる
3. Session.create()が空文字列を渡す
4. テストがbeforeEachの前に `context.tempDir` へアクセスする
5. setupCoreTest()が初期値として `{ tempDir: '' }` を返す

**根本原因:** トップレベルの変数初期化が空の値へアクセスする。

**修正:** beforeEachの前にアクセスされると例外を投げるゲッターにtempDirを変えた。

**多層防御も追加した。**
- 層1: Project.create()がディレクトリを検証する
- 層2: WorkspaceManagerが空でないことを検証する
- 層3: NODE_ENVガードがtmpdir外でのgit initを拒否する
- 層4: git initの前にスタックトレースを記録する

## 中核原則

```dot
digraph principle {
    "直接の原因を見つけた" [shape=ellipse];
    "1段上へたどれる" [shape=diamond];
    "逆向きにたどる" [shape=box];
    "これが出所である" [shape=diamond];
    "出所で直す" [shape=box];
    "各層に検証を追加する" [shape=box];
    "バグが不可能になる" [shape=doublecircle];
    "症状だけを決して直さない" [shape=octagon, style=filled, fillcolor=red, fontcolor=white];

    "直接の原因を見つけた" -> "1段上へたどれる";
    "1段上へたどれる" -> "逆向きにたどる" [label="はい"];
    "1段上へたどれる" -> "症状だけを決して直さない" [label="いいえ"];
    "逆向きにたどる" -> "これが出所である";
    "これが出所である" -> "逆向きにたどる" [label="いいえ - さらに続ける"];
    "これが出所である" -> "出所で直す" [label="はい"];
    "出所で直す" -> "各層に検証を追加する";
    "各層に検証を追加する" -> "バグが不可能になる";
}
```

**エラーが現れる場所だけを決して直さない。** 元のきっかけを見つけるため逆向きにたどる。

## スタックトレースの要点

**テストでは:** ロガーではなく `console.error()` を使う。ロガーは抑制される場合がある。
**操作の前に:** 失敗した後ではなく、危険な操作の前に記録する。
**文脈を含める:** ディレクトリ、cwd、環境変数、タイムスタンプを含める。
**スタックを捕捉する:** `new Error().stack` が完全な呼び出し連鎖を示す。

## 実世界での影響

デバッグ作業（2025-10-03）から得た結果を示す。
- 5段の追跡で根本原因を見つけた
- 出所で直した（ゲッターの検証）
- 4層の防御を追加した
- 1847件のテストが通り、汚染はゼロだった
