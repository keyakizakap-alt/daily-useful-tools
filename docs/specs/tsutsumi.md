# つつみ帖（ご祝儀・香典の包み方ナビ）

- ステータス: 完了
- 関連: `tsutsumi/docs/requirements.md`, `tsutsumi/docs/architecture.md`

## 目的

祝儀・香典・お見舞いで、包む金額の目安・袋の選び方・書き方を1画面で確認でき、金額の縁起チェックと中袋の大字変換ができるようにする。

## スコープ

- やること: 8場面×相手ごとの目安と作法の表示、香典・法要の宗教別の表書き、金額の点検、大字・漢数字への変換、名前を入れた袋の図。
- やらないこと: 地域別の相場の網羅、お返しの計算、印刷テンプレート、データの保存・送信。

## 完了条件

- [x] `npm test` が終了コード0で終わる（`tests/tsutsumi.test.mjs` 経由で `tsutsumi/tests/*.test.mjs` を実行する）
- [x] `node tsutsumi/tests/e2e.mjs` が終了コード0で終わる
- [x] `tsutsumi/src/index.html` を開くと、8つの場面のラジオボタンが表示される
- [x] `tsutsumi/feedback/review_report.md` にレビューの指摘と対応が記録されている
- [x] `npm audit`（`tsutsumi/` で実行）が `found 0 vulnerabilities` を出力する
