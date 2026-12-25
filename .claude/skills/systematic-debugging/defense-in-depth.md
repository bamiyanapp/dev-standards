# 多層防御による検証

## 概要

無効なデータが原因のバグを修正するとき、1 か所に検証を追加すれば十分に感じる。しかし、その単一のチェックは回避され得る。異なるコード経路、リファクタリング、モックが原因となる。

**中心原則:** データが通るすべての層で検証する。バグを構造的に不可能にする。

## 複数の層が必要な理由

単一の検証:「バグを修正した」
複数の層:「バグを不可能にした」

異なる層は異なるケースを捉える。
- 入口の検証は、ほとんどのバグを捉える
- ビジネスロジックは、エッジケースを捉える
- 環境ガードは、文脈固有の危険を防ぐ
- デバッグログは、他の層が失敗したときに役立つ

## 4 つの層

### 層 1: 入口での検証
**目的:** API 境界で明らかに無効な入力を拒否する。

```typescript
function createProject(name: string, workingDirectory: string) {
  if (!workingDirectory || workingDirectory.trim() === '') {
    throw new Error('workingDirectory は空にできない');
  }
  if (!existsSync(workingDirectory)) {
    throw new Error(`workingDirectory が存在しない: ${workingDirectory}`);
  }
  if (!statSync(workingDirectory).isDirectory()) {
    throw new Error(`workingDirectory はディレクトリではない: ${workingDirectory}`);
  }
  // ... 続行する
}
```

### 層 2: ビジネスロジックでの検証
**目的:** この処理にとってデータが妥当であることを保証する。

```typescript
function initializeWorkspace(projectDir: string, sessionId: string) {
  if (!projectDir) {
    throw new Error('ワークスペース初期化には projectDir が必要である');
  }
  // ... 続行する
}
```

### 層 3: 環境ガード
**目的:** 特定の文脈で危険な処理を防ぐ。

```typescript
async function gitInit(directory: string) {
  // テストでは、一時ディレクトリ外での git init を拒否する
  if (process.env.NODE_ENV === 'test') {
    const normalized = normalize(resolve(directory));
    const tmpDir = normalize(resolve(tmpdir()));

    if (!normalized.startsWith(tmpDir)) {
      throw new Error(
        `テスト中に一時ディレクトリ外で git init を拒否する: ${directory}`
      );
    }
  }
  // ... 続行する
}
```

### 層 4: デバッグ計装
**目的:** 調査のために文脈を記録する。

```typescript
async function gitInit(directory: string) {
  const stack = new Error().stack;
  logger.debug('git init を実行しようとしている', {
    directory,
    cwd: process.cwd(),
    stack,
  });
  // ... 続行する
}
```

## パターンの適用

バグを見つけたら、次のようにする。

1. **データの流れを追う** - 不正な値はどこで生じるか。どこで使われるか。
2. **すべてのチェックポイントを把握する** - データが通るすべての地点を列挙する
3. **各層に検証を追加する** - 入口、ビジネス、環境、デバッグ
4. **各層をテストする** - 層 1 の回避を試み、層 2 が捉えることを確認する

## セッションからの例

バグ: 空の `projectDir` により、ソースコード内で `git init` が実行された。

**データの流れ:**
1. テストのセットアップ → 空文字列
2. `Project.create(name, '')`
3. `WorkspaceManager.createWorkspace('')`
4. `git init` が `process.cwd()` で実行される

**追加した 4 つの層:**
- 層 1: `Project.create()` が空でないこと、存在すること、書き込み可能であることを検証する
- 層 2: `WorkspaceManager` が projectDir が空でないことを検証する
- 層 3: `WorktreeManager` がテスト中に tmpdir 外での git init を拒否する
- 層 4: git init 前のスタックトレースのログ記録

**結果:** 全 1847 件のテストが合格し、バグを再現できなくなった。

## 重要な洞察

4 つの層はすべて必要だった。テスト中、各層は他の層が見逃したバグを捉えた。
- 異なるコード経路が入口の検証を回避した
- モックがビジネスロジックのチェックを回避した
- 異なるプラットフォームのエッジケースには環境ガードが必要だった
- デバッグログが構造的な誤用を特定した

**1 か所の検証で止めない。** すべての層にチェックを追加する。
