# セキュリティ検査の「既定で有効」方針（3 / 3）

## workflowの脆弱性検査の失敗モード

`enable_workflow_security_check`は、既定では警告だけを出す。
`workflow_security_check_mode: fail`にすると、重大度がHighまたはMediumの指摘があれば、失敗にする（[#1756](https://github.com/bamiyanapp/dev-standards/issues/1756)）。
導入時は`warn`で始め、指摘を直してから`fail`へ切り替える。
dev-standards自身は、`fail`で動かしている。

指摘の主な種類と、直し方は次のとおりである。

- `template-injection`: `${{ inputs.X }}`を直接書かず、`env:`へ移す。読み方は、`"${NAME}"`または`process.env.NAME`である（[#1637](https://github.com/bamiyanapp/dev-standards/issues/1637)・[#1775](https://github.com/bamiyanapp/dev-standards/issues/1775)）
- `excessive-permissions`: workflow全体の`permissions`は読み取りだけにし、書き込みとOIDCは、必要なjobにだけ付ける
- `unpinned-uses`: 第三者のactionは、コミットSHAで固定する

コマンドを受け取る入力は、`eval "${NAME}"`で実行する。
`zizmor --fix`の自動修正は、`uses: ./...`を壊すなどの不具合があるため、そのまま使わない。

## npmのインストールスクリプト

npmの依存パッケージは、インストール時に、任意のコードを実行できる（`preinstall`・`install`・`postinstall`）。
Shai-Huludのような、npm経由の感染は、この経路を使う。
`npm_ignore_scripts: true`にすると、CIの`npm ci`で、このスクリプトを実行しない（[#1757](https://github.com/bamiyanapp/dev-standards/issues/1757)）。

- 既定は`false`である。未有効は、`standards-warnings`が警告する
- 新規プロジェクトは、`true`で始める
- 既存の参照側は、`true`にして、CIが通るかを確かめる。ネイティブのビルドが要るパッケージは、失敗しうる
- `true`にすると、自分の`package.json`の`pretest`・`prebuild`等の、pre・postスクリプトも実行されない。前処理をこれらに書いている場合は、本体のスクリプトから、明示的に呼ぶ形へ直す（dev-standardsの`pretest`は、`test`から`deps:actions`を呼ぶ形に直した）
- 失敗したら、`false`へ戻す。必要なパッケージだけを、別のステップで、明示的にビルドする
- ローカルでも、`.npmrc`に`ignore-scripts=true`を書くと、同じ効果がある

dev-standardsの複合actionは、自分の依存のインストールで、スクリプトが要る場合がある。
例えば、`render-mermaid-diagrams`のpuppeteerは、ブラウザをダウンロードする。
この場合、そのactionのインストールだけ、スクリプトを実行する（[#1772](https://github.com/bamiyanapp/dev-standards/issues/1772)）。
呼び出し元のプロダクトの依存は、スクリプトを実行しない。

dev-standards自身は、`true`で動かしている。

## 新規プロジェクト

新規プロジェクトの`ci.yml`は、`self_ref`だけを書けば、検査9件が有効になる。
`npm_ignore_scripts`と`enable_cdn_fonts_check`は、最初から`true`にして始める。

```yaml
    with:
      self_ref: v2.x.y # uses:と同じバージョン
      npm_ignore_scripts: true
      enable_cdn_fonts_check: true
```

既存の参照側が新しい版を取り込むと、検査9件が有効になる。
理由つきで外していた検査は、`enable_xxx: false`を明示する。
`warn`モードの検査は、期限つきwarnの期限を書くか、`fail`へ切り替える。

導入手順は、[`reusable-workflows-reference.md`](../../../ai-ops/automerge/reusable-workflows-reference/README.md)を参照する。
`CODEOWNERS`の配置とルールセットの設定は、[`repository-security-settings.md`](../repository-security-settings/README.md)「AI設定ファイルの保護」を参照する。
今後追加するセキュリティ検査も、`CHECKS`へ登録して同じ仕組みに載せる。
