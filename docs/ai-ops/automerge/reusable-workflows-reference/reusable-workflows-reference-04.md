# reusable workflow 導入・入力リファレンス（4 / 23）

## `self_ref`入力をRenovateの更新対象へ加える（参照側リポジトリのrenovate.json）

`self_ref`は各`reusable-*.yml`呼び出しの`with:`ブロックに書く、`uses:`行と同じdev-standardsバージョンを渡すプレーンな文字列入力である。Renovateの`github-actions`マネージャーは`uses:`行のみを依存として追跡し、`self_ref:`はテキストとしか認識しない。そのため、Renovateが`uses:`を自動更新するたびに`self_ref:`だけが古いまま取り残される。この事故は構造的に再発する（karuta#1924・#2001・#2040で3回発生、issue #1316）。

共有プリセット（`default.json`）が、この検知と束ね方を担う（issue #1674）。プリセットを継承していれば、参照側で書く必要はない。継承しない場合は、以下の`customManagers`を`renovate.json`へ追加する。

```jsonc
{
  "customManagers": [
    {
      "customType": "regex",
      "description": "self_refはuses:行と同じdev-standardsバージョンを指すべきだが、Renovateのgithub-actionsマネージャーはプレーンな文字列入力であるself_ref:を検知しない。正規表現で明示的に検知対象へ加える",
      "managerFilePatterns": ["/^\\.github/workflows/.*\\.yml$/"],
      "matchStrings": ["self_ref: v(?<currentValue>[\\d.]+)"],
      "depNameTemplate": "bamiyanapp/dev-standards",
      "datasourceTemplate": "github-tags",
      "extractVersionTemplate": "^v(?<version>.*)$"
    }
  ]
}
```

`managerFilePatterns`の正規表現は、`/`で囲む。囲まない文字列はglobとして扱われ、何にも一致せず、検知されない（issue #1522）。導入後は、Dependency Dashboardの「Detected Dependencies」にregexマネージャーの欄が出ることを確認する。出ていなければ書式を疑う（issue #1675）。`enable_standards_check`でも、囲まない正規表現らしい書式は警告する。

束ねるルールは、`matchManagers`と`matchDepNames`で指定する。前者は3つのマネージャー、後者は`dev-standards`と`bamiyanapp/dev-standards`である。`matchDatasources`へマネージャー名を書くと一度も一致しない。検証は、変更前後の設定を別ディレクトリに置き、`renovate --platform=local --dry-run=lookup`でブランチ名を比べる。

このグループ化は任意の予防策ではなく、そろわない更新が必ず失敗するための標準である。ずれたときは、`enable_standards_check: true`のstandards-checkジョブが検知して失敗する（issue #1459）。

- 検証対象は、呼び出し元の`.github/workflows/`全体である。
- `uses:`の`reusable-*.yml@<ref>`と`self_ref:`が、1種類のバージョンに揃っているかを見る。
- コメント行の記述は無視する。
- 失敗時のメッセージには、ファイル名・種別（`uses`・`self_ref`）・各バージョンが出る。
- 実行するスクリプトは`dev-standards/scripts/check-dev-standards-refs.js`である。標準モジュールだけで動くため、参照側にactionlintの依存は要らない。
