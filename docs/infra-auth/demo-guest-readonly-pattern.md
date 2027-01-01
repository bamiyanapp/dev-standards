# デモ・ゲスト利用を、読み取り専用にするパターン

デモ利用者・ゲストの書き込みは、サーバー側で拒否する。
画面では、書き込みの操作を出さず、ログインの案内を出す。
uchi-stock #730 の決定（2026-12-31）が出どころである。

## 原則: 画面だけ隠しても、守れない

書き込みのボタンを隠しても、APIを直接呼べば、書き込める。
守るのはサーバーである。画面は、利用者への案内である。

- デモかどうかは、サーバーが、認証の結果から決める。画面から送られた値（ヘッダー・クエリ）で決めない
- ガードが外れる場合は、明示した環境だけにする。未設定のときは、ガードを有効にする（失敗側に倒す）

## サーバー側の共通ガード

書き込みのハンドラの先頭で、デモ利用者を403にする。

```js
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const GUARD_OFF_STAGES = new Set(["local", "test"]);

function demoWriteGuard(event, user, stage = process.env.STAGE) {
  if (GUARD_OFF_STAGES.has(stage)) return null;
  if (user?.role !== "demo") return null;
  if (!WRITE_METHODS.has(event.httpMethod)) return null;
  return { statusCode: 403, body: JSON.stringify({ message: "Forbidden" }) };
}
```

ハンドラでは、認証のあと、処理の前に呼ぶ。

```js
exports.handler = async (event) => {
  const user = await authenticate(event);
  const denied = demoWriteGuard(event, user);
  if (denied) return denied;
  // ここから、通常の書き込み
};
```

### テスト・ローカル実行の例外

- ガードを外すのは、`STAGE`が`local`または`test`のときだけである
- `STAGE`が未設定、または、それ以外（`prod`等）のときは、ガードが有効になる
- ガード自体のテストは、`stage`を引数で渡す。環境変数に頼らない
- 本番の設定に、`local`・`test`が入っていないことを、デプロイの設定のテストで確かめる

## 画面側

書き込みの操作を出さず、ログインの案内を出す。

```jsx
function AddItemButton({ user, onAdd }) {
  if (user.role === "demo") {
    return <p>デモでは、登録できません。<a href="/login">ログイン</a>すると、登録できます。</p>;
  }
  return <button onClick={onAdd}>追加</button>;
}
```

- 表示の条件と、サーバーの判定を、同じ値（役割）にする。ずれると、押せるのに403になる
- 画面の非表示は、補助である。認可の代わりにならない

### E2Eでの確認

デモの画面へ、直接遷移して確かめる。

- デモ利用者として開き、書き込みの操作が見えないこと、ログインの案内が見えることを確かめる
- 書き込みのAPIを、直接呼び、403が返ることも確かめる
- 確認した画面は、スクリーンショットに残す

## サンプルデータの投入

- 投入は、手動で起動する（`workflow_dispatch`）。デプロイのたびに、自動で入れない
- 投入先は、デモ専用のデータ（専用のテナント等）だけにする
- デモの経由で、本番のデータを書き換えない。デモは、読み取りだけである

## 認可テストの観点

[認可テストのパターン](../ci-cd/cicd-security/authorization-test-pattern.md)の表へ、次を足す。

| 観点 | 期待 |
|---|---|
| デモ利用者が、書き込み系の全ハンドラを呼ぶ | 403。書き込みの処理が呼ばれていない |
| デモ利用者が、読み取りを呼ぶ | 200 |
| 通常の利用者が、書き込みを呼ぶ | 書き込める（ガードが、巻き込んでいない） |
| `STAGE`が未設定、または`prod` | ガードが有効 |
| ハンドラを追加した | 読み取り・書き込みの一覧へ、分類して足さないと、テストが失敗する |

最後の観点は、ガードの付け忘れを防ぐ。

```js
const READ_HANDLERS = ["listItems.js"];
const WRITE_HANDLERS = ["createItem.js", "deleteItem.js"];

it("全てのハンドラが、読み取りか書き込みかに分類されている", () => {
  const files = fs.readdirSync(handlersDir).filter((f) => f.endsWith(".js")).sort();
  expect(files).toEqual([...READ_HANDLERS, ...WRITE_HANDLERS].sort());
});

it.each(WRITE_HANDLERS)("%s は、デモ利用者の書き込みを拒否する", async (file) => {
  const { handler } = require(path.join(handlersDir, file));
  mockAuthAs({ role: "demo" });
  const response = await handler({ httpMethod: "POST", body: "{}" });
  expect(response.statusCode).toBe(403);
  expect(writeWasCalled()).toBe(false);
});
```

`mockAuthAs`・`writeWasCalled`は、各プロダクトのテストの作法に合わせて用意する。

## 実例

- uchi-stock #730: デモ利用者（`test-user`）の書き込みを、サーバー側で403にした。画面は、書き込みの操作を出さず、ログインの案内を出す
