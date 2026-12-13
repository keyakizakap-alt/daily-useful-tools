// つつみ帖の判定ロジックの単体テスト。assert の失敗メッセージには「直し方」を書く。
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const T = require("../src/logic.js");

test("8つの場面すべてに相手の選択肢があり、全組み合わせで包み方を返す", () => {
  const events = T.listEvents();
  assert.equal(events.length, 8, `場面の数が ${events.length}。直し方: src/logic.js の EVENTS を要件 F1 の8場面に揃える`);
  for (const ev of events) {
    const rels = T.listRelations(ev.id);
    assert.ok(rels.length >= 3, `${ev.id} の相手が3つ未満。直し方: EVENTS の relations を追加する`);
    for (const r of rels) {
      const g = T.getGuide(ev.id, r.id, "unknown");
      assert.ok(g, `${ev.id}/${r.id} で null。直し方: findRelation と getGuide を確認する`);
      assert.ok(g.amount.min <= g.amount.typical && g.amount.typical <= g.amount.max,
        `${ev.id}/${r.id} の代表額 ${g.amount.typical} が範囲 ${g.amount.min}〜${g.amount.max} の外。直し方: relations の typical か range を直す`);
      for (const key of ["min", "max", "typical"]) {
        const warn = T.checkAmount(g.amount[key], ev.id).filter((w) => w.level === "warn");
        assert.equal(warn.length, 0, `${ev.id}/${r.id} の目安額 ${g.amount[key]} 自体が「避ける数」と判定された: ${JSON.stringify(warn)}。直し方: 目安額か checkAmount の規則を直す`);
      }
      assert.ok(g.omote.length > 0 && g.mizuhiki.color && g.bills.label && g.ink && g.fukusa,
        `${ev.id}/${r.id} に必須項目の欠け。直し方: getGuide の戻り値を確認する`);
    }
  }
});

test("未知の場面・相手は null を返す", () => {
  assert.equal(T.getGuide("nope", "friend"), null, "未知の場面で null にならない。直し方: getGuide の先頭の存在確認を見る");
  assert.equal(T.getGuide("kekkon", "nope"), null, "未知の相手で null にならない。直し方: findRelation を見る");
  assert.equal(T.getGuide("__proto__", "friend"), null, "プロトタイプ名で null にならない。直し方: findEvent を配列の線形探索のままにする");
});

test("香典の表書きは宗教で切り替わる", () => {
  assert.equal(T.getGuide("koden", "friend", "shin").omote[0], "御仏前", "浄土真宗で御仏前にならない。直し方: KODEN_OMOTE.shin を確認する");
  assert.equal(T.getGuide("koden", "friend", "shinto").omote[0], "御玉串料", "神式で御玉串料にならない。直し方: KODEN_OMOTE.shinto");
  assert.equal(T.getGuide("koden", "friend", "christian").omote[0], "御花料", "キリスト教で御花料にならない。直し方: KODEN_OMOTE.christian");
  assert.equal(T.getGuide("koden", "friend", "christian").mizuhiki.knotKey, "none", "キリスト教で水引が描かれる。直し方: getGuide の christian 分岐");
  assert.equal(T.getGuide("koden", "friend", "unknown").omote[0], "御霊前", "宗教不明で御霊前が先頭でない（御香典は神式・キリスト教で不適）。直し方: KODEN_OMOTE.unknown");
  assert.match(T.getGuide("koden", "friend", "unknown").notes[0], /浄土真宗.*プロテスタント/, "宗教不明で御霊前の例外が注記されない。直し方: KODEN_OMOTE.unknown.note");
  assert.equal(T.getGuide("koden", "friend", "constructor").omote[0], "御霊前", "未知の宗教IDで unknown に落ちない。直し方: hasOwnProperty の確認を残す");
  assert.equal(T.getGuide("hoyo", "friend", "buddhist").omote[0], "御仏前", "法要の仏式で御仏前にならない。直し方: HOYO_OMOTE.buddhist");
  assert.equal(T.needsReligion("kekkon"), false, "結婚祝いで宗教欄が出る。直し方: needsReligion");
  assert.equal(T.needsReligion("koden"), true, "香典で宗教欄が出ない。直し方: needsReligion");
});

test("慶事は新札・濃墨、弔事は旧札・薄墨、結婚は結び切り、出産は蝶結び", () => {
  const k = T.getGuide("kekkon", "friend");
  assert.match(k.bills.label, /^新札/, "結婚祝いが新札でない。直し方: EVENTS.kekkon.bills");
  assert.match(k.mizuhiki.knot, /結び切り/, "結婚祝いが結び切りでない。直し方: MIZUHIKI.kekkon");
  assert.match(T.getGuide("shussan", "friend").mizuhiki.knot, /蝶結び/, "出産祝いが蝶結びでない。直し方: MIZUHIKI.chou");
  const c = T.getGuide("koden", "friend");
  assert.match(c.bills.label, /^旧札/, "香典が旧札でない。直し方: EVENTS.koden.bills");
  assert.match(c.ink, /^薄墨/, "香典が薄墨でない。直し方: EVENTS.koden.ink");
  assert.match(c.fukusa, /寒色/, "香典の袱紗が寒色でない。直し方: getGuide の fukusa");
  assert.doesNotMatch(T.getGuide("mimai", "friend").bills.label, /^新札/, "お見舞いが新札。直し方: EVENTS.mimai.bills");
});

