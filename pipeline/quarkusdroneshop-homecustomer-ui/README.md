# quarkusdroneshop-homecustomer-ui の Pipeline

このアプリの Pipeline (Tekton) を、リポジトリの中に置いています。

- 前提: 業務ロジックは `quarkusdroneshop-homeoffice` (`homeoffice-backend`) にあります。
  このアプリは `/graphql` を `homeoffice-backend` へ転送するだけです。
  Pipeline は、`homeoffice-backend` が無いとき、動いている画面を消さずに止まります。
- 共通の Task・RBAC は、`tekton-pipelines/common-functions` に 1 か所だけあります (このリポジトリには置きません)。

## 適用

```bash
oc apply -k ../tekton-pipelines/common-functions            # 共通の Task (先に 1 回)
kustomize build pipeline/quarkusdroneshop-homecustomer-ui | oc apply -f -
```
