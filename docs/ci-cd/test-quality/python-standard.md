# Pythonの標準

Pythonを使うプロジェクトの、道具と検査の標準である。
対象は、toio-Racing-Labの学習・シミュレーションのコードである。
版は、各製品の実行環境に揃える。
実行環境とは、Dockerfile・CIの`python-version`・`requires-python`である。
標準が示す版は、新しい製品の既定値である。現在は、Python 3.12とする。
実行環境を標準に合わせて変えることは、求めない。学習の結果や費用に影響するおそれがあるためである。

## 決めること

| 項目 | 標準 | 理由 |
|---|---|---|
| lintと整形 | ruff | 1つの道具で済み、速い |
| テスト | pytest | 既に使っている |
| カバレッジ | pytest-covで測り、閾値を置く | [カバレッジ閾値のパターン](python-coverage-threshold-pattern.md)に従う |
| 型検査 | mypyは入れない | 学習コードは型の変化が速く、維持の負担が上回る。再検討の条件は、公開APIが固まったとき |

## 設定の雛形

`pyproject.toml`に、次の設定を置く。

```toml
[tool.ruff]
target-version = "py312"
line-length = 100

[tool.ruff.lint]
select = ["E", "F", "I", "UP", "B"]

[tool.pytest.ini_options]
addopts = "--cov --cov-fail-under=70"
```

閾値は、現在の実測から2点下に置く。
実測より高い閾値は、導入の初日から赤くなるためである。

## CIで回す形

CIでは、ruffの検査と、pytestを回す。
コマンドは、次のとおりである。

```sh
ruff check .
ruff format --check .
pytest
```

参照側への導入は、参照側のイシューで進める。
導入の初回は、既存の指摘を直す変更と、設定の追加を分ける。
