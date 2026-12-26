# 依存更新Risk判定：定期リスクチェック（4 / 4）

## 複数lockfileの指定

[#1368](https://github.com/bamiyanapp/dev-standards/issues/1368)で、`full-scan`と`deprecation-scan`の`lockfile_path`入力を複数指定に対応させた。

- 改行区切りで複数行を指定できる。各行には`**`・`*`のglobも使える。`node_modules`配下は除外する
- 単一パスの指定は従来どおり動く（後方互換）
- 結果は`name+version`単位で統合する。トラッキングissueの表に「lockfile」列を加え、検知元を示す
- 直接依存の判定は、いずれかのlockfileで直接依存ならその扱いとする
- `devDependencies`のみの経路は、lockfileごとにスキャン対象から外す。他のlockfileで本番到達経路があれば検知対象になる
- MTTR台帳のキーは`name@version`のままで、lockfileのパスを含めない。複数lockfileで同じ検知が出ても1件として扱う

指定例は次のとおり。

```yaml
with:
  lockfile_path: |
    package-lock.json
    packages/*/package-lock.json
```


## 新規検知のコメント通知（[#1373](https://github.com/bamiyanapp/dev-standards/issues/1373)）

フル脆弱性スキャンは、台帳に初めて載った脆弱性を、トラッキングissueへコメントする。
コメントは、新規検知ごとに1件ずつ付く。
スマホのGitHub通知で、新しい検知に気づける。

- 同じ脆弱性を2度通知しない。コメントの隠しマーカー（`new-finding:名前@バージョン`）で、通知済みを判定する
- 台帳が未作成の初回実行は、検知がすべて新規になる。そのため初回は、既存の検知がまとめて通知される
- 悪用が確認済み（CISA KEV）のものと、Criticalのものは、コメントで目立たせる。先頭に並べ、見出しに**[KEV]**・**[Critical]**を付ける
- KEVまたはCriticalが1件でもあれば、トラッキングissueを`priority: high`へ上げる。`priority: medium`は外す
- KEVの照会に失敗した時も、通知は止めない。KEVの区別だけが、効かなくなる（Criticalは区別できる）

### 対応期限の目安

| 区分 | 目安 |
|---|---|
| KEV（悪用が確認済み） | 7日 |
| Critical | 14日 |
| High | 30日 |

- 目安は、検知から対応（更新または回避策）までの日数である。強制はしない
- 守れない場合は、トラッキングissueへ、理由と見込みをコメントする


## 導入漏れの検知（[#1369](https://github.com/bamiyanapp/dev-standards/issues/1369)）

`standards-check`が、定期スキャン系の4つのreusable workflowを、scheduleつきのworkflowが呼んでいるかを確認する。
呼んでいないものは、警告になる。警告のみで、CIは失敗しない。

- 導入しない場合は、`.github/periodic-scans-opt-out.json`に、スキャン名と理由を書く
- 例: `{ "runtime-version-scan": "Lambdaが無いため、検査するエンドポイントが無い" }`
- 理由が空の場合は、無効として警告する
- 判定は、workflowのテキストで行う。別の仕組みで定期実行している場合は、誤って警告するため、opt-outで明示する
- 全参照側の導入状況の一覧は作らない。各プロダクトが、警告と`dev-standards-adoption` Skillで確認する


## Lambdaのランタイムのサポート終了の検知（[#1371](https://github.com/bamiyanapp/dev-standards/issues/1371)）

`standards-check`が、`serverless*.yml`に宣言されたLambdaのランタイムを読み、サポート終了に近いものを警告する。
依存の脆弱性スキャンでは、ランタイム自体の期限は見えない。サポートが切れると、セキュリティパッチが止まる。

- 期限は、[endoflife.date](https://endoflife.date/aws-lambda)のAPIから、実行時に取得する
- 基準は、AWSの非推奨日（セキュリティパッチの停止）である。更新ができなくなる日を過ぎたものは、さらに強い警告にする
- 既定では、非推奨日の90日前から警告する。環境変数`LAMBDA_EOL_WARN_DAYS`で変えられる
- 警告のみで、CIは失敗しない。APIの取得に失敗したときも、警告にとどめて検査をスキップする
- 対象は、Lambdaのランタイムだけである。`.nvmrc`・`engines`・workflowの`node-version`は、CIの設定のため対象外である
- 変数（`${self:provider.runtime}`等）は読めない。リテラルで書かれた`runtime:`だけを見る
