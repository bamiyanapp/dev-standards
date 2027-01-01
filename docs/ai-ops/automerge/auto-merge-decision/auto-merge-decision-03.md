# 自動マージとレビュー要否の判定（3 / 5）

## 人の確認を残す変更

次のパスを1つでも変えると、人の確認が残る（[#1870](https://github.com/bamiyanapp/dev-standards/issues/1870)）。ファイルの移動は、移動元のパスも見る。

| 区分 | 対象のパス |
| --- | --- |
| CI/CD | `.github/workflows/`・`.github/actions/` |
| 承認の設定 | `CODEOWNERS` |
| AIツールの設定・指示書 | `.claude/`・`.cursor/`・`.gemini/`・`.vscode/`・`.mcp.json`・`CLAUDE.md`・`AGENTS.md`・`GEMINI.md`（ルートのもの） |
| 依存更新の経路 | `renovate.json`・`default.json`・`dev-standards`（サブモジュール） |
| インフラ・IAM | `infra/`・`serverless*.yml`・`template.yml`（`.yaml`も同じ） |
| 認証・認可 | パスに`auth`・`login`・`cognito`・`oauth`を含むもの。大文字で始まる名前（`Login.jsx`・`AuthContext.jsx`）も当てる。`.md`の文書は除く（[#2180](https://github.com/bamiyanapp/dev-standards/issues/2180)・[#2201](https://github.com/bamiyanapp/dev-standards/issues/2201)） |
| CSP・セキュリティヘッダー | `csp.*` |
| DB移行 | `migrations/`・`db/migrate/` |
| 参照側が足したもの | `auto_merge_manual_review_paths`の正規表現 |

- **認証・認可の名前の当て方**: `Login.jsx`・`AuthContext.jsx`・`oauth.js`・`authorizer.js`も当てる（[#2201](https://github.com/bamiyanapp/dev-standards/issues/2201)）。`author`・`authority`だけの名前（`AuthorProfile.tsx`など）は、当てない
- **文書は、認証・認可として止めない**: ファイル名に`auth`や`login`を含む`.md`は、止めない（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)）。コードは、これまでどおり止める
- **Renovateの版の数字だけの置き換えは、止めない**（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)）: 作成者が`renovate[bot]`のときだけである。対象は、workflowの`uses: bamiyanapp/dev-standards/...@vX.Y.Z`と`self_ref`の版を上げる差分である。同じメジャーの中の、新しい版だけを許す。差分の行を、1行ずつ確かめる。ほかの行が1つでも変わるときは、止める。メジャー更新・ダウングレード・`@main`・SHA・ほかのactionも、止める
- **Renovateのサブモジュールdigestだけの置き換えは、止めない**（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)）: 作成者が`renovate[bot]`のときだけである。対象は、`dev-standards`（サブモジュール）の`Subproject commit`の行だけが替わる差分である。workflowの版上げと一緒にdigestが替わる更新も、承認なしで自動マージの対象になる。差分が無い・読めない・形が違うときや、`renovate.json`・`default.json`の変更が混ざるときは、止める
- **版の数字の置き換えも、ルールセットは別に残る**: コードオーナーの承認が必須のままだと、判定を通っても、マージできない。承認なしで入るかは、次のRenovateのPRで確かめ、結果を#2278に書く
- **自己参照は、版を書かない**（[#2278](https://github.com/bamiyanapp/dev-standards/issues/2278)）: `reusable-cd.yml`内の自リポジトリのactionは、`$/`形式で参照する。実行中のコミットへ解決されるため、版の数字が無く、Renovateの版上げPR自体が発生しない。参照側が版を固定すれば、内部のactionも同じ版にそろう。コードオーナー承認必須のルールセットへ、Bypass listの設定は要らない。この書き方は、GitHub公式の構文である（2026-07-21の更新情報）。runnerは、2.336.0以上が要る。適用済みである。残る確認は、版上げPRが出ないことと、参照側のリリースが通ることを、実例で確かめることである
- **確かめられないときは止める**: 正規表現を読めないとき、または変更ファイルが多すぎて全件を見られないときも、人の確認を残す
- **workflowの変更は、報告だけを書き添える**（[#2279](https://github.com/bamiyanapp/dev-standards/issues/2279)・報告だけの段階）: 安全な型だけかを調べ、止まる理由の文に書き添える。判定は、変えない。許可方式で、安全と確かめられた型だけを通す。安全な型は、コメント・ステップ名・ログ文言（変数を含まない`echo`）・dev-standardsの版の数字・`mermaid_doc_paths`への文書の追加の5つである。権限・秘密情報・トリガー・`uses`・取得や実行のコマンド・式・実行環境・検査の弱め方を1行でも含むときは、人の確認を残す。`claude*`・`reusable-claude-*`・`cd`・`reusable-cd`・`release*`・`merge-on-approval*`・`reusable-ci`は、対象外で、常に人の確認を残す
- **報告から有効化へ**: 実際のworkflowのPRを10件以上、誤判定0件で報告できてから、有効化を決める。誤判定とは、危険な書き換えを「安全な型」と報告することである。有効化は、人の承認で行う
- **承認した範囲の内側なら、省ける**: [仕組みと例外](../approved-scope-merge-pattern.md)（[#2726](https://github.com/bamiyanapp/dev-standards/issues/2726)）
