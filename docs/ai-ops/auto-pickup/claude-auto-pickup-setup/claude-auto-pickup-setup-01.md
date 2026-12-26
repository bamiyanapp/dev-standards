# 自動着手の導入手順と運用（スマホで完結）

自動着手と`@claude`応答を、参照側のリポジトリへ入れる手順と、日々の運用をまとめる。
仕組みの詳細は、[`claude-auto-pickup.md`](../claude-auto-pickup/README.md)と[`claude-code-github-actions.md`](../../../intro/claude-code-github-actions/README.md)を参照する。
以降の操作は、すべて、スマホのブラウザ（GitHubのWeb・モバイルアプリ）で行える。


## 全体の流れ

| 段階 | 内容 | 誰が |
| --- | --- | --- |
| 1 | Claudeのアプリを、リポジトリへ入れる | 利用者 |
| 2 | 認証情報（トークン）を、Secretsへ登録する | 利用者 |
| 3 | 状態を表すラベルを、3つ作る | 利用者 |
| 4 | 呼び出しworkflowを、4つ置く | Claude（PRで出す） |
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
| `needs-human` | 人の判断が要る。PRが作られなかったときと、CIの失敗が自動で直らなかったときに付く |
