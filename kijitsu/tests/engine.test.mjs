// きじつナビ: 計算エンジン（kijitsu/src/engine.js）のテスト。
// assert のメッセージには「何が起きたか」と「直し方」を書く。
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const K = require("../src/engine.js");
const D = (s) => {
  const d = K.parseDate(s);
  assert.notEqual(d, null, `テスト用の日付 ${s} が読めない。直し方: parseDate の正規表現と範囲（MIN_YEAR/MAX_YEAR）を確認する`);
  return d;
};
const iso = (day) => K.formatISO(day);
const BANK = { calendar: "bank" };

/* ---------- 祝日 ---------- */

// 内閣府が公表している祝日（2025〜2027年）と一致すること
const EXPECTED = {
  2025: "01-01 01-13 02-11 02-23 02-24 03-20 04-29 05-03 05-04 05-05 05-06 07-21 08-11 09-15 09-23 10-13 11-03 11-23 11-24",
  2026: "01-01 01-12 02-11 02-23 03-20 04-29 05-03 05-04 05-05 05-06 07-20 08-11 09-21 09-22 09-23 10-12 11-03 11-23",
  2027: "01-01 01-11 02-11 02-23 03-21 03-22 04-29 05-03 05-04 05-05 07-19 08-11 09-20 09-23 10-11 11-03 11-23",
};
for (const [y, list] of Object.entries(EXPECTED)) {
  test(`${y}年の祝日が公表値と一致する`, () => {
    const got = K.listHolidays(Number(y)).map((h) => h.iso.slice(5)).join(" ");
    assert.equal(got, list, `${y}年の祝日がずれている。直し方: holidaysOfYear のハッピーマンデー・振替休日・国民の休日の規則を確認する`);
  });
}

test("2020・2021年のオリンピック特例の祝日移動を反映する", () => {
  assert.equal(K.holidayName(D("2020-07-24")), "スポーツの日", "2020年のスポーツの日が7/24になっていない。直し方: holidaysOfYear の 2020 年の分岐を確認する");
  assert.equal(K.holidayName(D("2021-08-09")), "振替休日", "2021/8/8(日)の山の日の振替休日がない。直し方: 振替休日の処理を確認する");
  assert.equal(K.holidayName(D("2021-10-11")), null, "2021年10月の第2月曜を祝日にしている。直し方: 2021年はスポーツの日を 7/23 に移す");
});

test("2026年の振替休日・国民の休日に名前が付く", () => {
  assert.equal(K.holidayName(D("2026-05-06")), "振替休日", "憲法記念日(日)の振替が 5/6 にない。直し方: 振替休日は『祝日でない最も近い日』まで進める");
  assert.equal(K.holidayName(D("2026-09-22")), "国民の休日", "敬老の日と秋分の日に挟まれた 9/22 が休日になっていない。直し方: 国民の休日の処理を確認する");
});

test("春分・秋分の近似式が2030年の予測値を返す", () => {
  assert.equal(K.vernalEquinoxDay(2030), 20, "2030年の春分日が20日でない。直し方: 近似式の係数を確認する");
  assert.equal(K.autumnalEquinoxDay(2030), 23, "2030年の秋分日が23日でない。直し方: 近似式の係数を確認する");
});

test("範囲外の年は祝日一覧を返さない", () => {
  assert.equal(K.listHolidays(2019), null, "2019年の一覧を返している。直し方: MIN_YEAR 未満は null を返す");
  assert.equal(K.listHolidays(2100), null, "2100年の一覧を返している。直し方: MAX_YEAR 超は null を返す");
});

/* ---------- 日付の読み取り ---------- */

test("存在しない日付・形式違い・範囲外は null になる", () => {
  for (const bad of ["2026-02-29", "2026-13-01", "2026/12/01", "", "abc", "2019-12-31", "2100-01-01", null, 20260101]) {
    assert.equal(K.parseDate(bad), null, `${String(bad)} を日付として受け付けた。直し方: parseDate で形式と実在と範囲を検査する`);
  }
  assert.equal(iso(D("2028-02-29")), "2028-02-29", "うるう日が読めない。直し方: daysInMonth を確認する");
});

/* ---------- 休業日・営業日 ---------- */

test("銀行は12/31〜1/3が休業、土日祝のみの設定では営業日", () => {
  assert.equal(K.closedReason(D("2026-12-31"), BANK), "銀行休業日（年末年始）", "銀行の大晦日が営業日になっている。直し方: closedReason の calendar==='bank' の条件を確認する");
  assert.equal(K.isBusinessDay(D("2026-12-31"), { calendar: "company" }), true, "土日祝のみの設定で 12/31(木) を休みにしている。直し方: 年末年始は bank か yearEndHoliday のときだけ休みにする");
  assert.equal(K.isBusinessDay(D("2026-12-29"), { calendar: "company", yearEndHoliday: true }), false, "年末年始休業の 12/29 が営業日になっている。直し方: yearEndHoliday の範囲を 12/29〜1/3 にする");
});

