# Pythonのカバレッジ閾値パターン

`reusable-ci.yml`の`coverage_threshold`は、JS向けである。vitest等が出力するjson-summary（`coverage/coverage-summary.json`）だけを読む。Pythonのテストには使えない（issue #1934）。

Pythonでは、`pytest-cov`の`--cov-fail-under`で判定する。カバレッジが値を下回ると、pytest自体が失敗し、CIも失敗する。

## 書き方

参照側のCIに、次の1ステップを置く。`<パッケージ>`は計測対象のディレクトリ名、`<値>`は閾値（%）である。`pytest-cov`は、開発用の依存に加えておく。

```yaml
- name: Pythonのテストとカバレッジ閾値を確認する
  run: |
    python3 -m pip install -r requirements.txt
    python3 -m pytest --cov=<パッケージ> --cov-report=term-missing --cov-fail-under=<値>
```

目標値と、段階的に上げる進め方は、JSと同じである（[`reusable-workflows-reference.md`](../../ai-ops/automerge/reusable-workflows-reference/README.md)「カバレッジ閾値」参照）。

## 置き場所

2通りある。

- **`package.json`の`test`から呼ぶ（推奨）**: `packages`にそのディレクトリを加えると、`package-test` jobが`npm test`として実行する。失敗すると、自動マージも止まる
- **参照側の独自のjobに置く**: `reusable-ci.yml`の`merge` jobは、外側のjobを待たない。`reusable-ci.yml`を呼ぶjobに`needs: <独自のjob名>`を書き、失敗時に自動マージへ進まないようにする

## 実例（toio-Racing-Lab）

`package.json`の`test`から呼ぶ構成である。コードは`toio_racer/`、テストは`tests/`にある。ルートの`package.json`の`test`を、次のように書いている（pipのオプションは一部省略）。

```json
{
  "scripts": {
    "test": "python3 -m pip install -q -r requirements.txt && python3 -m pytest -q --cov=toio_racer --cov-report=term-missing:skip-covered --cov-fail-under=85"
  }
}
```

参照側の`ci.yml`では、ルート（Python）と`frontend`（JS）を並べる。

```yaml
with:
  self_ref: v1.0.0 # uses:のrefと同じ値にする
  packages: '[{"dir":"."},{"dir":"frontend","coverage_threshold":80}]'
```

## 注意点

- `package-test` jobは`npm ci`を実行する。Pythonだけのディレクトリにも、`package.json`と`package-lock.json`が要る
- Pythonの要素（上の例の`"."`）には、`coverage_threshold`を書かない
- トップレベルの`coverage_threshold`も指定しない。Pythonの要素にも適用され、json-summaryが無いため判定できない。JSの要素ごとに指定する
