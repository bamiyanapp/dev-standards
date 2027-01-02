---
name: dev-standards-adoption
description: dev-standardsの直近の更新（CHANGELOG）を読み、参照側プロダクトの設定・workflow・共有物に対応が必要なものを洗い出してIssue化するSkill。「dev-standardsの更新を踏まえて改善点を挙げて」と依頼されたときに使う。
user_invocable: true
---

# dev-standards更新の取り込み確認

## 目的

dev-standardsの修正には、参照側プロダクトで設定の修正が要るものがある。例: `renovate.json`の`managerFilePatterns`の誤り（dev-standards#1522）。これらは自動では気づけない。

本Skillは、dev-standardsの更新内容と、プロダクトの現状を照らし合わせる。対応が要るものを、プロダクトのIssueとして残す。

## 対象

- 横串で適用・確認する対象は、アプリ一覧（dev-standardsの`site/apps.json`）に載るリポジトリだけである。対象は`repoUrl`で特定し、例外リストは作らない
- 対象外にしたいプロダクトは、アプリ一覧自体から外す。一覧に無いリポジトリは、個別に指示された場合だけ扱う
- dev-standards自身は適用先ではなく、正の側として扱う。ただし、末尾の「ジョブ名を変えるときの決まり」は、dev-standards側が守る

## 手順

### 1. 範囲を決める

- 参照中のバージョンを調べる。`.github/workflows/*.yml`の`uses: bamiyanapp/dev-standards/...@vX.Y.Z`と`self_ref:`を見る
- submoduleの位置は`git -C dev-standards describe --tags`で確認する。ずれていればその旨を報告する
- 最新のバージョンを調べる。`get_latest_release`（bamiyanapp/dev-standards）を使う
- 依頼にバージョンの範囲の指定があれば、それに従う

### 2. CHANGELOGを読む

- dev-standardsの`CHANGELOG.md`の、参照中のバージョンより新しい節を読む
- submoduleの`CHANGELOG.md`は、参照中のコミットまでの内容である。新しい節は、`get_file_contents`でdev-standardsのmainから読む
- 各項目のリンク先（Issue・PR）の本文を、必要に応じて読む

### 3. 項目を分類する

| 分類 | 例 | 対応 |
|---|---|---|
| 破壊的変更 | 必須入力の追加、既定値の変更 | 必ずIssue化する |
| 設定修正が要る修正 | `managerFilePatterns`の書式の誤り | プロダクトが同じ誤りを持つか確認する |
| ジョブ名の変更 | `コミットメッセージ検証`から`規約 コミットメッセージ`への変更 | 手順5で、必須チェックを確認する |
| 任意の新機能 | `enable_cdn_fonts_check`、Claudeの自動着手（`claude-pickup.yml`）等 | 導入の価値があればIssue化する |
| 対応不要 | 参照側に影響しない修正 | 報告にだけ含める |

### 4. プロダクトの現状と照らす

分類が「破壊的変更」「設定修正が要る修正」「任意の新機能」の項目ごとに、次を調べる。

- 該当する設定ファイル・workflowの入力・共有物のsymlinkが、プロダクトにあるか
- `renovate.json`の`customManagers`がある場合は、`managerFilePatterns`が`/.../`形式かを確認する。`/`で囲まない正規表現はglobとして扱われ、`self_ref`が検知されない（dev-standards#1675）。導入済みなら、Dependency Dashboardの「Detected Dependencies」にregexマネージャーの欄があるかも確認する
- 呼び出し側の`secrets: inherit`が、別のOrganizationを跨いでいないかを確認する。リポジトリの持ち主が`bamiyanapp`以外で、dev-standardsの`reusable-*.yml`を`inherit`で呼んでいれば、Secretは渡らない（dev-standards#2169）。名前を指定する書き方へ直す（[`docs/ai-ops/automerge/bot-token-setup.md`](https://github.com/bamiyanapp/dev-standards/blob/main/docs/ai-ops/automerge/bot-token-setup.md)）
- 項目が指す問題（誤った書式、古い入力等）が、実際に残っているか
- 新機能なら、プロダクトで有効にする価値があるか（例: Google Fontsを使っているか）
- モダナイズ観点にある機能は、`node dev-standards/scripts/modernization-audit.js`の結果（未達・要確認）を、根拠にする。Claudeの自動着手も、観点の1つである