test("会社独自の休業日を休みとして扱う", () => {
  const { holidays, errors } = K.parseExtraHolidays("2026-12-28 納会\n\n# メモ\n2026/8/13\n2026-02-30\nだめな行");
  assert.deepEqual(errors, [5, 6], "読めない行番号がずれている。直し方: parseExtraHolidays の行番号は1始まり、空行と#行は飛ばす");
  assert.equal(holidays[D("2026-12-28")], "納会", "休業日の名前が取れていない。直し方: 日付の後ろの文字列を名前にする");
  assert.equal(holidays[D("2026-08-13")], "会社の休業日", "名前なしの休業日に既定名が付かない。直し方: 既定名『会社の休業日』を入れる");
  assert.equal(K.closedReason(D("2026-12-28"), { calendar: "bank", extraHolidays: holidays }), "納会", "独自休業日が反映されない。直し方: closedReason で extraHolidays を最初に見る");
});

test("営業日の加算: 年末をまたぐ・金曜から・さかのぼり", () => {
  assert.equal(iso(K.addBusinessDays(D("2026-12-28"), 3, BANK)), "2027-01-04", "銀行の年末年始をまたぐ3営業日後がずれる。直し方: addBusinessDays と closedReason を確認する");
  assert.equal(iso(K.addBusinessDays(D("2026-12-11"), 1, BANK)), "2026-12-14", "金曜の1営業日後が月曜にならない。直し方: 開始日は数えず翌日から数える");
  assert.equal(iso(K.addBusinessDays(D("2026-05-07"), -1, BANK)), "2026-05-01", "連休明けの1営業日前が 5/1 にならない。直し方: 負の数は前にさかのぼる");
  assert.equal(iso(K.addBusinessDays(D("2026-12-13"), 0, BANK)), "2026-12-13", "0営業日で日付が動いた。直し方: n=0 は開始日を返す");
});

test("営業日数の上限・不正値はエラーになる", () => {
  assert.throws(() => K.addBusinessDays(D("2026-01-01"), 1000, BANK), RangeError, "1000営業日を受け付けた。直し方: MAX_BUSINESS_DAYS で上限を検査する");
  assert.throws(() => K.addBusinessDays(D("2026-01-01"), 1.5, BANK), RangeError, "小数を受け付けた。直し方: Number.isInteger で検査する");
  assert.throws(() => K.addBusinessDays(D("2099-12-30"), 5, BANK), RangeError, "2100年に入る計算がエラーにならない。直し方: assertInRange を呼ぶ");
});

test("全日を休業日にしても無限ループにならない", () => {
  const all = {};
  for (let d = D("2026-01-01"); d <= D("2036-12-31"); d++) all[d] = "休み";
  assert.throws(() => K.addBusinessDays(D("2026-01-01"), 1, { extraHolidays: all }), RangeError, "営業日がない設定で止まらない。直し方: MAX_SCAN_DAYS で打ち切る");
});

test("2つの日付の間の営業日数", () => {
  const c = K.countBetween(D("2026-12-25"), D("2027-01-08"), BANK);
  assert.deepEqual(c, { calendarDays: 14, businessDays: 8, closedDays: 6 }, "年末年始をまたぐ営業日数がずれる。直し方: 開始日を含めず終了日を含めて数える");
  assert.throws(() => K.countBetween(D("2026-12-25"), D("2026-12-24"), BANK), RangeError, "逆順の期間がエラーにならない。直し方: to < from を検査する");
});

/* ---------- 支払期日 ---------- */

const due = (receipt, closingDay, payMonthOffset, payDay, adjust = "before") =>
  K.computeDueDate({ receipt: D(receipt), closingDay, payMonthOffset, payDay, adjust, opts: BANK });

test("月末締め翌月末払い（月末が平日）", () => {
  const r = due("2026-03-31", "end", 1, "end");
  assert.equal(iso(r.closing), "2026-03-31", "締め日がずれる。直し方: 受領日当日が締め日ならその日を締め日にする");
  assert.equal(iso(r.due), "2026-04-30", "支払期日がずれる。直し方: 締め月+offset の月末を求める");
  assert.equal(r.elapsedDays, 31, "経過日数がずれる。直し方: 受領日を1日目として数える（due - receipt + 1）");
  assert.equal(r.withinLimit, true, "60日以内を超過と判定した。直し方: limitDay = receipt + 59 と比べる");
});

