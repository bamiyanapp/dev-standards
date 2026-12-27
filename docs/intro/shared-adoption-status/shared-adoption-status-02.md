# 共通部品の採用状況（2 / 3）

## 部品ごとの採用状況（前半）

| 部品 | 採用 | 未採用（理由） |
|---|---|---|
| APIクライアント (apiClient) | 1件: karuta | camp-stock（理由なし・個別実装あり）、examination（理由なし・個別実装あり）、uchi-stock（理由なし・個別実装あり）、kingyo（理由なし・個別実装あり）、electric-chair-arena（理由なし・個別実装あり）、hanko-master-kentei（理由なし）、shock-lab（理由なし）、opinion-map（理由なし・個別実装あり）、bird-finder（理由なし・個別実装あり）、machiasobi（理由なし・個別実装あり）、suku2park（WordPress配布のため対象外・個別実装あり）、mass-controller-frontend（理由なし・個別実装あり）、toio-racing-lab（理由なし・個別実装あり） |
| Lambda応答 (httpResponse) | 3件: karuta、examination、bird-finder | camp-stock（理由なし）、uchi-stock（理由なし）、kingyo（理由なし）、electric-chair-arena（理由なし）、hanko-master-kentei（理由なし）、shock-lab（理由なし）、opinion-map（理由なし）、machiasobi（理由なし）、suku2park（理由なし）、mass-controller-frontend（理由なし）、toio-racing-lab（理由なし） |
| 入力検証 (validation) | 0件: なし | karuta（理由なし）、camp-stock（理由なし）、examination（理由なし）、uchi-stock（理由なし）、kingyo（理由なし）、electric-chair-arena（理由なし）、hanko-master-kentei（理由なし）、shock-lab（理由なし）、opinion-map（理由なし）、bird-finder（理由なし）、machiasobi（理由なし）、suku2park（理由なし）、mass-controller-frontend（理由なし）、toio-racing-lab（理由なし） |
| DynamoDBページング (dynamoPagination) | 2件: karuta、camp-stock | examination（理由なし・個別実装あり）、uchi-stock（理由なし・個別実装あり）、kingyo（理由なし）、electric-chair-arena（理由なし・個別実装あり）、hanko-master-kentei（理由なし）、shock-lab（理由なし）、opinion-map（理由なし・個別実装あり）、bird-finder（理由なし・個別実装あり）、machiasobi（理由なし・個別実装あり）、suku2park（理由なし）、mass-controller-frontend（理由なし）、toio-racing-lab（理由なし） |
| 回数上限 (dailyRateLimit) | 4件: karuta、examination、electric-chair-arena、bird-finder | camp-stock（理由なし）、uchi-stock（理由なし）、kingyo（理由なし）、hanko-master-kentei（理由なし）、shock-lab（理由なし）、opinion-map（理由なし）、machiasobi（理由なし）、suku2park（理由なし）、mass-controller-frontend（理由なし）、toio-racing-lab（理由なし） |
| 通知 (NotificationProvider) | 1件: karuta | camp-stock（理由なし）、examination（理由なし）、uchi-stock（理由なし）、kingyo（理由なし）、electric-chair-arena（理由なし）、hanko-master-kentei（理由なし）、shock-lab（理由なし）、opinion-map（理由なし）、bird-finder（理由なし）、machiasobi（理由なし・個別実装あり）、suku2park（理由なし）、mass-controller-frontend（理由なし）、toio-racing-lab（理由なし） |
