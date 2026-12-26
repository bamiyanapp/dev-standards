# GitHubリポジトリのセキュリティ設定の基準（4 / 4）

## 設定の確認

APIで読める設定と、読めない設定がある。権限に依存する。
読めない設定は、チェックリストとして扱う。
読める設定は、`consumer-ci-health`が定期的に確認し、不足を警告として出す（失敗にはしない）。
対象は、次のとおりである（[#1658](https://github.com/bamiyanapp/dev-standards/issues/1658)）。
Secret scanning・Push protection・非公開の脆弱性報告・Actionsの既定権限・Dependabot alerts・ルールセット・`SECURITY.md`の有無を見る。
必須チェックに、報告されない名前が残っていないかも見る（[`consumer-repositories.md`](../../test-quality/consumer-repositories/README.md)「必須チェック名の不一致の定期検知」）。
Dependabot alertsを意図的に無効にする場合は、参照側の`.github/security-settings-opt-out.json`へ、理由を書く。

```json
{ "dependabotAlerts": "無効にする理由" }
```

理由が空のopt-outは、無効として警告する。


## 既存の参照側

既存の参照側への展開は、各プロダクトの管理とする（[#1527](https://github.com/bamiyanapp/dev-standards/issues/1527)）。
新規リポジトリは、作成時に、上の基準を一度確かめる。
手順は、[`standard-tech-stack.md`](../../../intro/standard-tech-stack/README.md)「新規プロジェクトの立ち上げ手順」の手順1に載せている。
`CODEOWNERS`とルールセットの設定は、人が行う。`CODEOWNERS`が無いことは、`check-security-checks.js`が警告する（理由は`security-checks-opt-out.json`の`codeowners`に書く）。ルールセットの「コードオーナー必須」は、APIの権限に依存して読めないことがあるため、機械的には検知しない。設定後は、人が目で確認する（[#1761](https://github.com/bamiyanapp/dev-standards/issues/1761)）。
