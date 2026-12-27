# 共通部品の採用状況

この文書は、`node scripts/shared-adoption.js --write` で自動生成する。手で編集しない。
検出パターンは `scripts/shared-adoption.config.json`、未採用の理由は `scripts/shared-adoption-exceptions.json` にある。
対象は、走査できた公開リポジトリだけである。非公開の参照側は対象外である。
週次の workflow（`shared-adoption-scan.yml`）が、変更があれば、更新のPRを出す。

走査したリポジトリは、次の14件である。

```
karuta、camp-stock、examination、uchi-stock、kingyo、electric-chair-arena、hanko-master-kentei、shock-lab、opinion-map、bird-finder、machiasobi、suku2park、mass-controller-frontend、toio-racing-lab
```