test("parseAmount は全角・カンマ・万・円を解釈し、不正値を日本語で拒否する", () => {
  const ok = [["30000", 30000], ["３００００", 30000], ["30,000円", 30000], ["3万", 30000], ["1万5000", 15000], [" 5000 ", 5000], ["99999999", 99999999], ["¥30,000", 30000], ["￥５０００", 5000], ["3万5千", 35000], ["5千円", 5000], ["10万", 100000]];
  for (const [input, want] of ok) {
    const r = T.parseAmount(input);
    assert.deepEqual(r, { ok: true, value: want }, `"${input}" → ${JSON.stringify(r)}。直し方: parseAmount の正規化を確認する`);
  }
  const bad = ["", "abc", "-5000", "0", "1.5", "100000000", "3万円札", null, "1e5", "万", "千", "15千", "¥", "3万5千5"];
  for (const input of bad) {
    const r = T.parseAmount(input);
    assert.equal(r.ok, false, `"${input}" を受け付けた。直し方: parseAmount の検査を厳しくする`);
    assert.match(r.error, /[ぁ-んァ-ヶ一-龠]/, `"${input}" のエラーが日本語でない。直し方: error 文言を日本語にする`);
  }
});

test("checkAmount は4・9・偶数・相場外れを指摘する", () => {
  const levels = (v, e, r) => T.checkAmount(v, e, r);
  assert.ok(levels(40000, "kekkon").some((w) => w.level === "warn" && /4/.test(w.message)), "4万円を警告しない。直し方: checkAmount の 4 判定");
  assert.ok(levels(9000, "koden").some((w) => w.level === "warn" && /9/.test(w.message)), "9千円を警告しない。直し方: checkAmount の 9 判定");
  assert.ok(levels(60000, "kekkon").some((w) => w.level === "warn" && /偶数/.test(w.message)), "結婚で6万円を警告しない。直し方: evenRule kekkon");
  assert.ok(levels(20000, "kekkon").some((w) => w.level === "info" && /ペア/.test(w.message)), "結婚で2万円の補足が出ない。直し方: lead === 2 の分岐");
  assert.ok(!levels(20000, "kekkon").some((w) => w.level === "warn"), "結婚で2万円を警告扱いしている。直し方: 2万円は info にする");
  assert.ok(!levels(20000, "shussan").some((w) => /偶数/.test(w.message)), "出産祝いで偶数を指摘している。直し方: evenRule kei は偶数を見ない");
  assert.ok(levels(5000, "kekkon", "friend").some((w) => /少なめ/.test(w.message)), "相場より少ないのに指摘しない。直し方: range 比較");
  assert.ok(levels(300000, "kekkon", "friend").some((w) => /多め/.test(w.message)), "相場より多いのに指摘しない。直し方: range 比較");
  assert.deepEqual(levels(30000, "kekkon", "friend").map((w) => w.level), ["ok"], "3万円の結婚祝い（友人）で余計な指摘。直し方: checkAmount の条件を見直す");
  assert.ok(levels(12345, "kekkon").some((w) => /切りのよい/.test(w.message)), "端数を指摘しない。直し方: value % 1000 の判定");
  assert.ok(!levels(15000, "shussan").some((w) => /切りのよい/.test(w.message)), "1万5千円を端数扱いしている。直し方: 千円単位なら切りのよい額として扱う");
  assert.equal(levels(0, "kekkon")[0].level, "error", "0円を error にしない。直し方: checkAmount の範囲検査");
  assert.equal(levels(1.5, "kekkon")[0].level, "error", "小数を error にしない。直し方: Number.isSafeInteger");
  assert.ok(levels(30000, null).length > 0, "場面なしで空配列。直し方: 場面なしでも数字の検査は行う");
});

test("toDaiji / toKansuji は中袋の書き方に変換する", () => {
  const cases = [
    [1000, "金壱阡圓", "金千円"],
    [3000, "金参阡圓", "金三千円"],
    [5000, "金伍阡圓", "金五千円"],
    [10000, "金壱萬圓", "金一万円"],
    [15000, "金壱萬伍阡圓", "金一万五千円"],
    [20000, "金弐萬圓", "金二万円"],
    [30000, "金参萬圓", "金三万円"],
    [50000, "金伍萬圓", "金五万円"],
    [100000, "金拾萬圓", "金十万円"],
    [110000, "金拾壱萬圓", "金十一万円"],
    [1050, "金壱阡伍拾圓", "金千五十円"],
    [99999999, "金九阡九百九拾九萬九阡九百九拾九圓", "金九千九百九十九万九千九百九十九円"],
  ];
  for (const [v, daiji, kan] of cases) {
    assert.equal(T.toDaiji(v), daiji, `toDaiji(${v}) が ${T.toDaiji(v)}。直し方: fourDigits / DAIJI を確認する`);
    assert.equal(T.toKansuji(v), kan, `toKansuji(${v}) が ${T.toKansuji(v)}。直し方: fourDigits / KANSUJI を確認する`);
  }
  for (const v of [0, -1, 1.5, 100000000, NaN, "30000"]) {
    assert.equal(T.toDaiji(v), null, `toDaiji(${String(v)}) が null でない。直し方: toKanjiAmount の範囲検査`);
  }
});

test("データは不変（実行時に書き換えられない）", () => {
  const before = T.getGuide("kekkon", "friend").amount.typical;
  const g = T.getGuide("kekkon", "friend");
  g.omote.push("改ざん");
  g.mizuhiki.color = "改ざん";
  const after = T.getGuide("kekkon", "friend");
  assert.equal(after.amount.typical, before, "目安額が変わった。直し方: deepFreeze を確認する");
  assert.ok(!after.omote.includes("改ざん"), "表書きの配列が共有されている。直し方: getGuide で slice() する");
  assert.notEqual(after.mizuhiki.color, "改ざん", "水引の情報が共有されている。直し方: Object.assign でコピーする");
});