test("支払日が休日なら前倒し・後ろ倒し・そのまま", () => {
  // 2027年1月31日は日曜日
  const before = due("2026-12-15", "end", 1, "end", "before");
  const after = due("2026-12-15", "end", 1, "end", "after");
  const none = due("2026-12-15", "end", 1, "end", "none");
  assert.equal(iso(before.due), "2027-01-29", "前倒しで金曜にならない。直し方: adjustToBusinessDay の before を確認する");
  assert.equal(iso(after.due), "2027-02-01", "後ろ倒しで月曜にならない。直し方: adjustToBusinessDay の after を確認する");
  assert.equal(iso(none.due), "2027-01-31", "ずらさない設定で日付が動いた。直し方: mode==='none' はそのまま返す");
  assert.equal(before.adjustedReason, "日曜日", "ずらした理由が出ない。直し方: due !== nominal のとき closedReason を入れる");
});

test("年末の支払日は銀行の年末年始を避ける", () => {
  // 11月末締め翌月末払い → 12/31 は銀行休業 → 前倒しで 12/30
  const r = due("2026-11-10", "end", 1, "end", "before");
  assert.equal(iso(r.due), "2026-12-30", "12/31払いが前倒しされない。直し方: 銀行カレンダーで 12/31 を休業にする");
});

test("20日締め翌月10日払い: 締め日の後に受領すると翌月の締めになる", () => {
  const r = due("2026-06-21", 20, 1, 10);
  assert.equal(iso(r.closing), "2026-07-20", "締め日が翌月にならない。直し方: 受領日より前の締め日は翌月に送る");
  assert.equal(iso(r.due), "2026-08-10", "支払期日がずれる。直し方: 締め月の翌月10日を求める");
});

test("31日締めは小の月では月末として扱う", () => {
  const r = due("2026-02-10", 31, 1, 31);
  assert.equal(iso(r.closing), "2026-02-28", "2月の31日締めが月末にならない。直し方: resolveDayOfMonth で月末に丸める");
  assert.equal(iso(r.nominal), "2026-03-31", "支払日の31日がずれる。直し方: resolveDayOfMonth を支払日にも使う");
});

test("60日を超える条件を検出する", () => {
  const r = due("2026-04-01", "end", 2, "end");
  assert.equal(r.withinLimit, false, "月末締め翌々月末払いを60日以内と判定した。直し方: withinLimit の比較を確認する");
  assert.ok(r.elapsedDays > 60, `経過日数 ${r.elapsedDays} が60以下。直し方: elapsedDays の計算を確認する`);
  assert.equal(iso(r.limitDay), "2026-05-30", "受領日から60日目がずれる。直し方: limitDay = receipt + 59");
});

test("1年間の最悪ケース: 月末締め翌月末払いは大の月をまたぐと60日を超える日がある", () => {
  const w = K.worstCaseOfYear(2026, { closingDay: "end", payMonthOffset: 1, payDay: "end", adjust: "before", opts: BANK });
  assert.equal(w.checked, 365, "365日すべてを調べていない。直し方: worstCaseOfYear のループ範囲を確認する");
  assert.ok(w.worstElapsed >= 61 && w.worstElapsed <= 62, `最悪日数 ${w.worstElapsed} が想定（61〜62日）と違う。直し方: 受領日を1日目として数えているか確認する`);
  assert.ok(w.exceedCount > 0, "60日超の受領日がないと判定した。直し方: withinLimit の判定を確認する");
  const safe = K.worstCaseOfYear(2026, { closingDay: 20, payMonthOffset: 1, payDay: 10, adjust: "before", opts: BANK });
  assert.equal(safe.exceedCount, 0, "20日締め翌月10日払いで60日超ありと判定した。直し方: closing の求め方を確認する");
});

test("支払日が締め日より前になる条件や不正な入力はエラー", () => {
  assert.throws(() => due("2026-06-01", 20, 0, 10), RangeError, "20日締め当月10日払いを受け付けた。直し方: nominal < closing を検査する");
  assert.throws(() => due("2026-06-01", 0, 1, 10), RangeError, "締め日0を受け付けた。直し方: validDayOfMonth で 1〜31 か 'end' に限る");
  assert.throws(() => due("2026-06-01", "end", 4, 10), RangeError, "4か月後を受け付けた。直し方: payMonthOffset は 0〜3");
  assert.throws(() => K.computeDueDate({ receipt: null, closingDay: "end", payMonthOffset: 1, payDay: "end" }), TypeError, "受領日なしを受け付けた。直し方: receipt の型を検査する");
});

/* ---------- .ics ---------- */

