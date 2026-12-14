# Homecustomer UI

## 概要

Homecustomer UI はドローンショップの **顧客向けフロントエンド** です。
`homeoffice-ui` と同じ構成の React / Node.js アプリで、GraphQL 経由で `homeoffice-backend` に接続します。

**フレームワーク**: React / Node.js
**デプロイ先クラスター**: c-cluster

## 構成

- `server.js` が静的ファイルを配信し、`/graphql` を `GRAPHQL_BACKEND_URL` (既定: `http://homeoffice-backend:8080`) へ転送します。
- `set-endpoint.sh` が `.env` (`REACT_APP_GRAPHQL_ENDPOINT=/graphql`) を作ります。
- パイプライン: `build-and-push-quarkusdroneshop-homecustomer-ui` (`quarkusdroneshop-cicd`)
