# やすみつなぎ（有給で連休をつなぐ計画）

- ステータス: 完了
- 関連: `yasumi/docs/requirements.md`、`yasumi/docs/architecture.md`、`yasumi/feedback/review_report.md`

## 目的

祝日・週休日・会社の休みをつないで、限られた有給で最も長く休める日を提案する静的ツールを `yasumi/` に追加する。

## スコープ

- やること: 祝日計算（2022〜2099年）、合計最大／最長連休の2方式の提案、年間カレンダー、.ics とテキストの出力、任意の端末内保存
- やらないこと: 半日・時間単位の有給、有給の付与・失効管理、地域独自の休日の自動反映、サーバー保存

## 完了条件

- [x] `npm test` が終了コード0で終わる
- [x] `yasumi/tests/holidays.test.mjs` で 2025・2026 年の祝日が内閣府の公表と一致する
- [x] `yasumi/tests/planner.test.mjs` で最適化の結果がランダムな条件 60 通りの総当たりと一致する
- [x] `cd yasumi && npm run smoke` の出力が `0 failed` で終わり、外部への通信が 0 件
- [x] `yasumi/tests/planner.test.mjs` で `2027-08-13〜2027-08-16` 形式の入力がエラーにならない
- [x] `yasumi/index.html` の CSP に `connect-src 'none'` を含む
- [x] `yasumi/feedback/review_report.md` にレビュー指摘の分類と対応が記録されている
- [x] リポジトリ直下の `index.html` に `yasumi/` へのリンクがある
