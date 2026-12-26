# GitHubリポジトリのセキュリティ設定の基準（3 / 4）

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

通常のPRは、CIが成功すれば自動マージする。影響の大きいPRは、人の確認を残す（[#1870](https://github.com/bamiyanapp/dev-standards/issues/1870)）。
条件の一覧・判定の流れ・設定は、[`auto-merge-decision.md`](../../../ai-ops/automerge/auto-merge-decision/README.md)に、表と図でまとめている。
`CODEOWNERS`とルールセットの設定が漏れていても、自動マージの側で止めるための、二重の守りである。


### 自動マージとの関係

承認の必須人数を0にしたまま、コードオーナーのレビューだけを必須にする。
`CODEOWNERS`の対象外のPRは、上の自動マージ方針に当たらなければ、自動マージされる。
対象のパスを変えるPRは、人間の承認を待つ。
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
