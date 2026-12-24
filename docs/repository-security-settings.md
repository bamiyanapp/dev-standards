# GitHubリポジトリのセキュリティ設定の基準

リポジトリは公開が前提である。
次の設定はGitHubの設定画面にあり、コードの検査では見えない。
本書は、各設定の目的と推奨値を定める（[#1618](https://github.com/bamiyanapp/dev-standards/issues/1618)）。
設定は、リポジトリの管理者が、スマホのブラウザから行う。

## 基準の一覧

| 設定 | 推奨値 | 目的 |
| --- | --- | --- |
| `SECURITY.md` | 置く | 脆弱性の報告先を示す |
| Private vulnerability reporting | 有効 | 脆弱性を非公開で受ける |
| Secret scanning | 有効 | コミット済みの秘密情報を検知する |
| Push protection | 有効 | 秘密情報のpushを止める |
| Dependabot alerts | 有効 | 脆弱な依存を知らせる |
| Dependabot version updates | 無効 | 更新PRはRenovateが担う |
| ブランチ保護（ルールセット） | 次節のとおり | 検査を通らない変更を、mainへ入れない |
| Actionsの既定の権限 | 読み取りのみ | 過剰な権限を避ける |
| Actionsの許可範囲 | 組織内と、選んだ外部 | 未知のアクションを避ける |
| `CODEOWNERS` | 置く（雛形あり） | AI設定・CI・依存更新の経路を、承認なしに変えさせない |
| ルールセットのコードオーナー必須 | 有効 | `CODEOWNERS`に効力を持たせる |

## SECURITY.md

雛形は、[`templates/SECURITY.md`](../templates/SECURITY.md)にある。
リポジトリのルートへコピーする（`.github/`・`docs/`配下でもよい）。
連絡先は、メールアドレスを書かず、GitHubの非公開報告へ誘導する。
個人情報の扱いは、[`public-repo-no-pii-pattern.md`](public-repo-no-pii-pattern.md)に従う。

## ブランチ保護

標準は、基準に書くが、強制しない。
CLAUDE.mdは、Claudeによる承認とマージを禁じる。人間がマージする運用と、次のように整合させる。

- mainへの直接pushを禁じ、PR経由にする
- 必須のチェックは、`チェックの集約`（`checks-gate`）の1つにする
- force pushと、ブランチの削除を禁じる
- 承認の必須人数は、リポジトリの運用に合わせる。自動マージを使う場合は、0にする
- 最後のpush後の承認必須（Require approval of the most recent reviewable push）は、無効にする。有効だと、通常のPRも承認待ちで止まる

dev-standardsの版を上げる前に、必須のチェックが`チェックの集約`だけかを確かめる。
版上げでジョブ名が変わると、旧名のチェックは報告されなくなる。
旧名が必須のまま残ると、版上げのPRは「報告なし」で止まり、承認してもマージできない（[#2097](https://github.com/bamiyanapp/dev-standards/issues/2097)）。
スマホでの入れ替え手順は、[`dev-standards-adoption`](../.claude/skills/dev-standards-adoption/SKILL.md) Skillの手順5にある。

## AI設定ファイルの保護

AIコーディングツールは、リポジトリ内の設定ファイルを読み込んで動く。
hooks・許可・MCPサーバー・スキル・指示書は、悪意のある内容に書き換えられると、コマンドの実行に使われる。
2026年12月に報告された「AI Hulud」は、この経路を悪用した（[#1752](https://github.com/bamiyanapp/dev-standards/issues/1752)）。
設定ファイルは、ソースコードと同じく、レビューの対象にする。

手順は次のとおりである。

1. [`templates/CODEOWNERS`](../templates/CODEOWNERS)を、`.github/CODEOWNERS`へコピーする
2. `@OWNER`を、管理者のアカウントまたはチームへ置き換える
3. ルールセットで「Require review from Code Owners」を有効にする
4. `reusable-ci.yml`の`enable_agent_config_check: true`と`self_ref`を指定する（次節）

保護の対象は、次の経路である。

| 区分 | パス |
| --- | --- |
| AIツールの設定 | `.claude/`・`.mcp.json`・`.cursor/`・`.gemini/`・`.vscode/` |
| 指示書 | `CLAUDE.md`・`AGENTS.md`・`GEMINI.md` |
| CI/CD | `.github/workflows/`・`.github/actions/` |
| 依存更新の経路 | `renovate.json`・`dev-standards`（サブモジュール）・`default.json` |

### 変更の検知（`enable_agent_config_check`）

PRがAI設定ファイルを変更すると、`agent-config-check` jobが、変更したファイルを警告として出す。
結果は、Job SummaryとPRの注釈に出る。
追加された行に、次の内容があれば、`agent_config_check_mode: fail`（既定）で失敗にする。

- `hooks`（イベントで自動実行されるコマンド）
- MCPサーバーの定義、プロジェクトのMCPサーバーの一括許可
- 権限確認のバイパス
- `Bash(*)`・`Write(*)`・`Edit(*)`のような、広すぎる許可
- hookのコマンドに含まれる`curl`・`wget`・`eval`等
- 取得したスクリプトを、そのまま実行する形（`curl ... | sh`）
- 不可視文字（指示を、人の目から隠す手口）

削除された行は見ない。hooksを消す変更は、失敗にならない。
意図した変更で失敗した場合は、内容を確認した上で、人が承認してマージする。
導入時に様子を見たい場合は、`agent_config_check_mode: warn`にする。

### 効果の範囲

この設定が防ぐのは、承認者とは別のアカウントによる変更である。
例えば、Renovateなどのbotが作るPRと、他の開発者のPRがある。
管理者本人の認証情報が盗まれた場合は、攻撃者が本人としてPRを作る。
本人はPRの作成者のため、自分の承認は数えられない。
この場合、設定だけでは防げない。
次の対策と、組み合わせる。

- GitHubアカウントにパスキーまたは2要素認証を使い、長期のトークンを持たない
- 変更の検知（上の`enable_agent_config_check`）で、PRに警告を出す
- 管理者が1人のリポジトリでは、ルールセットの例外（bypass）に管理者を入れない

### AIツールの許可設定

`.claude/settings.json`の`deny`は、悪意のある指示が実行されても、被害を抑える（[#1754](https://github.com/bamiyanapp/dev-standards/issues/1754)）。
次を、禁止している。

- 認証情報のファイルの読み取りと変更（`~/.ssh/`・`~/.aws/`・`~/.config/gh/`・`~/.npmrc`・`~/.netrc`・`~/.git-credentials`）
- 取得した内容を、そのままシェルへ渡す形（`... | sh`・`... | bash`）
- ホームディレクトリの削除

`allow`の全許可（`Bash(*)`等）は、絞らない方針とする（[#1765](https://github.com/bamiyanapp/dev-standards/issues/1765)）。
絞ると、確認が増え、スマホだけの自律作業が止まりやすくなる。
守りは、`deny`と、変更の検知（`enable_agent_config_check`）、コードオーナーの保護で担う。
このファイルは、`CODEOWNERS`の保護対象である。変更は、検知jobの対象にもなる。

### 管理者が1人の場合

PRの作成者は、自分のPRを承認できない。
管理者が1人で、その人がコードオーナーでもある場合を考える。
その人のアカウントが、保護対象のファイルを変えるPRを作ると、承認できる人がいない。
Claudeが作るPRも、管理者のアカウントで作られるため、同じである。
Renovateなどのbotが作るPRは、管理者が承認できるため、問題ない。

この場合は、ルールセットのバイパスに、管理者を入れる（[#1763](https://github.com/bamiyanapp/dev-standards/issues/1763)）。

- モードは「For pull requests only」にする。PRの画面で、明示的にバイパスしてマージする。操作の記録も残る
- 「Always」は避ける。ルールの対象外になる範囲が広い
- 複数のルールセットを重ねている場合、バイパスは、設定したルールセットの規則だけに効く。他のルールセットの規則は、そのまま効く
- 設定場所は、Settings → Rules → Rulesets → 対象のルールセット → Bypass listである

バイパスを入れると、管理者本人の認証情報が盗まれた場合は、この設定で防げない。
前節の対策（パスキー・変更の検知）と組み合わせる。

### 自動マージ方針

自分のアカウントのPRは、CIが成功すれば自動マージする。ただし、影響の大きいPRは、人の確認を残す（[#1870](https://github.com/bamiyanapp/dev-standards/issues/1870)）。

| 区分 | 例 | 扱い |
| --- | --- | --- |
| 通常 | テスト・docs・通常の機能や修正・依存のパッチやマイナー更新 | CIの成功後に自動マージ |
| 人の確認を残す | `risk: high`ラベル、AI設定・CI/CD・依存更新の経路（上の「保護の対象」）、インフラ・IAM、認証・認可、CSP、DB移行、許可リストに無い作成者 | 承認または手動でマージ |

判定は、`reusable-ci.yml`の`merge` jobと、複合action `merge-pr`が行う（`.github/actions/lib/autoMergePolicy.js`）。
当たるPRは、失敗にせず、警告・Job Summary・PRコメント（`<!-- auto-merge-manual-review -->`）を残して正常終了する。
`CODEOWNERS`とルールセットの設定が漏れていても、自動マージの側で止めるための、二重の守りである。

- **作成者を絞る**: `auto_merge_allowed_authors`に、ログイン名を書く。空のときは、作成者では止めない。例は、`"bamiyanapp,renovate[bot],github-actions[bot],claude[bot]"`である
- **自動着手を使う参照側**: リストを書くときは、`claude[bot]`も足す。無いと、自動着手のPRは、CIが成功しても自動マージされない（[#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)）。足しても、上の表の`risk: high`やCI/CDなどの変更は、人の確認が残る
- **認証・認可**: ファイル名に`auth`・`login`・`cognito`を含むものは、既定で人の確認を残す（[#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)）。それ以外の場所にある認証・認可の実装は、`auto_merge_manual_review_paths`へ正規表現で足す
- **`self_ref`が要る**: 空のときは、判定できないため、自動マージしない
- **メジャーの依存更新**: 依存リスク判定で止める。`enable_dependency_risk_summary`・`_gating`・`_auto_close`を、そろえて有効にする
- **Renovate自身のマージには効かない**: 対象は、上の2つの経路だけである（[`renovate-automerge.md`](renovate-automerge.md)）

承認でマージする仕組みは、[`merge-on-approval-pattern.md`](merge-on-approval-pattern.md)を参照する。

### 自動マージとの関係

承認の必須人数を0にしたまま、コードオーナーのレビューだけを必須にする。
`CODEOWNERS`の対象外のPRは、これまでどおり自動マージされる。
対象のパスを変えるPRだけが、人間の承認を待つ。
dev-standardsの更新PRは、サブモジュールとworkflowを変えるため、承認の対象になる。
Renovateの自動マージ（[#2082](https://github.com/bamiyanapp/dev-standards/issues/2082)）も、この承認を省けない。
省くには、コードオーナーのレビュー必須を外す必要がある。外すと、`.claude/`やworkflowの保護が弱くなるため、リポジトリごとに判断する。

## dev-standards更新の猶予と変更レビュー

`.claude/`・workflow・`default.json`は、全参照側へ波及する。
侵害された更新が、即時に全プロダクトへ広がることを避けるため、次の2つを組み合わせる（[#1755](https://github.com/bamiyanapp/dev-standards/issues/1755)）。

- 共有プリセット（`default.json`）は、dev-standardsの更新に猶予を置かない（1日から0日へ変更した）。猶予が要る参照側は、`renovate.json`で、その更新だけ`minimumReleaseAge`を上書きする
- 人が承認する更新PRでは、波及の大きい経路の差分を確認してからマージする。
  対象は、AI設定（`.claude/`等）・CI/CD・`default.json`・`renovate.json`・共有コード（`shared/`）である

変更ファイルの一覧は、次のコマンドで分類できる。
出力は、Job Summaryにも追記される（`GITHUB_STEP_SUMMARY`がある場合）。

```bash
git diff --name-only origin/main...HEAD | node dev-standards/scripts/sensitive-path-summary.js
```

猶予は、検証の代わりではない。
差分の確認を省く理由にはしない。

## スマホでの設定場所

GitHubのモバイルアプリでは、設定の多くが開けない。
スマホのブラウザで、リポジトリの「Settings」を開く。

| 設定 | 場所 |
| --- | --- |
| 非公開報告・Secret scanning・Push protection・Dependabot | Settings → Advanced Security（Code security） |
| ブランチ保護・コードオーナー必須 | Settings → Rules → Rulesets |
| Actionsの権限・許可範囲 | Settings → Actions → General |

画面の名前は、GitHubの更新で変わることがある。

## 設定の確認

APIで読める設定と、読めない設定がある。権限に依存する。
読めない設定は、チェックリストとして扱う。
読める設定は、`consumer-ci-health`が定期的に確認し、不足を警告として出す（失敗にはしない）。
対象は、次のとおりである（[#1658](https://github.com/bamiyanapp/dev-standards/issues/1658)）。
Secret scanning・Push protection・非公開の脆弱性報告・Actionsの既定権限・Dependabot alerts・ルールセット・`SECURITY.md`の有無を見る。
必須チェックに、報告されない名前が残っていないかも見る（[`consumer-repositories.md`](consumer-repositories.md)「必須チェック名の不一致の定期検知」）。
Dependabot alertsを意図的に無効にする場合は、参照側の`.github/security-settings-opt-out.json`へ、理由を書く。

```json
{ "dependabotAlerts": "無効にする理由" }
```

理由が空のopt-outは、無効として警告する。

## 既存の参照側

既存の参照側への展開は、各プロダクトの管理とする（[#1527](https://github.com/bamiyanapp/dev-standards/issues/1527)）。
新規リポジトリは、作成時に、上の基準を一度確かめる。
手順は、[`standard-tech-stack.md`](standard-tech-stack.md)「新規プロジェクトの立ち上げ手順」の手順1に載せている。
`CODEOWNERS`とルールセットの設定は、人が行う。`CODEOWNERS`が無いことは、`check-security-checks.js`が警告する（理由は`security-checks-opt-out.json`の`codeowners`に書く）。ルールセットの「コードオーナー必須」は、APIの権限に依存して読めないことがあるため、機械的には検知しない。設定後は、人が目で確認する（[#1761](https://github.com/bamiyanapp/dev-standards/issues/1761)）。