- `node dev-standards/scripts/bootstrap.js --check`を実行する。symlinkの欠落・リンク切れ・`.gitignore`の乖離が分かる。出力は、[取り込み一覧](https://github.com/bamiyanapp/dev-standards/blob/main/docs/intro/adoption-checklist.md)の「1. symlink」と照らす。一覧の他の節（コピー・呼び出しworkflow・秘密・設定・ラベル）は、ファイルを見て、一覧の各行と1つずつ照らす

調べずに「該当しそう」と書かない。ファイルを見て、根拠（ファイル名・行）を添える。

### 5. 版を上げる前に、必須チェックを入れ替える

版を上げる前に、参照側のルールセットの必須チェックを、`チェックの集約`の1つへ入れ替える。
旧名のチェックが必須のまま残ると、版上げのPRは「報告なし」で止まり、承認してもマージできない（dev-standards#2097）。

設定の変更は、人が行う。Claudeは、次の手順をIssueに書いて依頼する。スマホのブラウザで操作できる。

1. 直近のPRのチェック一覧で、`チェックの集約`が「成功」であることを確かめる
2. 表示された名前を控える。`CI / チェックの集約`のように、呼び出し元のジョブ名が前に付く
3. リポジトリのSettings → Rules → Rulesetsを開き、mainを対象とするルールセットを選ぶ
4. 「Require status checks to pass」の一覧に、控えた名前のチェックを追加する
5. 同じ一覧から、`reusable-ci.yml`の他のジョブ名（`コミットメッセージ検証`等）を、すべて外す
6. 画面の下の「Save changes」を押す
7. mainを対象とするルールセットが複数あれば、それぞれで確かめる

手順1で「スキップ」や表示なしの場合は、入れ替えない。状況をIssueに書き、先に原因を直す。
`enable_auto_merge: false`では、`チェックの集約`がスキップされる。GitHubはスキップを合格とみなすため、失敗したPRを止められない。

#### 名前が変わったジョブ

必須チェックやスクリプトで、次の旧名を指定していれば、直す。`チェックの集約`だけを必須にしていれば、対応は要らない。

| 旧名 | 新名 | 対象 | 変わる版 |
|---|---|---|---|
| `単体 フロントエンド` | `単体 (frontend)` | `packages`を使わない参照側 | dev-standards#2177のworkflowの差分が、リリースされた版 |
| `単体 バックエンド` | `単体 (backend)` | 同上 | 同上 |

- 括弧の中は、`frontend_dir`・`backend_dir`の値である
- テスト・カバレッジの判定・ビルドの内容は、変わらない。`ci.yml`の書き換えも要らない
- `packages`を使う参照側は、名前が変わらない。スキップの2行が、表示されなくなる
- 差分は、`.github/pending-workflow-patches/2177.patch`にある。適用されるまでは、旧名のままである

### 6. Issueにする

- 対応が要るものは、プロダクトのリポジトリにIssueを起票する
- 種別ラベルと、重要度ラベル（`priority:`）を付ける（CLAUDE.mdの「Issue駆動の原則」）
- 本文に、気づいた経緯（dev-standardsのどの更新か）と、対応の項目を書く
- 同じ内容のIssueが既にないか、起票前に検索する
- 導入が、利用量・費用・見た目・既存の挙動に関わる場合は、要件判断である。協業モードでは、選択肢のフォームで聞く。自動開発モードと自動フラグ付けモードでは、選択肢をIssueへ残して、返答を待つ（CLAUDE.mdの「ユーザーへの確認方針」）

### 7. 報告する

次の形式で報告する。

- 確認した範囲（参照中のバージョン、最新のバージョン）
- 起票したIssue（番号・要点）
- 対応不要と判断したもの（理由つき。一覧は短くてよい）
- 確認できなかったもの（理由つき）

## やらないこと

- Renovateの更新PRのブランチを、書き換えない
- コード変更を伴う対応を、このSkillの中で始めない。Issueにして、通常の流れ（git-workflow）で進める
- プロダクト固有の問題を、dev-standardsのIssueにしない。dev-standards共通の不備に気づいたときだけ、dev-standardsへIssueを起票する（CLAUDE.mdのReflection）

## ジョブ名を変えるときの決まり（dev-standards側）

`reusable-ci.yml`等のジョブ名を変えると、旧名を必須にしている参照側で、版上げのPRが止まる。変更する人は、次を守る。

- コミットの本文の「影響」に、旧名と新名、参照側で必須チェックの入れ替えが要ることを書く
- コミットの件名に、ジョブ名の変更だと分かる言葉を入れる。CHANGELOGは自動生成で、通常は件名だけが載る
- CHANGELOGは、直接書き換えない
- `チェックの集約`の名前は変えない（[`docs/ci-cd/test-quality/test-strategy/README.md`](https://github.com/bamiyanapp/dev-standards/blob/main/docs/ci-cd/test-quality/test-strategy/README.md)「ジョブ名の付け方」）
