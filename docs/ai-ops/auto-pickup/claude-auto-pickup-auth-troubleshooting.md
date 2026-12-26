# 自動着手が「認証情報がありません」で止まったとき

ラベル`ready-for-auto`を付けても、着手しないことがある。
実行の注釈に「着手しない: 認証情報がありません」と出るときの、確認の手順をまとめる。
導入の全体は、[`claude-auto-pickup-setup.md`](claude-auto-pickup-setup/README.md)を参照する。
作り方と課金の違いは、[`claude-code-github-actions.md`](../../intro/claude-code-github-actions/README.md#認証)にある。
操作は、すべて、スマホのブラウザで行える。

## 症状と意味

- ラベルを付けても、ブランチもPRもできない。イシューには、コメントが付かない
- Actionsタブの`Claude Pickup`の実行は、成功（緑）で終わる。ただし、「Claudeが作業する」のジョブが、スキップになる
- 「着手の判定」のジョブの注釈に、「着手しない: 認証情報がありません」と出る

この表示は、workflowが、認証情報を空として受け取ったという意味である。
値が違うのではなく、Secretsがworkflowから見えていない。登録したつもりでも、見えない場所にあることが多い。

## 理由の読み方

1. Actionsタブで、`Claude Pickup`を開く
2. 該当の実行を開き、「着手の判定」のジョブを開く
3. 注釈（Annotations）の「着手しない」を読む。他の理由（管理者でない・投稿者が違う・上限）も、ここに出る

## 確認する項目

次を、上から順に確かめる。

| 項目 | 正しい状態 | よくある間違い |
| --- | --- | --- |
| 登録先のタブ | Actionsの「Repository secrets」 | DependabotやCodespacesのタブ。Environment secrets |
| 名前 | `ANTHROPIC_API_KEY`か`CLAUDE_CODE_OAUTH_TOKEN`と、一字も違わない | 大文字小文字・綴り・前後の空白・全角文字 |
| 登録したリポジトリ | ラベルを付けたリポジトリ（参照側） | dev-standardsや、別のリポジトリへ登録した |
| 組織のSecretsを使うとき | 対象のリポジトリへ、アクセスを許可している | 「選んだリポジトリ」の許可に、入っていない |
| 値の種類と名前の組み合わせ | OAuthトークン（`sk-ant-oat01-`で始まる）は、`CLAUDE_CODE_OAUTH_TOKEN` | APIキーとOAuthトークンの名前を、取り違えた |

注意する点は、次のとおりである。

- どちらか1つで足りる。両方は要らない
- 登録した画面の見た目だけでは、見えているかは分からない。次の節で、実際に確かめる
- Secretsは、登録したあとの、新しい実行から見える。止まった実行は、そのままでは、直らない

## 見えているかを、値を出さずに確かめる

呼び出し側の`.github/workflows/`へ、一時のworkflowを置く。ファイル名は、`tmp-secret-check.yml`などにする。
PRを作ると動き、Job Summaryに、有無だけが出る。値は出さない。確認が済んだら、削除する。

```yaml
name: Tmp Secret Check
on:
  pull_request:
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - name: Secretsの有無を確認する
        env:
          HAS_OAUTH: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN != '' }}
          HAS_API_KEY: ${{ secrets.ANTHROPIC_API_KEY != '' }}
        run: |
          {
            echo "### Secretsの有無（値は出さない）"
            echo "- CLAUDE_CODE_OAUTH_TOKEN: ${HAS_OAUTH}"
            echo "- ANTHROPIC_API_KEY: ${HAS_API_KEY}"
          } >> "$GITHUB_STEP_SUMMARY"
```

- 使うほうが`true`なら、見えている。`false`なら、上の表の項目を、もう一度確かめる
- workflowを変えるPRのため、PRの内容によっては、人の承認が要る。確認だけなら、PRを閉じてもよい

## 直したあと

1. イシューから、ラベル`ready-for-auto`を外す
2. もう一度、ラベル`ready-for-auto`を付ける。これで、新しい実行が始まる
3. 「着手しました」のコメントが付き、`auto-running`に変われば、認証は通っている

認証は通っても、401などで止まることがある。その読み方は、[`claude-code-github-actions.md`](../../intro/claude-code-github-actions/README.md#認証は見えているのに失敗するとき)を参照する。
