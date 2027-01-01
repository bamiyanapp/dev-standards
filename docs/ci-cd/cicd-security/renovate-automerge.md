# Renovateの自動マージ

共有プリセット（`default.json`）が定める、Renovateの更新PRの取り込み方をまとめる。
dev-standardsの参照を1つのPRにまとめる仕組みは、[dev-standardsの参照を1つのPRにまとめる](renovate-adoption-lessons/renovate-adoption-lessons-04.md)にある。
CIの`merge` jobを含む、自動マージの判定の全体は、[`auto-merge-decision.md`](../../ai-ops/automerge/auto-merge-decision/README.md)にある。

## 対象の範囲と待ち日数

安全な更新は、CIの成功後に、Renovateが承認なしでマージする（[#2082](https://github.com/bamiyanapp/dev-standards/issues/2082)）。
Claude Codeは、どのPRも承認・マージしてはならない。

| 更新 | 扱い | 公開からの待ち |
|---|---|---|
| 第三者の依存のパッチ・マイナー・digest・pin | 自動でマージする | 3日 |
| dev-standardsの版上げ（メジャー以外） | 自動でマージする | なし |
| 脆弱性の修正（メジャー以外） | 自動でマージする | なし（Renovateの既定値） |
| メジャー更新（dev-standardsを含む） | 人が承認する | 第三者の依存は3日 |
| lockfileの定期更新・パッケージの置き換え | 人が承認する | - |

「人が承認する」は、Renovateがマージしないという意味である。
`enable_auto_merge`が有効な参照側では、`merge` jobが、[自動マージの判定](../../ai-ops/automerge/auto-merge-decision/README.md#条件ごとの扱い)に従ってマージすることがある。
逆に、`merge` jobが「人の確認が必要」とコメントしたPRを、Renovateがマージすることもある。両者の判定は、独立している。

- **CIの待ち方**: Renovateが、全チェックの成功（またはskip）を確かめてからマージする。チェックが1つも無いPRは、マージしない
- **GitHub側の自動マージは使わない**（`platformAutomerge: false`）: 必須チェックが空のリポジトリでは、CIの完了前に入るおそれがある
- **公開日時が分からない更新**: 待ち日数を確かめられないため、PRが作られず、Dependency Dashboardに保留として残る
- **メジャーのdev-standards**: サブモジュールの更新と同じPRに束ねる。束にメジャーがあると、PR全体が承認待ちになる

## 限界

- **`risk: high`のPRは、Renovateの規則では除外できない**: 規則は、パッケージ名や更新の種別で判定する。PRのラベルは、条件に使えない。判定はPRの作成後に出て、チェックも失敗にしない。このため、パッチ・マイナーでも`risk: high`のPRは、CIが成功すれば自動でマージされうる。`enable_dependency_risk_gating`と自動マージ方針は、`merge` jobだけを止める
- **コードオーナーの承認が必須のリポジトリでは、対象のファイルを変えるPRは承認待ちに残る**: dev-standardsの版上げは、workflowを変えるため、これに当たることが多い。詳細は[`repository-security-settings.md`](repository-security-settings/README.md)「自動マージとの関係」を参照する
- **サブモジュールだけのPRは、版の大小が分からない**: メジャーのタグが出る前や、`uses:`の参照が無いリポジトリでは、メジャー相当の変更でも自動でマージされうる
- **`0.x`のマイナー更新も対象になる**: 破壊的変更を含むことがある。検知は、CIのテストに頼る

## 新しいworkflowを足すPRは、マージの前に版を揃える

dev-standardsの共通workflowを新しく入れるPR（導入PR）の、すべてに当てはまる。

導入PRを開いている間に、Renovateがdev-standardsの版を上げることがある。Renovateは、mainにまだ無いファイルを更新できない。
そのままマージすると、新しいファイルだけが古い版で残り、mainの`standards-check`が失敗する（[#2179](https://github.com/bamiyanapp/dev-standards/issues/2179)）。
導入PRを作るClaudeは、マージを依頼する前に、次を行う。依頼の後にmainの版が上がったら、やり直す。

1. 導入PRのブランチへ、mainを取り込む。取り込む前は、古い版どうしで揃って見えるため、検査しても気づけない
2. 新しいファイルの`uses:`のタグと`self_ref:`を、既存のworkflowと同じ版にする
3. 参照側のルートで`node dev-standards/scripts/check-dev-standards-refs.js`を実行し、成功を確かめる

## 止め方（戻し方）

- **全プロダクトで止める**: `default.json`の`packageRules`で、`automerge: true`の規則を`false`にする。マージ後、各リポジトリの次のRenovateの実行から効く
- **1つのプロダクトで止める**: 参照側の`renovate.json`に、次の規則を足す。特定のパッケージだけなら、`matchPackageNames`にその名前を書く

```json
{
  "packageRules": [{ "matchPackageNames": ["*"], "automerge": false }]
}
```

止めた後も、待ち日数（`minimumReleaseAge`）は残る。
