# 招待・共有リンクは、開いただけで成立させないパターン

招待URLを開いただけで、共有の関係が成立してはならない。
受諾の前に、誰からの招待かを見せ、利用者が明示的に承認する。
uchi-stock #727 の不具合が出どころである。

## 問題: 踏ませるだけで、共有が成立する

ログイン済みの状態で、招待URLを開いただけで、家族共有が成立する作りだと、次の問題が起きる。

- 第三者が発行した招待URLを、踏ませるだけで、相手が自分のデータへの読み書きを許してしまう
- 利用者は、誰と、何を共有したのかを、知らないまま成立する

[整合性チェックリスト](../backend/api-data/serverless-api-integrity-checklist/README.md)の「招待の受諾」は、期限の検証と、受諾の原子化を扱う。
このパターンは、その前の、成立させる条件を扱う。

## 解決: 確認を挟み、承認の操作でだけ成立させる

- リンクを開く（`GET`）だけでは、状態を変えない。受諾は、明示的なボタンの押下（`POST`）でだけ行う
- 受諾の前に、招待者（表示名・写真など、最小限の情報）を見せる。承認すると何が起きるか（双方向に閲覧・更新できる等）も、見せる
- キャンセルは、何も送らずに戻れるようにする

### 招待情報の取得API

- 認証を必須にする
- メールアドレスなど、不要な個人情報は返さない。招待者の表示名と、必要なら写真だけにする
- 存在しない招待と、期限切れの招待は、どちらも404にする
- 自分が発行した招待は、専用の表示にする（承認の操作は出さない）

### 画面の例

```jsx
function InviteAccept({ token, api, onDone }) {
  const [invite, setInvite] = useState(null);
  useEffect(() => {
    api.getInvite(token).then(setInvite).catch(() => setInvite({ notFound: true }));
  }, [token, api]);

  if (!invite) return <p>読み込み中</p>;
  if (invite.notFound) return <p>招待が見つかりません</p>;
  if (invite.isOwn) return <p>これは、あなたが発行した招待です</p>;
  return (
    <div>
      <p>{invite.inviterName}さんから、招待が届いています</p>
      <p>承認すると、お互いのデータを見たり、更新したりできます</p>
      <button onClick={() => api.accept(token).then(onDone)}>承認する</button>
      <button onClick={onDone}>キャンセル</button>
    </div>
  );
}
```

## テストの観点

「画面を開いただけでは、受諾のAPIが呼ばれない。承認を押すと呼ばれる」ことを固定する。

```jsx
it("開いただけでは受諾せず、承認を押すと受諾する", async () => {
  const api = {
    getInvite: vi.fn().mockResolvedValue({ inviterName: "はなこ", isOwn: false }),
    accept: vi.fn().mockResolvedValue({}),
  };
  render(<InviteAccept token="t1" api={api} onDone={() => {}} />);
  await screen.findByText(/はなこさんから/);
  expect(api.accept).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("承認する"));
  expect(api.accept).toHaveBeenCalledTimes(1);
  expect(api.accept).toHaveBeenCalledWith("t1");
});
```

- キャンセルを押しても、受諾のAPIは呼ばれない
- 存在しない・期限切れの招待は、承認の操作が出ない
- 自分が発行した招待は、承認の操作が出ない
- 招待情報のAPIが、メールアドレスなどを返さない

## 実例

- uchi-stock #727: 招待URLを開いただけで、家族共有が成立していた。受諾の前に、招待者を見せる形に直した
