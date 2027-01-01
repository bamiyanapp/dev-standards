# API失敗の表示パターン

API呼び出しの失敗を、利用者へどう見せるかの標準である。
通信失敗・認証切れ・5xxが、空の一覧や「削除済み」に見えないようにする。
サーバーの内部メッセージを、そのまま見せない。
uchi-stock #724 の不具合が出どころである。

## 問題: 失敗が、空や「無い」に見える

- 通信失敗・認証切れ・5xxが、空の一覧や、「見つかりません」に見える
- サーバーが返した`message`が、そのまま画面に出る
- 補助データ（予測など）の取得に失敗した応答が、成功した値として残る

UIの一般の決まり（`alert()`・`window.confirm`を使わない等）は、[フロントエンドUI規約](frontend-ui-conventions/README.md)にある。
この文書は、その上で、失敗を見せ分ける決まりを扱う。

## 文言は、共通クライアントの関数で選ぶ

文言への変換は、1か所に置く。共通のAPIクライアントに、`messageForApiError`がある。
詳しくは、[共通APIクライアント](../backend/api-data/shared-api-client.md)を参照する。

| 失敗 | 既定の文言の種類 |
|---|---|
| 通信失敗・時間切れ | 接続を確認して、もう一度 |
| 401 | ログインの期限切れ |
| 403 | 許可されていない |
| 404 | 対象が見つからない |
| その他の`http` | 処理に失敗した |

- 409（競合）は、既定に無い。必要なら、`messages`で足す。例: `{ "http:409": "他の操作と重なりました。最新の状態を確認してください。" }`
- 文言は、各プロダクトの言葉に合わせてよい
- サーバーが返した`message`・`error`等の内部メッセージは、画面に出さない。`console.error`等へ、記録だけ残す

## 一覧と詳細の、見せ分け

- 一覧の取得に失敗したとき、空の状態と区別する。画面の中にエラーを出し、再読み込みのボタンを置く
- 詳細の取得に失敗したとき、404（見つからない）と、それ以外の失敗（通信失敗・5xx）を区別する

```jsx
const MESSAGES = { "http:409": "他の操作と重なりました。最新の状態を確認してください。" };

function ItemList({ api }) {
  const [state, setState] = useState({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    let active = true;
    api.get("/items").then(
      (items) => active && setState({ status: "ok", items }),
      (error) => {
        console.error(error); // 内部メッセージは、画面に出さず、記録だけ残す
        if (active) setState({ status: "error", message: messageForApiError(error, MESSAGES) });
      },
    );
    return () => { active = false; };
  }, [api, reloadKey]);

  const reload = () => { setState({ status: "loading" }); setReloadKey((k) => k + 1); };
  if (state.status === "loading") return <p>読み込み中</p>;
  if (state.status === "error") {
    return (<div role="alert"><p>{state.message}</p><button onClick={reload}>再読み込み</button></div>);
  }
  if (state.items.length === 0) return <p>まだ登録がありません</p>;
  return <ul>{state.items.map((item) => <li key={item.id}>{item.name}</li>)}</ul>;
}
```

## 登録・更新・削除の失敗

- 登録・更新の失敗は、`alert()`ではなく、フォームの中に表示する
- 削除の確認は、`window.confirm()`ではなく、画面の中の2段階の確認か、共有の確認ダイアログにする

## 補助データの失敗

予測など、補助のデータの取得に失敗した応答は、成功した値として保持しない。
失敗のときは、未取得の状態に戻し、その項目だけを非表示にするか、取得に失敗したと見せる。

## テストの観点

- 文言の変換は、単体テストを持つ。種別ごと（通信失敗・401・403・404・409・その他）に確かめる
- 一覧の取得に失敗したとき、空の状態ではなく、エラーと再読み込みが出る
- 再読み込みで、成功すると、一覧が出る
- 内部メッセージが、画面に出ない
- 詳細は、404と、それ以外の失敗で、表示が分かれる
- 補助データの失敗応答が、成功した値として残らない

## 実例

- uchi-stock #724: 通信失敗・認証切れ・5xxが、空の状態や「削除済み」に見え、内部メッセージが表示されていた
