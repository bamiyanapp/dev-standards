# 承認済みの変更範囲の内側なら、人の確認を省く

着手前に人が承認した範囲の内側なら、影響の大きいパスの変更も、CIが通れば自動でマージする（[#2726](https://github.com/bamiyanapp/dev-standards/issues/2726)）。
コードを読んで確かめるのは、スマホのみの運用では難しい。そのため、確認を、issueの時点（何が入るか）へ移す。

## 承認の取り方

1. issueの本文に`## 承認する変更範囲`の節を書く。`- 場所:`にパスをバッククォートで囲んで並べ、`- 内容:`に変わることを書く
2. 書き込み権限のある人が、`scope-approved`ラベルを付ける
3. `scope-approval-record.yml`が、範囲の節のハッシュを、issueのコメント（`<!-- scope-hash:… -->`）へ記録する
4. PRの本文に、`Closes #N`か`Refs #N`を書く。参照する全てのissueが、承認済みである必要がある

この記録の処理は、再利用workflowの`reusable-scope-approval-record.yml`である。

```markdown
## 承認する変更範囲
- 場所: `infra/`、`backend/serverless.yml`
- 内容: CloudFrontの関数を直す
```

## 省くとき・省かないとき

| 状況 | 扱い |
| --- | --- |
| 変更した全てのファイルが、承認範囲の内側 | 影響の大きいパスの判定を、免除する |
| 範囲の外のファイルが1つでもある | 承認を適用しない。理由にその旨を書く |
| 承認の後に、範囲の節が書き換わった | 承認は無効。ラベルを付け直す |
| 承認ラベルの付与者に、書き込み権限が無い | 承認なし。ラベルを外して、理由をコメントする |
| 記録の取得・CODEOWNERSの取得に失敗 | 承認なし。今までどおり、人の確認を残す |

## 承認があっても、人の確認を残すもの

- **自動マージの判定そのもの**: `merge-pr` action・`reusable-ci.yml`・`autoMergePolicy.js`・`approvedScope*.js`など。
  判定を緩める変更が、誰の確認も無く入ることを防ぐ
- **承認者の設定**: `CODEOWNERS`
- **CODEOWNERSが守るパス**: GitHubの設定（ルールセット）が止めるため、免除しない。失敗するマージを、試みない
- **参照側が足したパス**: `auto_merge_manual_review_paths`の指定は、免除しない
- **`risk: high`ラベル・許可リストに無い作成者・依存リスク**: 承認と無関係に、止める

## 止める手段

- 呼び出し側で`enable_scope_approved_merge: false`を指定すると、今までの動きへ戻る
- `merge-pr` actionでは、`enable-scope-approved-merge: "false"`を指定する
- issueの`scope-approved`ラベルを外しても、そのissueの承認は止まる
- 呼び出し側のjobには、`issues: read`の権限が要る。無いと、承認を確かめられず、人の確認に回る

## 注意

- 報告だけの期間を置かずに、有効にした（利用者の判断、#2726）。誤判定は、そのまま本番へ出うる
- AI設定ファイルとworkflowは、サプライチェーン攻撃の経路である。`.claude/`・`CLAUDE.md`・`.github/workflows/`は、CODEOWNERSが守る構成のままにする
- 実装は、`.github/actions/lib/approvedScope.js`（検証）と`approvedScopeGate.js`（GitHubへの問い合わせ）にある

## 実例の確認（2027-01-01）

テスト用のissue #2731 で、次を確かめた。

- `scope-approved`ラベルを付けると、範囲のハッシュが、`github-actions[bot]`のコメントに記録された
- 範囲の内側だけを変えるPR（#2733）は、ファイル名が`serverless.yml`でも、人の確認なしに自動でマージされた
- Job Summaryに、「承認済みの変更範囲（#2731）の内側のため、人の確認を省いて自動マージします」と出た
- 範囲の外のファイルを含むPRが止まることは、この文書を足すPR（本文の`Refs #2731`）で確かめる

範囲を書き換えたときの無効化は、実際のGitHubでは、観測できていない。テストで確かめている。