test(".ics は終日予定で、特殊文字をエスケープする", () => {
  const ics = K.buildIcs(D("2027-01-29"), "支払期日, A社; 請求\\", "1行目\n2行目", "20261214T000000Z", "uid-1@x");
  assert.match(ics, /DTSTART;VALUE=DATE:20270129\r\n/, "開始日がずれる。直し方: buildIcs の DTSTART を確認する");
  assert.match(ics, /DTEND;VALUE=DATE:20270130\r\n/, "終了日が翌日になっていない。直し方: 終日予定の DTEND は翌日");
  assert.match(ics, /SUMMARY:支払期日\\, A社\\; 請求\\\\\r\n/, "カンマ・セミコロン・バックスラッシュがエスケープされない。直し方: icsEscape を確認する");
  assert.match(ics, /DESCRIPTION:1行目\\n2行目\r\n/, "改行がエスケープされない。直し方: icsEscape で改行を \\n にする");
  assert.ok(!/\r\n\r\nBEGIN/.test(ics) && ics.startsWith("BEGIN:VCALENDAR\r\n"), "ファイルの形式が崩れている。直し方: 行区切りを CRLF にする");
});

/* ---------- レビュー指摘の回帰テスト（feedback/review_report.md） ---------- */

test("受領後2か月の満了日（民法143条の考え方）", () => {
  assert.equal(iso(K.twoMonthsEnd(D("2026-07-01"))), "2026-08-31", "7/1受領の2か月満了が 8/31 でない。直し方: 2か月後の同日の前日にする");
  assert.equal(iso(K.twoMonthsEnd(D("2026-12-31"))), "2027-02-28", "12/31受領の2か月満了が2月末でない。直し方: 同日がない月は月末にする");
  assert.equal(iso(K.twoMonthsEnd(D("2027-12-30"))), "2028-02-29", "うるう年の2月末に丸めていない。直し方: daysInMonth で判定する");
});

test("60日の判定は3段階（60日以内・2か月以内・超過）", () => {
  assert.equal(due("2026-03-31", "end", 1, "end").limitLevel, "ok", "31日目を ok にしていない。直し方: limitLevel の条件を確認する");
  const m = due("2026-07-01", "end", 1, "end");
  assert.equal(m.elapsedDays, 62, "7/1受領・翌月末払いが62日目でない。直し方: elapsedDays を確認する");
  assert.equal(m.limitLevel, "monthly", "月末締め翌月末払いを『超過』と断定している。直し方: twoMonthDay 以内は monthly にする");
  assert.equal(due("2026-04-01", "end", 2, "end").limitLevel, "over", "翌々月末払いを超過と判定しない。直し方: twoMonthDay を超えたら over");
  const w = K.worstCaseOfYear(2026, { closingDay: "end", payMonthOffset: 1, payDay: "end", adjust: "before", opts: BANK });
  assert.equal(w.overTwoMonthsCount, 0, "月末締め翌月末払い（前倒し）に2か月超の受領日がある。直し方: twoMonthsEnd を確認する");
});

test("前倒しで受領日より前になった支払日を検出する", () => {
  // 2026-05-31 は日曜。月末締め当月末払い・前倒し → 5/29(金)
  const r = due("2026-05-31", "end", 0, "end", "before");
  assert.equal(r.beforeReceipt, true, "受領日より前の支払日を検出しない。直し方: due < receipt を beforeReceipt に入れる");
  assert.equal(due("2026-05-31", "end", 0, "end", "after").beforeReceipt, false, "後ろ倒しで誤検出した。直し方: beforeReceipt の比較を確認する");
});

test("休業日の行は日付の直後に空白か行末が必要", () => {
  const { errors } = K.parseExtraHolidays("2026-12-28abc\n2026-12-281\n2026-12-28\n2026-12-29　年末");
  assert.deepEqual(errors, [1, 2], "日付の後ろに文字が続く行を受け付けた。直し方: 正規表現の末尾を (?:\\s+...|$) にする");
});

test("最悪ケースの集計は2100年にかかる受領日を除外して続ける", () => {
  const w = K.worstCaseOfYear(2099, { closingDay: "end", payMonthOffset: 1, payDay: "end", adjust: "before", opts: BANK });
  assert.ok(w.checked > 300 && w.checked < 365, `2099年の集計件数 ${w.checked} がおかしい。直し方: 範囲外の RangeError だけを飛ばす`);
});

test(".ics は単独の CR もエスケープし、75オクテットで折り返す", () => {
  const ics = K.buildIcs(D("2027-01-29"), "a\rX:y", "あ".repeat(60), "20261214T000000Z", "u");
  assert.match(ics, /SUMMARY:a\\nX:y\r\n/, "単独の CR が行区切りとして残った。直し方: icsEscape で \\r も置換する");
  for (const line of ics.split("\r\n")) {
    assert.ok(Buffer.byteLength(line, "utf8") <= 75, `75オクテットを超える行がある: ${line}。直し方: icsFold で折り返す`);
  }
  const unfolded = ics.replace(/\r\n /g, "");
  assert.ok(unfolded.includes("DESCRIPTION:" + "あ".repeat(60)), "折り返しを戻すと元の文字列にならない。直し方: icsFold の継続行は先頭に空白1つ");
});
