# kijitsu（きじつナビ — 支払期日と営業日の計算）

- ステータス: 完了
- 関連: `kijitsu/docs/requirements.md`、`kijitsu/docs/architecture.md`

## 目的

締め日・支払サイト・土日祝・銀行の年末年始から支払期日と「受領日から何日目か」を出し、営業日計算と祝日一覧も通信なしで使えるようにする。

## スコープ

- やること: 祝日計算（2020〜2099年）、営業日の加算と日数、支払期日と60日の目安、.ics 保存、条件の端末内保存
- やらないこと: 取引先・金額の管理、法的な適否の判定、海外・地方の休日

## 完了条件

- [x] `npm test` が終了コード0で終わる
- [x] `node --test kijitsu/tests/engine.test.mjs` で 2025〜2027 年の祝日が公表値と一致する
- [x] `node kijitsu/tests/smoke.mjs` が終了コード0で終わる（390px と 1280px の両方）
- [x] `kijitsu/index.html` の CSP に `connect-src 'none'` を含む
- [x] `kijitsu/src/app.js` に `innerHTML` を含まない
- [x] `kijitsu/feedback/review_report.md` と `kijitsu/PR_DESCRIPTION.md` が存在する
