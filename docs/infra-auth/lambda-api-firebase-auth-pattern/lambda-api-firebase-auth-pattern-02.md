# Firebase Authentication + API Gateway/Lambda(OSLS) + DynamoDBによるバックエンドAPIパターン（2 / 4）

## フロントエンドでのID Tokenの扱い

**ID Tokenをstate等へ保持せず、APIを呼ぶたびに`getIdToken()`で取得する**。有効期限は約1時間で、`onAuthStateChanged`はトークンの更新では発火しない。ログイン時に取得した値を使い続けると、アプリを開いたまま1時間が経った後、またはバックグラウンドから復帰した後に、全APIが401になる。画面には「データが無い」ように見え、ログインが切れたと誤認しやすい（uchi-stock、[#716](https://github.com/bamiyanapp/uchi-stock/issues/716)）。

- `getIdToken()`は、失効が近いトークンをSDKが自動で更新して返す。呼び出しのコストは小さい
- 401を受けたら、`getIdToken(true)`で強制更新し、**1回だけ**再試行する。再試行後も401なら、ログインし直しを促す
- `UserContext`へ`idToken`を持たせるのではなく、`getIdToken`関数だけを渡す。コンポーネントが`idToken`を直接参照すると、この誤りを再び入れやすい

<details>
<summary>ユーザー識別ロジックのフロー（mermaid図）</summary>

```mermaid
flowchart TD
    Start[リクエスト受信] --> HasToken{Authorization:<br/>Bearer トークンあり}
    HasToken -->|あり| VerifyToken[firebase-adminで検証]
    VerifyToken --> TokenValid{検証成功}
    TokenValid -->|成功| UseUid[UIDを採用]
    TokenValid -->|失敗| Reject[認証エラー]

    HasToken -->|なし| HasTestHeader{x-user-id ヘッダー<br/>かつテストモード}
    HasTestHeader -->|あり| UseTestId[固定ヘッダー値を<br/>認証なしで許可]

    HasTestHeader -->|なし| AllowInsecure{ALLOW_INSECURE_USER_ID<br/>=true か}
    AllowInsecure -->|有効| UseDevFallback[x-user-idを<br/>そのまま信頼]
    AllowInsecure -->|無効| Reject
```

</details>

![ユーザー識別ロジックのフロー (rendered)](https://raw.githubusercontent.com/bamiyanapp/dev-standards/docs-diagrams/latest/lambda-api-firebase-auth-pattern-02.png?83c95a209e8c5526ba19d0ced7ea377e425b64a2)


## OSLS（Open Serverless）の採用

Serverless Framework（`serverless`パッケージ）はv4.0以降ライセンス体系が変更され、一定規模を超える商用利用に有料サブスクリプションが必要になった。v3系のままオープンソースで開発が継続されている後継/フォークプロジェクトが**OSLS**である（npmパッケージ名`osls`）。パッケージ本体は[oss-serverless/osls](https://github.com/oss-serverless/osls)である。これへ切り替えることで、このライセンス制約を回避する。

- `osls`パッケージは`serverless`・`sls`・`osls`の3つのbinエイリアスを提供する**v3の drop-in代替**である。そのため既存の`serverless.yml`（v3スキーマ）・`npx serverless ...`系の呼び出しは無変更のまま動作する
- `package.json`の`devDependencies`で`serverless`を`osls`（`^3.x`系、v3スキーマ互換）に置き換えるだけで移行できる
- Serverless Framework v4への追従（ライセンス制約を受け入れる）が許容できないプロダクトでは、新規構築時から最初に`osls`を選択するとよい
