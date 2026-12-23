# 便利ツール集の見た目・文言・読みやすさの改善（2026-12）

- ステータス: 完了
- 関連: [astra-63.md](astra-63.md)

## 目的

紫のグラデーション、すりガラス、装飾の絵文字、英語だけの小見出しなど、用途と関係のない飾りを外し、内容が先に読める画面にする。あわせて、古くなったモデル・試験の情報を公式情報に合わせる。

## スコープ

- やること: `index.html`（一覧）、`astra-63/`、`model-atlas/`、`capm-kouro/`、`weather/`、`mail-check/`、`gcp-cert/` の見た目と文言、3D描画の負荷、試験の配点、コードの分割と整形
- やらないこと: 計算・判定の仕様変更、外部サービスとの接続の変更、重複している `gcp-cert/` の統合

## 完了条件

- [x] `npm test` が終了コード0で終わる
- [x] `npm run lint:specs` が終了コード0で終わる
- [x] `model-atlas/style.css` と `model-atlas/app.js` があり、`model-atlas/index.html` から読み込まれる
- [x] `node gcp-cert/tools/check-data.mjs` が終了コード0で終わる
- [x] `docs/specs/astra-63.md` の完了条件を満たす
