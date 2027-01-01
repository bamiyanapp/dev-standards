# 自動着手の導入手順と運用（スマホで完結）（2 / 4）

## 4. 呼び出しworkflowを置く

次の4つを、`.github/workflows/`へ置く。ひな形は、[`claude-auto-pickup.md`](../claude-auto-pickup/README.md)・[`claude-pr-watch.md`](../claude-pr-watch.md)・[`claude-code-github-actions.md`](../../../intro/claude-code-github-actions/README.md)にある。

| ファイル | 役割 |
| --- | --- |
| `claude.yml` | コメントの先頭の`@claude`に、応答・実装する |
| `claude-pickup.yml` | ラベル`ready-for-auto`を付けると、着手してPRを作る |
| `claude-repick.yml` | 待機したイシューを、毎時、拾い直す |
| `claude-pr-watch.yml` | 作られたPRのCIが失敗したら、直す（2回まで）。無いと、CIの失敗は、自動で直らない |

`@vX.Y.Z`は、dev-standardsのリリースのタグである。Renovateが、更新のPRを出す。
導入PRのマージの前に、mainを取り込み、`uses:`の版を、既存のworkflowと同じにする。
`node dev-standards/scripts/check-dev-standards-refs.js`で確認できる。理由と手順は、[版を揃える手順](../../../ci-cd/cicd-security/renovate-automerge.md#新しいworkflowを足すprはマージの前に版を揃える)を参照する。
[イシューのテンプレート](../../../../.github/ISSUE_TEMPLATE/auto-pickup.md)を、参照側の`.github/ISSUE_TEMPLATE/`へコピーする（Claudeに、PRで頼む）。デフォルトブランチに入ると、[選べるようになる](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates)。書き方は、[`claude-auto-pickup-issue-writing.md`](../claude-auto-pickup-issue-writing.md)を参照する。
Claudeに検査をさせるときは、`claude.yml`・`claude-pickup.yml`・`claude-pr-watch.yml`に、次の入力を足す。

```yaml
    with:
      node_version: "26"
      setup_command: npm ci
      enable_text_lint: true
      check_tools: Bash(node --test:*)
```

`check_tools`は、許可する検査のコマンドである。許可の範囲と扱いは、[作業中の検査](../claude-auto-pickup/README.md#作業中の検査)にある。

文章の検査（textlint）は、`enable_text_lint: true`を足すだけで使える（[#2606](https://github.com/bamiyanapp/dev-standards/issues/2606)）。
共通版が、CIの`text-lint` jobと同じ版のtextlintを用意し、設定付きの実行方法をClaudeに伝える。
`devDependencies`への追加は要らない。設定の`textlint.config.cjs`と`textlint-rules/`は、CIと同じものを使う。
この入力が無い古い版に書くと、workflowがエラーになる。版を上げてから足す。

そのほかの、設定の指定が要る検査は、設定を含めたコマンドを`package.json`の`scripts`に書き、その名前で許可する。
道具だけを直接許可すると、Claudeが設定を付け忘れて、失敗することがある（[#2031](https://github.com/bamiyanapp/dev-standards/issues/2031)）。
`scripts`で呼ぶ道具は、`devDependencies`に入れておく。無いと、`npm ci`のあとも動かない。

### サブモジュールを使う参照側

dev-standardsをサブモジュールで持つ参照側では、取得の工程が要る。無いと、共通の`CLAUDE.md`とスキルが読めない（[#2093](https://github.com/bamiyanapp/dev-standards/issues/2093)）。
共通workflowの入力`submodules`（既定は`true`）が、自動で取得する。
入力が無い古い版を使う参照側では、`claude.yml`と`claude-pickup.yml`の`setup_command`の先頭で、取得する。

```yaml
      setup_command: git submodule update --init --depth 1 && npm ci
```
