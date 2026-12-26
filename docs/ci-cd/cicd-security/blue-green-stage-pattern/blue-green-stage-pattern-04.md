# ブルーグリーン（stable/canary）デプロイパターン（4 / 6）

### 自動昇格ワークフローの判定マトリクス

上記フローチャートの個々の分岐は読み物として理解できても、実行中にどの分岐を通ったかを後から見通しにくい（karuta#1663で実際に誤解が生じた）。`reusable-promote-canary.yml`が毎回の実行で評価する状態の組み合わせを一覧化する。

| canaryスタック | 猶予期間 | force_stable | stableがcanaryより新しい | キュー待ち | 実際の動作 |
|---|---|---|---|---|---|
| 無し | - | - | - | 有り | canary新規デプロイ |
| 無し | - | - | - | 無し | 何もしない |
| 有り | 未経過 | false/true | - | 有り | **canary更新** |
| 有り | 未経過 | false/true | - | 無し | 待機 |
| 有り | 経過 | false | false | 有り | stable昇格、canary更新 |
| 有り | 経過 | false | false | 無し | stable昇格、canary削除 |
| 有り | 経過 | true | - | - | stable更新なし |
| 有り | - | - | **true** | - | stable更新なし、canary更新 |

上書き（表中の太字2行）が発生すると、猶予期間の起点（判定に使うLastUpdatedTime）もリセットされる。

**注意**: 「force_stable＝canaryは空いている」という判定は意図的な設計であり、バグではない。`force_stable`中はcanaryへのトラフィックが無く、上書きしても実害が無いという考え方に基づく。ただし、`force_stable`を`false`へ戻す専用ワークフローが存在しない場合は別の問題が起きる。`force_stable=true`の間は昇格判定自体も`force_stable`チェックで必ず弾かれる。このため、**`force_stable`を手動で`false`に戻すまで、キューの度にcanaryが上書きされ続け、永久に昇格しない状態が続く**（karuta#1662）。管理者ロールバック（`force_stable=true`）を導入する場合は、同時に「`force_stable`を`false`へ戻す」専用の`workflow_dispatch`ワークフローも必ず用意すること。


## stable緊急修正時のhotfixブランチ切り出し元

上記「緊急デプロイ後の退行防止と自動最新化」は、緊急デプロイ**後**に自動昇格が古いcanaryで上書きしてしまう事故を防ぐものである。これとは別に、緊急デプロイ**そのもの**がどのコミットを対象にするかという問題が残る。

mainのHEADには、canaryへは反映済みだがまだstableへ昇格していない、猶予期間中の未検証な変更が含まれている場合がある。hotfixブランチをmainのHEADから素朴に切り、そのブランチのまま`deploy-backend-stage.yml`（stage=stable）を実行する場合を考える。その場合、**緊急修正と一緒にこの未検証な変更もstableへ出荷してしまう**。これはcanaryによる段階的検証を経ずに未検証コードを本番の全トラフィックへ晒すことになり、ブルーグリーン構成が本来防ぎたいリスクそのものである。

これを避けるため、stable緊急修正時は以下の手順を踏む。

1. **hotfixブランチは、mainのHEADではなく、現在stableで稼働中のコミットから切る**。稼働中のバージョンは「各stageへのバージョン応答エンドポイント」（`/get-version`等）が返す値から特定し、対応するgit tag・リリースコミットをブランチの起点にする
2. 修正後、そのブランチのまま`deploy-backend-stage.yml`/`deploy-frontend-stage.yml`（stage=stable）を実行し、即時にstableへ反映する。workflow_dispatchは実行時に選択したブランチの内容をそのままデプロイするため、mainを経由せずに反映できる
3. 同じ修正を、通常のブランチ作成→PR→mainへのマージという通常のフローで**別途mainへも取り込む**（forward-fix）。これを省略すると、次回の自動昇格サイクルでこの緊急修正が失われる

上記の正式な手順でhotfixブランチをstableの現在稼働中のコミットから切った場合、`deploy-backend-stage.yml`での直接デプロイはmainを経由しない。semantic-releaseのバージョン採番はmainへのpush時のみ発生するため、この直接デプロイでは**stableの表示バージョン番号が変わらない**（旧バージョンのまま）。後続のforward-fixでmain側に新しい番号が振られて初めて、stableの表示も更新される（karuta#1558）。
