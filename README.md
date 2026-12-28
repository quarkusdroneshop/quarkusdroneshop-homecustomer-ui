# quarkusdroneshop-homecustomer-ui

顧客プロファイル (Customer 360) を表示する画面です。React + TypeScript (PatternFly) 製で、C サイトで動きます。
データは `quarkusdroneshop-homeoffice` の GraphQL API から取得します。参照だけで、更新はしません。

## 画面

画面は `/` の 1 つです。10 秒ごとに読み直します。

| 表示 | 内容 |
|---|---|
| 集計 | 顧客数、累計注文数、会員 (ID あり) の数、最終注文の日時 |
| 顧客一覧 | 顧客、会員ID、直近の店舗、最終注文、累計注文数。氏名・会員ID・店舗・注文ID で絞り込めます |
| 顧客分析 (行を選ぶと開く) | 購入回数、初回と直近の購入、平均購入間隔、購入額、店舗別と品目別の内訳、購入履歴 |

氏名と会員ID は、最初は `homeoffice-backend` が一部を伏せた状態で返します (`customer360(masked: true)`)。画面の「マスク表示」を切ると、伏せずに表示します (個人情報が見えます)。
累計の注文が 5 件以上の顧客には、VIP マークを付けます。
購入履歴は Customer 360 の更新履歴から復元したもので、品目と金額は注文データが取得できた注文だけに表示します。

## 構成

```
ブラウザ ─ /graphql ─▶ server.js (この画面) ─▶ homeoffice-backend ─▶ Customer 360 データプロダクト
```

- `server.js` (Express) がビルドした画面を配信し、`/graphql` を `homeoffice-backend` へ転送します。
- `/q/health` と `/q/metrics` を持ちます。

## 環境変数

| 変数名 | 使う時点 | 内容 |
|---|---|---|
| `REACT_APP_GRAPHQL_ENDPOINT` | ビルド時 | 画面が呼ぶ GraphQL の URL。`/graphql` (相対パス) にします |
| `GRAPHQL_BACKEND_URL` | 実行時 | `server.js` の転送先。既定は `http://homeoffice-backend:8080` |
| `BACKEND_URL` | 開発サーバー | `npm run start:dev` の転送先。既定は `http://localhost:9090` |
| `PORT` | 実行時 | 待ち受けるポート。既定は 8080 |

## ローカル開発

`homeoffice-backend` を `localhost:9090` で起動してから、次を実行します。画面は http://localhost:8080 です。

```bash
npm ci --legacy-peer-deps
```

```bash
REACT_APP_GRAPHQL_ENDPOINT=/graphql npm run start:dev
```

## 確認

型検査、lint、テストを続けて実行します。

```bash
npm run ci-checks
```

## ビルドとリリース

- `Dockerfile` で画面をビルドし、`server.js` で配信するイメージを作ります。
- リリースは Tekton の品質ゲートと ArgoCD で行います。手順は [argocd/README.md](argocd/README.md) と [pipeline/quarkusdroneshop-homecustomer-ui/README.md](pipeline/quarkusdroneshop-homecustomer-ui/README.md) を参照してください。
- デプロイ先の定義は `deploy/` にあります。

## 参考

- [quarkusdroneshop-documentation](https://github.com/quarkusdroneshop/quarkusdroneshop-documentation)
