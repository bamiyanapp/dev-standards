# 自動着手が「認証情報がありません」で止まったときの確認手順

ラベル`ready-for-auto`を付けても始まらず、実行の記録に「着手しない: 認証情報がありません」と出たときの手順である（[#2182](https://github.com/bamiyanapp/dev-standards/issues/2182)）。
Secretを登録したつもりでも、workflowから見えていないと、この表示になる。
操作は、すべてスマホのブラウザで行える。Secretの値は、どの手順でも表示しない。

導入の手順は、[`claude-auto-pickup-setup.md`](claude-auto-pickup-setup/README.md)を参照する。
作り方と課金の違いは、[`claude-code-github-actions.md`](../../intro/claude-code-github-actions/README.md#認証)にある。

症状は、次のとおりである。

- ラベルを付けても、ブランチもPRもできない
- Actionsタブの`Claude Pickup`の実行は、成功（緑）で終わる。ただし、「Claudeが作業する」のジョブが、スキップになる
- 「着手の判定」のジョブの注釈に、「着手しない: 認証情報がありません」と出る

この表示は、workflowが認証情報を空として受け取ったという意味である。
値が違うのではなく、Secretsがworkflowから見えていない。

## 1. 止まった理由を見る

この理由で止まると、イシューに「自動の着手を、始められませんでした」とコメントが付く（[#2183](https://github.com/bamiyanapp/dev-standards/issues/2183)のパッチの適用後。それまでは付かない）。

- コメントには、確認項目と、この文書へのリンクが書かれる。同じ内容は、実行のSummaryと注釈にも出る
- コメントは、1つのイシューに1回だけ付く。付け直しても増えないため、2回目以降は、Actionsタブで確かめる
- ラベルを付けた人が違うなど、ほかの理由でも止まるときは、そちらの理由だけが、Summaryに出る

Actionsタブでは、次のように見る。

1. リポジトリのActionsタブで、`Claude Pickup`を開く
2. ラベルを付けた時刻の実行を開き、Summaryに「着手しない: 認証情報がありません」とあるかを見る
3. 「着手の判定」のジョブを開き、ログの次の2行を見る

| ログの表示 | 意味 |
| --- | --- |
| `HAS_API_KEY: false` | `ANTHROPIC_API_KEY`が見えていない |
| `HAS_OAUTH_TOKEN: false` | `CLAUDE_CODE_OAUTH_TOKEN`が見えていない |

パッチの適用後は、「認証情報の有無（値は出さない）」の行にも、2つの名前と`true`・`false`が並ぶ。
どちらか1つが`true`なら、この理由では止まらない。両方が`false`のときに、次へ進む。

## 2. 登録と受け渡しを確かめる

リポジトリの Settings → Secrets and variables → Actions を開き、上から順に見る。

| 確かめること | 正しい状態 | よくある誤り |
| --- | --- | --- |
| リポジトリ | ラベルを付けたイシューと、同じリポジトリである | 別のリポジトリに登録した |
| 画面 | Actionsの画面である | CodespacesやDependabotの画面に登録した |
| タブ | Secretsのタブである | 隣のVariablesのタブに登録した |
| 登録先 | Repository secretsの一覧にある | Environment secretsに登録した |
| 名前 | `CLAUDE_CODE_OAUTH_TOKEN`か`ANTHROPIC_API_KEY`である | つづりの誤り、`_`の抜け |
| 値の種類と名前の組み合わせ | OAuthトークンは`CLAUDE_CODE_OAUTH_TOKEN`、APIキーは`ANTHROPIC_API_KEY`である | APIキーとOAuthトークンの名前を取り違えた |

OrganizationのSecretを使うときは、対象のリポジトリが、そのSecretを使える範囲に入っているかも見る。

登録が正しければ、`.github/workflows/claude-pickup.yml`を開く。`secrets:`に、次の2行があるかを見る。
この行が無いと、登録してあっても、共通のworkflowへ渡らない。

```yaml
    secrets:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
      CLAUDE_CODE_OAUTH_TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
```

誤りが見つかったら、直して「4. ラベルを付け直す」へ進む。見つからないときは、次の手順で切り分ける。

## 3. 一時workflowで、見えているかを確かめる

Secretの有無だけを出す、使い捨てのworkflowを動かす。作業用のブランチに置くため、マージは要らない。

1. リポジトリのCodeタブで、Add file → Create new file を選ぶ。メニューが無いときは、Safariの「デスクトップ用Webサイトを表示」に切り替える
2. ファイル名に、`.github/workflows/tmp-check-claude-secrets.yml`と入れる
3. 下の内容を貼る
4. Commit changes を押し、「Create a new branch」を選んで確定する。PRの作成画面が出ても、作らなくてよい
5. Actionsタブで`Tmp Check Claude Secrets`の実行を開き、Summaryを読む

```yaml
# 目的: Claudeの認証情報が、workflowから見えているかを確かめる（値は出さない）
# 対応するissue: #N / 作成日: YYYY-MM-DD / 確認が済んだら、ブランチごと削除する
name: Tmp Check Claude Secrets
on:
  push:
    paths:
      - .github/workflows/tmp-check-claude-secrets.yml
permissions: {}
jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Secretの有無だけを出す
        env:
          HAS_API_KEY: ${{ secrets.ANTHROPIC_API_KEY != '' }}
          HAS_OAUTH_TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN != '' }}
        run: |
          {
            echo "- ANTHROPIC_API_KEY: $HAS_API_KEY"
            echo "- CLAUDE_CODE_OAUTH_TOKEN: $HAS_OAUTH_TOKEN"
          } | tee -a "$GITHUB_STEP_SUMMARY"
```

`env:`には、`!= ''`の比較の結果だけを渡す。Secretそのものを渡したり、`echo`したりしない。

| 結果 | 分かること | 次にすること |
| --- | --- | --- |
| 両方が`false` | 登録が、このリポジトリのworkflowから見えていない | 2の表に戻り、登録し直す |
| どちらかが`true` | 登録は正しい。以前の実行が登録の前だったか、受け渡しの行が無い | `claude-pickup.yml`の`secrets:`を確かめ、4へ進む |

登録し直したあとは、同じ実行の画面で、Re-run all jobs を押すと、もう一度確かめられる。

確認が済んだら、作ったブランチを削除する。デフォルトブランチに入れてしまったときは、ファイルを削除する。

`true`は、値が空でないことだけを示す。値の誤りや期限切れは、分からない。
着手したあとに401で失敗するときは、[認証は見えているのに、失敗するとき](../../intro/claude-code-github-actions/README.md#認証は見えているのに失敗するとき)を見る。

## 4. ラベルを付け直す

着手の判定は、ラベルを付けた瞬間に動く。Secretを登録しただけでは、始まらない。
止まったイシューには、`ready-for-auto`が残っている。一度外してから、付け直す。

1. イシューを開き、`ready-for-auto`を外す
2. もう一度、`ready-for-auto`を付ける
3. 「自動で着手しました」とコメントが付くことを確かめる

ラベルは、イシューを投稿した本人で、リポジトリの管理者である人が付ける。それ以外の人では、別の理由で止まる（[着手してよい条件](claude-auto-pickup/README.md#着手してよい条件)）。

`BOT_TOKEN`と拾い直しのworkflowがあるリポジトリでは、あとで自動で付け直されることもある。急ぐときは、手で付け直す。

## 関連

- [`claude-auto-pickup-setup.md`](claude-auto-pickup-setup/README.md): 導入の手順と、ほかの症状の対処
- [`claude-code-github-actions.md`](../../intro/claude-code-github-actions/README.md): `@claude`の応答で、同じ表示が出たときの確認
- [`bot-token-setup.md`](../automerge/bot-token-setup.md): `BOT_TOKEN`の有無の確かめ方
