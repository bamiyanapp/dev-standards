# 共通部品の採用状況

この文書は、`node scripts/shared-adoption.js --write` で自動生成する。手で編集しない。
検出パターンは `scripts/shared-adoption.config.json`、未採用の理由は `scripts/shared-adoption-exceptions.json` にある。
対象は、走査できた公開リポジトリだけである。非公開の参照側は対象外である。
週次の workflow（`shared-adoption-scan.yml`）が、変更があれば、更新のPRを出す。

走査したリポジトリは、次の13件である。

```
Camp-Stock、Electric-Chair-Arena、Mass_Controller_frontend、bird-finder、examination、hanko-master-kentei、karuta、kingyo、machiasobi、opinion-map、shock-lab、suku2park、uchi-stock
```

## 部品ごとの採用状況（前半）

| 部品 | 採用 | 未採用（理由） |
|---|---|---|
| APIクライアント (apiClient) | 1件: karuta | Camp-Stock（理由なし・個別実装あり）、Electric-Chair-Arena（理由なし・個別実装あり）、Mass_Controller_frontend（理由なし・個別実装あり）、bird-finder（理由なし・個別実装あり）、examination（理由なし・個別実装あり）、hanko-master-kentei（理由なし）、kingyo（理由なし・個別実装あり）、machiasobi（理由なし・個別実装あり）、opinion-map（理由なし・個別実装あり）、shock-lab（理由なし）、suku2park（WordPress配布のため対象外・個別実装あり）、uchi-stock（理由なし・個別実装あり） |
| Lambda応答 (httpResponse) | 3件: bird-finder、examination、karuta | Camp-Stock（理由なし）、Electric-Chair-Arena（理由なし）、Mass_Controller_frontend（理由なし）、hanko-master-kentei（理由なし）、kingyo（理由なし）、machiasobi（理由なし）、opinion-map（理由なし）、shock-lab（理由なし）、suku2park（理由なし）、uchi-stock（理由なし） |
| 入力検証 (validation) | 0件: なし | Camp-Stock（理由なし）、Electric-Chair-Arena（理由なし）、Mass_Controller_frontend（理由なし）、bird-finder（理由なし）、examination（理由なし）、hanko-master-kentei（理由なし）、karuta（理由なし）、kingyo（理由なし）、machiasobi（理由なし）、opinion-map（理由なし）、shock-lab（理由なし）、suku2park（理由なし）、uchi-stock（理由なし） |
| DynamoDBページング (dynamoPagination) | 1件: karuta | Camp-Stock（理由なし）、Electric-Chair-Arena（理由なし）、Mass_Controller_frontend（理由なし）、bird-finder（理由なし・個別実装あり）、examination（理由なし・個別実装あり）、hanko-master-kentei（理由なし）、kingyo（理由なし）、machiasobi（理由なし・個別実装あり）、opinion-map（理由なし・個別実装あり）、shock-lab（理由なし）、suku2park（理由なし）、uchi-stock（理由なし・個別実装あり） |
| 回数上限 (dailyRateLimit) | 3件: bird-finder、examination、karuta | Camp-Stock（理由なし）、Electric-Chair-Arena（理由なし）、Mass_Controller_frontend（理由なし）、hanko-master-kentei（理由なし）、kingyo（理由なし）、machiasobi（理由なし）、opinion-map（理由なし）、shock-lab（理由なし）、suku2park（理由なし）、uchi-stock（理由なし） |
| 通知 (NotificationProvider) | 1件: karuta | Camp-Stock（理由なし）、Electric-Chair-Arena（理由なし）、Mass_Controller_frontend（理由なし）、bird-finder（理由なし）、examination（理由なし）、hanko-master-kentei（理由なし）、kingyo（理由なし）、machiasobi（理由なし・個別実装あり）、opinion-map（理由なし）、shock-lab（理由なし）、suku2park（理由なし）、uchi-stock（理由なし・個別実装あり） |

## 部品ごとの採用状況（後半）

| 部品 | 採用 | 未採用（理由） |
|---|---|---|
| 確認ダイアログ (ConfirmDialog) | 1件: karuta | Camp-Stock（理由なし）、Electric-Chair-Arena（理由なし・個別実装あり）、Mass_Controller_frontend（理由なし）、bird-finder（理由なし）、examination（理由なし・個別実装あり）、hanko-master-kentei（理由なし）、kingyo（理由なし）、machiasobi（理由なし）、opinion-map（理由なし・個別実装あり）、shock-lab（理由なし）、suku2park（理由なし）、uchi-stock（理由なし・個別実装あり） |
| ストレージhook (useLocalStorageState) | 1件: karuta | Camp-Stock（理由なし）、Electric-Chair-Arena（理由なし・個別実装あり）、Mass_Controller_frontend（理由なし）、bird-finder（理由なし・個別実装あり）、examination（理由なし）、hanko-master-kentei（理由なし・個別実装あり）、kingyo（理由なし）、machiasobi（理由なし・個別実装あり）、opinion-map（理由なし・個別実装あり）、shock-lab（理由なし）、suku2park（理由なし）、uchi-stock（理由なし） |
| 共有ボタン (ShareButton) | 7件: Camp-Stock、Electric-Chair-Arena、examination、karuta、kingyo、shock-lab、uchi-stock | Mass_Controller_frontend（理由なし）、bird-finder（理由なし）、hanko-master-kentei（理由なし）、machiasobi（理由なし・個別実装あり）、opinion-map（理由なし）、suku2park（理由なし） |
| 他のアプリ (OtherApps) | 0件: なし | Camp-Stock（理由なし）、Electric-Chair-Arena（理由なし）、Mass_Controller_frontend（理由なし）、bird-finder（理由なし）、examination（理由なし）、hanko-master-kentei（理由なし）、karuta（理由なし）、kingyo（理由なし）、machiasobi（理由なし）、opinion-map（理由なし）、shock-lab（理由なし）、suku2park（理由なし）、uchi-stock（理由なし） |
| 音声認識 (useSpeechRecognition) | 2件: examination、opinion-map | Camp-Stock（理由なし）、Electric-Chair-Arena（理由なし）、Mass_Controller_frontend（理由なし）、bird-finder（理由なし）、hanko-master-kentei（理由なし）、karuta（理由なし）、kingyo（理由なし）、machiasobi（理由なし・個別実装あり）、shock-lab（理由なし）、suku2park（理由なし）、uchi-stock（理由なし） |
| 更新通知 (UpdateNotifier) | 8件: Camp-Stock、bird-finder、examination、hanko-master-kentei、kingyo、opinion-map、shock-lab、uchi-stock | Electric-Chair-Arena（理由なし）、Mass_Controller_frontend（理由なし）、karuta（理由なし）、machiasobi（理由なし）、suku2park（理由なし） |
