# reusable workflow 導入・入力リファレンス（3 / 23）

## reusable workflowへ破壊的変更を加える際の手順

issue #1071での`self_ref`必須入力（デフォルト値なし）追加は、Renovateの自動バージョン更新PRが`uses:`行のタグ文字列のみを書き換えるという前提を見落としていた。`with:`ブロックへ新規必須入力は追記されない。`self_ref`導入を含むバージョンへRenovate経由で自動更新した参照側リポジトリ（karuta以外は未対応のまま放置された）がある。結果、`ci`ジョブが1件も起動しない`startup_failure`が多発した（issue #1231・#1232）。actionlintはリモート参照のreusable workflow呼び出しに対して必須入力の不足を検出できない（本リポジトリ自身で再現確認済み）。このため、ローカルの静的チェックでは事前に検知できない。

このため、**reusable workflow（`reusable-*.yml`）へ新規の必須入力（`required: true`かつデフォルト値なし）を追加する変更は、常に破壊的変更として扱う**。該当する変更の際は、以下を全て満たすこと。

- [ ] 可能な限り`required: false`＋妥当な`default`を設ける設計を優先検討する。必須化がどうしても必要な場合のみ、以下の手順に進む
- [ ] [`consumer-repositories.md`](../../../ci-cd/test-quality/consumer-repositories/README.md)に記載された**全参照側リポジトリ**について、追従対応（companion PR、`with:`ブロックへの新規入力追加）を同じ作業の中で行う。1リポジトリ（karuta等）のみの対応で完了とみなさない
- [ ] アクセスできないリポジトリがある場合、[`consumer-repositories.md`](../../../ci-cd/test-quality/consumer-repositories/README.md)自身の運用方針（「アクセスできないリポジトリは未確認と記載する」）に従う。当該リポジトリ側に追従issueを起票し、本リポジトリ側のissueに「未確認」と書くだけで終わらせない
- [ ] 変更を含むバージョンのリリースノート・該当reusable workflowの`description`に、破壊的変更である旨と対応方法を明記する
- [ ] 参照側リポジトリで、Renovateによるバージョン更新PRをマージする際は、新規必須入力が追加されていないかをリリースノートで確認する運用を徹底する。マージ後は、CIジョブが実際に1件以上起動していることも確認する（`startup_failure`はジョブ0件・ログに原因が出ないため、チェックを怠ると長期間気づかれないリスクが高い）

### 呼び出し側への要求が増える変更（契約ファイル）

任意の入力（`required: false`、既定`false`）でゲートされたjobでも、`permissions`を増やす変更は、破壊的変更である。GitHub Actionsは、jobの`if:`に関わらず、`permissions`を静的に検査する。許可していない呼び出し元は、`startup_failure`になる。jobが1件も起動しない（[#1334](https://github.com/bamiyanapp/dev-standards/issues/1334)）。

この変更を機械的に見えるようにするため、再利用ワークフローが呼び出し側へ要求するものを、`docs/generated/reusable-workflow-contract.json`へ記録している。記録するのは、`permissions`（ワークフローと全jobの和集合）、必須入力、必須secretである。

- `reusable-*.yml`を変えて、要求が変わると、`npm test`が失敗する。`node scripts/reusable-contract.js --write`で再生成する
- 再生成した差分に、権限・必須入力・必須secretの**追加**があれば、上記の手順の対象とする
- **PRのCIが、追加を検査する**（[#1545](https://github.com/bamiyanapp/dev-standards/issues/1545)）。`reusable-ci.yml`の`commitlint` jobが、baseの契約ファイルと比べる。追加があって、PRタイトルに`!`（例: `feat(ci)!: ...`）が無ければ、失敗にする
- 印をPRタイトルに限る理由は、squash mergeのコミットの件名が、PRタイトルになるためである。本文の`BREAKING CHANGE:`は、コミット本文へ入るかが、リポジトリ設定に依存する。`!`があれば、semantic-releaseがメジャーバージョンを上げる
- 参照側は、`enable_dependency_risk_gating: true`を使う。メジャー更新は、`dependency-risk-summary`がHighと判定し、自動マージされない。人が、リリースノートを確認してから、マージする
- メジャー更新を取り込む前に、呼び出し側のjobへ、新しい権限を足す。足さないと、`startup_failure`になる。権限を足す変更は、再利用workflowが要求する前でも、害は無い
- 権限を増やさずに済む設計を、先に検討する。
- 例えば、`issues: write`のjobは、`reusable-cd.yml`へ組み込まない。呼び出し元のjobとして書く（[`notify-cd-failure`](reusable-workflows-reference-22.md#githubactionsnotify-cd-failure複合action)）
