# CI/CD Pipeline Specification（共通）（19 / 20）

## 1. 参照側リポジトリへの設定ファイル追加

参照側リポジトリのルートに `renovate.json` を追加する。dev-standardsの共有プリセット（`default.json`、[bamiyanapp/dev-standards#1370](https://github.com/bamiyanapp/dev-standards/issues/1370)）を継承する。

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["github>bamiyanapp/dev-standards"]
}
```

プリセットには、次の設定が入っている。`minimumReleaseAge`（3日）・`lockFileMaintenance`・`rebaseWhen`・`git-submodules`の有効化・stylelintのグループ化である。また、dev-standards更新（submodule・`uses:`・`self_ref`）の束ねと`self_ref`検知も入っている。第三者GitHub ActionsのSHA固定も入っている。加えて、エコシステム共通の上限固定・保留もプリセットに置く（#1832）。具体的には、semantic-releaseのv26未満・TypeScriptの7.0.0未満・serverless/oslsの4.0.0未満への保留と、Node.jsメジャー自動更新の無効化である。各保留の解除条件は、`default.json`の`packageRules`の`description`に書く。参照側固有の設定（プロダクト固有の上限固定など）は、`extends`の後に書く。後に書いた設定が優先される。

- **変更は即時かつ全体に及ぶ**: プリセットは、dev-standardsの既定ブランチの最新を読む。submoduleや`uses:`のタグ固定と違い、mainへマージした瞬間に、継承している全参照側の挙動が変わる
- **固定しない運用を推奨する**: `github>bamiyanapp/dev-standards#vX.Y.Z`と書けば固定できる。ただし、その値の更新が別途必要になる
- **`config:recommended`は、プリセット側で継承する**: 参照側の`extends`には、書かない
- **継承は、`standards-check`が警告する**: `renovate.json`の`extends`に、プリセットが無いと、警告になる（[#1370](https://github.com/bamiyanapp/dev-standards/issues/1370)）。CIは失敗しない
- **継承しない場合は、理由を書く**: `.github/renovate-preset-opt-out.json`に、`{ "reason": "理由" }`を書く。理由が空なら、無効として警告する

プリセットを使わず、設定を直接書く場合は、次の内容と同等にする。

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:recommended"],
  "git-submodules": {
    "enabled": true
  },
  "rebaseWhen": "behind-base-branch",
  "lockFileMaintenance": {
    "enabled": true,
    "schedule": ["every weekend"]
  }
}
```

`git-submodules` マネージャーは Renovate のデフォルトでは無効になっているため、明示的な有効化が必須。

`rebaseWhen: "behind-base-branch"` は、複数の Renovate PR が同一の `package-lock.json` 等へ並行して変更をかけることがある。その場合のコンフリクトを予防するための設定である。デフォルトの `rebaseWhen: "auto"` はコンフリクト検知後の受動的リベースのみである。npm workspaces構成等でロックファイルを複数パッケージ間で共有しているリポジトリでは、先にマージされた別PRの影響を受けることがある。その結果、後発PRのロックファイル差分が当たらなくなる場合がある（hanko-master-kentei#330）。mainの更新のたびに未マージPRを継続的にリベースさせることで、この種のコンフリクトの発生頻度を下げる。

`lockFileMaintenance`（[bamiyanapp/dev-standards#1094](https://github.com/bamiyanapp/dev-standards/issues/1094)）は、間接依存（推移的依存）の放置を防ぐための設定である。Renovateは基本的に直接依存の`package.json`に明記されたバージョン制約のみを更新対象とするため、間接依存は親パッケージのバージョン範囲内で解決される。親パッケージ自体の更新PRが来ない限り、間接依存側で新しいバージョンが出ていてもRenovateは通常関知しない。週次でlockfile全体を再生成するPRを作成させることで、親のバージョン範囲内で解決可能な更新を定期的に取り込む。詳細・残存する制約は[`dependency-risk-judgment-periodic-scans.md`](../dependency-risk-judgment-periodic-scans/README.md)「Renovateの提案に依存しない推移的依存のセーフティネット」を参照する。残存する制約とは、親パッケージ自体がバージョン範囲外の更新を必要とするケースは検知できない点と、それを補う`reusable-dependency-full-scan.yml`の仕組みである。


## 2. Mend Renovate GitHub App のインストール

[GitHub Marketplace の Renovate](https://github.com/apps/renovate) から GitHub App をインストールする。

- **インストール先（resource owner）**: 対象リポジトリを所有する **Organization** を選択する。個人アカウントに誤ってインストールすると、Organization 所有のリポジトリには効かない
- **Repository access**: 対象リポジトリを含む（`All repositories` または個別選択で対象を含める）
- **アクティベーションキー入力画面**: Mend の有料プラン（Enterprise 向け機能）を有効化するためのものであり、**任意入力**。無料利用（submodule 更新 PR の自動作成など）には不要なため、入力せずスキップしてよい
