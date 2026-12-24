# 自動着手の導入手順と運用（スマホで完結）

自動着手と`@claude`応答を、参照側のリポジトリへ入れる手順と、日々の運用をまとめる。
仕組みの詳細は、[`claude-auto-pickup.md`](claude-auto-pickup.md)と[`claude-code-github-actions.md`](claude-code-github-actions.md)を参照する。
以降の操作は、すべて、スマホのブラウザ（GitHubのWeb・モバイルアプリ）で行える。

## 全体の流れ

| 段階 | 内容 | 誰が |
| --- | --- | --- |
| 1 | Claudeのアプリを、リポジトリへ入れる | 利用者 |
| 2 | 認証情報（トークン）を、Secretsへ登録する | 利用者 |
| 3 | 状態を表すラベルを、3つ作る | 利用者 |
| 4 | 呼び出しworkflowを、3つ置く | Claude（PRで出す） |
| 5 | 動作確認をする | 利用者・Claude |
| 6 | 完了条件を書いたイシューに、ラベルを付けて運用する | 利用者 |

## 1. Claudeのアプリを入れる

1. [Claudeのアプリのインストール画面](https://github.com/apps/claude/installations/select_target)を開く
2. 対象のアカウントまたは組織を選ぶ
3. 入れたいリポジトリを選び、インストールする

アプリが無いと、`@claude`にも、自動着手にも、応答が付かない。

## 2. 認証情報を登録する

1. リポジトリの Settings → Secrets and variables → Actions を開く
2. 「New repository secret」で、名前を`CLAUDE_CODE_OAUTH_TOKEN`にする
3. 値は、`sk-ant-oat01-`で始まる**トークン**を貼る

注意する点は、次のとおりである。

- `claude setup-token`は、途中で「認証コード」を出す。`#`を含む文字列で、トークンではない。登録すると、401で失敗する
- スマホでは、端末の操作が難しい。トークンは、CLIが使えるPCで一度だけ作り、スマホのSecrets画面へ貼る
- トークンは、チャット・イシュー・PRに貼らない
- APIキーを使えるときは、`ANTHROPIC_API_KEY`でもよい。どちらか1つで足りる

### 拾い直し用のトークン（任意）

待機した分の自動の拾い直しには、`BOT_TOKEN`（repo権限のPAT）が要る。
`BOT_TOKEN`の持ち主は、リポジトリの管理者（admin）で、イシューを投稿するアカウントと、同じにする。違うと、拾い直しは、何も付け直さない。
CIの自動マージで、すでに登録していれば、そのまま使える。
無いときは、拾い直しだけが動かない。待機した分は、手でラベルを付け直す。

## 3. ラベルを作る

Issues → Labels → New label で、次の3つを作る。

| ラベル | 意味 |
| --- | --- |
| `ready-for-auto` | 準備が終わり、自動で着手してよい |
| `auto-running` | 作業中。着手時に、自動で付き、終わると外れる |
| `needs-human` | 人の判断が要る。PRが作られなかったときに付く |

## 4. 呼び出しworkflowを置く

次の3つを、`.github/workflows/`へ置く。ひな形は、[`claude-auto-pickup.md`](claude-auto-pickup.md)と[`claude-code-github-actions.md`](claude-code-github-actions.md)にある。

| ファイル | 役割 |
| --- | --- |
| `claude.yml` | コメントの先頭の`@claude`に、応答・実装する |
| `claude-pickup.yml` | ラベル`ready-for-auto`を付けると、着手してPRを作る |
| `claude-repick.yml` | 待機したイシューを、毎時、拾い直す |

`@vX.Y.Z`は、dev-standardsのリリースのタグである。Renovateが、更新のPRを出す。
Claudeに検査をさせるときは、`claude.yml`と`claude-pickup.yml`に、次の入力を足す。

```yaml
    with:
      node_version: "26"
      setup_command: npm ci
      check_tools: Bash(npx --no-install textlint:*),Bash(node --test:*)
```

`check_tools`は、許可する検査のコマンドである。任意のシェルは、許可しない。
dev-standardsをサブモジュールで持つ参照側では、共通の`CLAUDE.md`とスキルを読むため、サブモジュールも自動で取得する（入力`submodules`の既定が`true`）。`setup_command`に、取得のコマンドを書かなくてよい。

## 5. 動作確認

1. 試験用のイシューを作る。完了条件に、「1文を足す」など、小さな作業を書く
2. 本文を、`@claude`で始まるコメントにして、返事が付くかを見る
3. 別のイシューに、ラベル`ready-for-auto`を付ける
4. 数秒後に、「自動で着手しました」とコメントが付く。数分後に、PRができる

実行の様子は、ActionsタブのClaude Pickupで見られる。
動かないときは、末尾の表を見る。

## 6. 日々の運用

イシューの準備は、次のとおりにする。

- 完了条件を、チェックリストで書く。曖昧なまま、ラベルを付けない
- 判断が要る点は、先に決めて、本文に書く
- workflowやインフラを変えるイシューは、向かない。Claudeのトークンでは、workflowファイルを変えられない
- 順番がある作業は、本文に`依存: #N`と書く。#Nが開いている間は、拾われず、ラベルを直接付けても着手しない（待機のコメントが付く）
- 準備が終わってから、ラベルを付ける。途中のイシューには、付けない

動きは、次のとおりである。

- 上限は、リポジトリごとに、1日100件・同時に1件である。超えた分は、待機する
- 1件が終わると、次の待機分が、自動で拾われる（連鎖）。呼び出し側の権限に`actions: write`を足し、`ci.yml`の`post_merge_workflows`に`claude-repick.yml`を書く。詳しくは、[`claude-auto-pickup.md`](claude-auto-pickup.md)の「次のイシューへ進む」を参照する
- 待機した分は、重要度の高い順に、毎時、1件ずつ拾い直される
- 作られたPRは、CIを通る。承認とマージは、Claudeがしない
- `needs-human`が付いたら、イシューのコメントを読む。答えたら、ラベルを付け直す

止めたいときは、ラベルを外す。作業中なら、Actionsの実行を、キャンセルする。

## 7. 困ったとき

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 何も起きない | アプリが未導入。または、workflowが、デフォルトブランチに無い | 1を確認する。workflowのPRを、マージする |
| 401で失敗する | トークンが、認証コード（`#`入り）になっている | 2のとおり、`sk-ant-oat01-`のトークンを、登録し直す |
| 「待機します」と出る | 上限に達した。または、他のイシューを作業中 | 待つ。拾い直しが無いときは、ラベルを付け直す |
| 拾い直しが動かない | `BOT_TOKEN`が無い | 実行の記録の「付け直さない」の理由を読む |
| Actionsに、スキップの実行が並ぶ | 正常である。Claude自身のコメントでも起動し、判定で除外される | 対応は要らない |
| PRが作られず、`needs-human`が付く | 完了条件が曖昧。または、判断が要る | コメントの質問に答える。ラベルを付け直す |
| PRが英語になる。検査が動かない | 古い版を使っている | リリースv2.229.0以降へ、更新する |
