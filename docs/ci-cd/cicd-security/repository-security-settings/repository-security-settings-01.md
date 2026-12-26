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

雛形は、[`templates/SECURITY.md`](../../../../templates/SECURITY.md)にある。
リポジトリのルートへコピーする（`.github/`・`docs/`配下でもよい）。
連絡先は、メールアドレスを書かず、GitHubの非公開報告へ誘導する。
個人情報の扱いは、[`public-repo-no-pii-pattern.md`](../../../privacy-ops/public-repo-no-pii-pattern.md)に従う。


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
スマホでの入れ替え手順は、[`dev-standards-adoption`](../../../../.claude/skills/dev-standards-adoption/SKILL.md) Skillの手順5にある。
