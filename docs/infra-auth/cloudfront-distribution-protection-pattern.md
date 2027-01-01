# CloudFrontのディストリビューションを、削除・置き換えから守る

[静的サイト配信パターン](static-hosting-pattern.md)の構成で、ディストリビューションが消えないようにする手順である。

CloudFrontのディストリビューションが消えると、`*.cloudfront.net`のURLは、取り直せない。
Googleログインの登録・ホーム画面のアイコン・共有リンクが、すべて切れる。
S3バケットだけを守っても、足りない。ディストリビューションにも、保護を付ける。
独自ドメインを取ると、この問題は根本から消える。それまでの保護である。

## 書き方

ディストリビューションに、`DeletionPolicy: Retain`と`UpdateReplacePolicy: Retain`の両方を付ける。
[DynamoDBテーブルの保護](../backend/api-data/serverless-api-hardening-checklist/README.md)と、同じ考え方である。

- `DeletionPolicy`は、スタックの削除や、テンプレートからの除外のときに、実体を残す
- `UpdateReplacePolicy`は、更新でリソースが置き換えられるときに、旧い実体を残す

```yaml
resources:
  Resources:
    SiteDistribution:
      Type: AWS::CloudFront::Distribution
      DeletionPolicy: Retain
      UpdateReplacePolicy: Retain
      Properties:
        DistributionConfig:
          # 省略
```

## 守れないもの

- **論理IDを変えると、新しいディストリビューションが作られ、URLが変わる。** 旧いものは残るが、URLは引き継がれない。論理IDは、変えない
- 置き換えのあとも、旧い実体は、残ったままになる。不要なら、手で削除する

## テストの例

2つのポリシーが付いていることを、pytestで確かめる。テンプレートのパスは、`TEMPLATES`へ並べる。

```python
import pathlib

import pytest
import yaml


class _CloudFormationLoader(yaml.SafeLoader):
    pass


# CloudFormationの短縮記法（!Ref・!Sub等）は、値を使わないため、読み捨てる
_CloudFormationLoader.add_multi_constructor("!", lambda loader, suffix, node: None)

TEMPLATES = ["infra/hosting.yml"]


def _resources(path):
    template = yaml.load(pathlib.Path(path).read_text(encoding="utf-8"), Loader=_CloudFormationLoader)
    # CloudFormationのテンプレートは"Resources"、serverless.ymlは"resources.Resources"にある
    return template.get("Resources") or template.get("resources", {}).get("Resources", {})


@pytest.mark.parametrize("path", TEMPLATES)
def test_distribution_is_retained(path):
    found = {n: r for n, r in _resources(path).items() if r.get("Type") == "AWS::CloudFront::Distribution"}
    assert found, f"{path}にディストリビューションが無い"
    for name, resource in found.items():
        assert resource.get("DeletionPolicy") == "Retain", f"{name}のDeletionPolicyがRetainではない"
        assert resource.get("UpdateReplacePolicy") == "Retain", f"{name}のUpdateReplacePolicyがRetainではない"
```

## 残ったディストリビューションの取り込み

スタックを消したあとに、ディストリビューションが残ったときは、新しいスタックへ取り込める。

- 取り込むリソースには、`DeletionPolicy`が必要である。`Retain`を付けておけば、そのまま取り込める
- 手順は、残ったディストリビューションのIDを調べる→同じ設定をテンプレートへ書く→IMPORTの変更セットを作る→内容を確認して実行する、である
- `osls`は、IMPORTに対応していない。CloudFormationの`create-change-set`を、workflowで実行する

手順と、コピー用のworkflowは、[serverless-spa-pattern](serverless-spa-pattern/README.md)の「運用: CloudFormationリソースインポート」にある。
コピー用のworkflowは、[`serverless-spa-import-data-resources.yml`](../examples/other-examples/serverless-spa-import-data-resources.yml)である。

## 実例と範囲

- 参照側のtoio（`uchi-stock/toio-Racing-Lab`）: S3バケットには`Retain`がある。ディストリビューションへの適用は、toio #678で行う
- 公開中のアプリのうち8件は、アプリごとに別の`*.cloudfront.net`を使う（2026-12-30時点）。同じ穴を持つ可能性がある
- 各参照側への展開は、この文書では求めない。取り込みは、各プロダクトが、Renovateと`dev-standards-adoption` Skillで管理する

