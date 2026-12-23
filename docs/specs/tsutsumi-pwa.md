# つつみかた スマホアプリ化（PWA）

- ステータス: 完了
- 関連: `tsutsumi/docs/store-release.md`

## 目的

つつみかたをスマホのホーム画面に追加してアプリとして使え、電波がなくても開けるようにし、ストア申請に必要なプライバシーポリシーを用意する。

## スコープ

- やること: Web アプリマニフェスト、アイコン、Service Worker（オフライン）、インストール案内、プライバシーポリシー、ストア配布手順書。
- やらないこと: 本番デプロイ、ストアへの申請、ネイティブアプリ（Capacitor 等）の作成、assetlinks.json の公開（署名鍵が必要）。

## 完了条件

- [x] `npm test` が終了コード0で終わる（`tsutsumi/tests/pwa.test.mjs` を含む）
- [x] `tsutsumi/manifest.webmanifest` の icons が `tsutsumi/icons/icon-192.png` と `tsutsumi/icons/icon-512.png` を指し、実寸と一致する（`tsutsumi/tests/pwa.test.mjs` で検査）
- [x] `tsutsumi/sw.js` の SHELL に `tsutsumi/src/` と `tsutsumi/icons/` の全ファイルが入っている（`tsutsumi/tests/pwa.test.mjs` で検査）
- [x] `tsutsumi/privacy/index.html` が存在し、`tsutsumi/index.html` からリンクされている
- [x] `tsutsumi/docs/store-release.md` に Google Play と App Store の手順と利用者の判断事項が書かれている
