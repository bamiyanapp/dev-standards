# 自動着手の導入手順と運用（スマホで完結）（2 / 5）

## 4. 呼び出しworkflowを置く

次の4つを、`.github/workflows/`へ置く。ひな形は、[`claude-auto-pickup.md`](../claude-auto-pickup/README.md)・[`claude-pr-watch.md`](../claude-pr-watch.md)・[`claude-code-github-actions.md`](../../../intro/claude-code-github-actions/README.md)にある。

| ファイル | 役割 |
| --- | --- |
| `claude.yml` | コメントの先頭の`@claude`に、応答・実装する |
| `claude-pickup.yml` | ラベル`ready-for-auto`を付けると、着手してPRを作る |
| `claude-repick.yml` | 待機したイシューを、毎時、拾い直す |
| `claude-pr-watch.yml` | 作られたPRのCIが失敗したら、直す（2回まで）。無いと、CIの失敗は、自動で直らない |

`@vX.Y.Z`は、dev-standardsのリリースのタグである。Renovateが、更新のPRを出す。
導入PRのマージの前に、mainを取り込み、`uses:`と`self_ref:`の版を、既存のworkflowと同じにする。
基盤の失敗が続いたら、翌月まで止める場合は、`claude-pickup.yml`と`claude-repick.yml`の`with:`に、`self_ref:`を足す（[サーキットブレーカー](../claude-auto-pickup-breaker.md)）。
`node dev-standards/scripts/check-dev-standards-refs.js`で確認できる。理由と手順は、[版を揃える手順](../../../ci-cd/cicd-security/renovate-automerge.md#新しいworkflowを足すprはマージの前に版を揃える)を参照する。
[イシューのテンプレート](../../../../.github/ISSUE_TEMPLATE/auto-pickup.md)を、参照側の`.github/ISSUE_TEMPLATE/`へコピーする（Claudeに、PRで頼む）。デフォルトブランチに入ると、[選べるようになる](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates)。書き方は、[`claude-auto-pickup-issue-writing.md`](../claude-auto-pickup-issue-writing.md)を参照する。
Claudeに検査をさせるときは、`claude.yml`と`claude-pickup.yml`に、次の入力を足す。

```yaml
    with:
      node_version: "26"
      setup_command: npm ci
      check_tools: Bash(npm run lint:text:*),Bash(node --test:*)
```

`check_tools`は、許可する検査のコマンドである。任意のシェルは、許可しない。

設定の指定が要る検査は、設定を含めたコマンドを`package.json`の`scripts`に書き、その名前で許可する。
`npx --no-install textlint`だけを許可すると、Claudeが設定を付け忘れて、失敗することがある（[#2031](https://github.com/bamiyanapp/dev-standards/issues/2031)）。
textlintの例は、次のとおりである。対象のファイルは、`ci.yml`の`text_lint_paths`とそろえる。

```json
"lint:text": "textlint --rulesdir textlint-rules --config textlint.config.cjs \"docs/*.md\" README.md"
```

この例では、`textlint`と`textlint-rule-preset-ja-technical-writing`を、`devDependencies`に入れておく。無いと、`npm ci`のあとも動かない。


### サブモジュールを使う参照側

dev-standardsをサブモジュールで持つ参照側では、取得の工程が要る。無いと、共通の`CLAUDE.md`とスキルが読めない（[#2093](https://github.com/bamiyanapp/dev-standards/issues/2093)）。
今の共通workflowは、サブモジュールを取得しない。`claude.yml`と`claude-pickup.yml`の`setup_command`の先頭で、取得する。

```yaml
      setup_command: git submodule update --init --depth 1 && npm ci
```

#2093のパッチが適用され、リリースされると、入力`submodules`（既定は`true`）が、自動で取得する。その版へ更新したあとは、上の取得は要らない。
