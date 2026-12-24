# つつみかた（ご祝儀・香典・お年玉の早見ナビ）

- ステータス: 完了
- 関連: `tsutsumi/docs/requirements.md` / `tsutsumi/docs/architecture.md`

## 目的

お金を包む6場面で、金額の目安・袋・表書き・お札の扱い・中袋の大字を1画面で決められるようにする。

## スコープ

- やること: 6場面の相場データと判定、金額チェック、大字変換、結果のコピー、スマホ表示。
- やらないこと: 地域別の詳細相場、宗派ごとの細かな作法、外部通信・保存。

## 完了条件

- [x] `npm test` が終了コード0で終わる（`tsutsumi/tests/*.test.mjs` を含む）
- [x] `node --test tsutsumi/tests/engine.test.mjs` で `toDaiji(30000)` が `金参萬圓也` を返すテストが通る
- [x] `tsutsumi/tests/static.test.mjs` が `innerHTML` と `eval` の不使用、CSP の `default-src 'none'` を検査して通る
- [x] `cd tsutsumi && npm audit --omit=dev` が `found 0 vulnerabilities` を出す
- [x] `tsutsumi/feedback/review_report.md` にレビュー結果と対応状況が書かれている
- [x] `tsutsumi/PR_DESCRIPTION.md` が存在する
