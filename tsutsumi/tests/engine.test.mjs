// つつみかた engine.js の単体テスト（node:test）。
import test from "node:test";
import assert from "node:assert/strict";
import {
  AGE_BANDS,
  RELIGIONS,
  listScenes,
  listTargets,
  getScene,
  recommend,
  checkAmount,
  toDaiji,
  parseAmount,
  formatRange,
  buildSummary,
} from "../src/engine.js";

const fix = (s) => `直し方: ${s}`;

test("6場面がそろい、各場面に相手の選択肢がある", () => {
  const ids = listScenes().map((s) => s.id);
  assert.deepEqual(ids, ["wedding", "birth", "koden", "hoyo", "otoshidama", "mimai"],
    `場面の並びが想定と違う: ${ids}。${fix("src/engine.js の SCENES の順序と id を確認する")}`);
  for (const id of ids) {
    assert.ok(listTargets(id).length >= 3, `${id} の相手の選択肢が3つ未満。${fix("SCENES の relations か KID_AGES を確認する")}`);
  }
});

test("相場データ: すべての関係・年代で min <= 推奨額 <= max、4・9始まりの推奨額がない", () => {
  for (const { id } of listScenes()) {
    const scene = getScene(id);
    for (const t of listTargets(id)) {
      const ages = scene.kids ? [undefined] : AGE_BANDS.map((b) => b.id);
      for (const age of ages) {
        const r = recommend({ scene: id, relation: t.id, age });
        assert.equal(r.ok, true, `${id}/${t.id}/${age} で recommend が失敗: ${r.error}。${fix("データの欠落を確認する")}`);
        const { min, max, suggested } = r.amount;
        assert.ok(min <= suggested && suggested <= max,
          `${id}/${t.id}/${age}: 推奨額 ${suggested} が範囲 ${min}〜${max} の外。${fix("byAge の値を min〜max に収める")}`);
        const lead = Number(String(suggested)[0]);
        assert.ok(lead !== 4 && lead !== 9, `${id}/${t.id}/${age}: 推奨額 ${suggested} が忌み数で始まる。${fix("推奨額を変える")}`);
        const check = checkAmount(id, suggested, r.amount);
        assert.notEqual(check.level, "error", `${id}/${t.id}/${age}: 推奨額が金額チェックでエラー。${fix("checkAmount の規則とデータの整合を取る")}`);
        if (id === "wedding" || id === "koden") {
          assert.equal(check.level, "ok",
            `${id}/${t.id}/${age}: 推奨額 ${suggested} が自分の金額チェックで注意になる: ${check.messages}。${fix("推奨額を奇数始まりにする")}`);
        }
      }
    }
  }
});

test("UC-1: 20代・友人の結婚式は3万円、結び切り、寿、新札", () => {
  const r = recommend({ scene: "wedding", relation: "friend", age: "20s" });
  assert.equal(r.ok, true);
  assert.equal(r.amount.suggested, 30000, `推奨額が ${r.amount.suggested}。${fix("wedding/friend の byAge を確認する")}`);
  assert.match(r.envelope.knot, /結び切り/, `結婚祝いの結び方が「${r.envelope.knot}」。${fix("ENV_CELEBRATE_ONCE を使う")}`);
  assert.ok(r.inscription.includes("寿"), `表書きに「寿」がない: ${r.inscription}`);
  assert.match(r.bills, /新札/, "結婚祝いのお札の説明に新札がない");
});

test("出産祝いは蝶結び、お見舞いは結び切り", () => {
  const birth = recommend({ scene: "birth", relation: "friend", age: "30s" });
  assert.match(birth.envelope.knot, /蝶結び/, `出産祝いの結び方が「${birth.envelope.knot}」。${fix("ENV_CELEBRATE_REPEAT を使う")}`);
  const mimai = recommend({ scene: "mimai", relation: "friend", age: "30s" });
  assert.match(mimai.envelope.knot, /結び切り/, "お見舞いは繰り返さない結び切りにする");
});

test("UC-2: 香典の表書きは宗教で変わり、未指定は御霊前", () => {
  const base = { scene: "koden", relation: "colleague", age: "30s" };
  const expect = { unknown: "御霊前", shin: "御仏前", shinto: "御玉串料", christian: "御花料", buddhist: "御霊前" };
  for (const [religion, word] of Object.entries(expect)) {
    const r = recommend({ ...base, religion });
    assert.equal(r.inscription[0], word, `宗教 ${religion} の表書きが「${r.inscription[0]}」。${fix("inscriptionByReligion を確認する")}`);
  }
  const none = recommend(base);
  assert.equal(none.inscription[0], "御霊前", "宗教未指定のときは「わからない」と同じ扱いにする");
  assert.match(none.ink, /薄墨/, "香典は薄墨");
  assert.match(none.bills, /新札は避ける/, "香典は新札を避ける");
  assert.equal(RELIGIONS.length, 5);
});

test("法要は四十九日以降の表書き（御仏前）", () => {
  const r = recommend({ scene: "hoyo", relation: "relative", age: "40s" });
  assert.equal(r.inscription[0], "御仏前");
});

test("UC-3: お年玉は子どもの年齢で決まり、年代は不要", () => {
  const r = recommend({ scene: "otoshidama", relation: "junior" });
  assert.equal(r.ok, true, `お年玉で年代なしが失敗: ${r.error}。${fix("kids 場面では age を見ない")}`);
  assert.equal(r.amount.suggested, 5000);
  assert.equal(r.envelope.name, "ポチ袋");
  assert.deepEqual(r.naming, [], "お年玉では連名の書き方は出さない");
});

test("UC-5: 不正な選択は例外ではなくエラーメッセージを返す", () => {
  assert.deepEqual(recommend({}), { ok: false, error: "場面を選んでください。" });
  assert.equal(recommend({ scene: "wedding" }).ok, false);
  assert.equal(recommend({ scene: "wedding", relation: "friend", age: "10s" }).ok, false);
  assert.equal(recommend({ scene: "koden", relation: "friend", age: "20s", religion: "<script>" }).ok, false);
  assert.equal(recommend({ scene: "otoshidama", relation: "friend" }).ok, false);
  assert.equal(getScene("__proto__"), null);
  assert.deepEqual(listTargets("nope"), []);
  assert.doesNotThrow(() => recommend(undefined));
});

test("recommend の結果を書き換えても元データが変わらない", () => {
  const r1 = recommend({ scene: "wedding", relation: "friend", age: "20s" });
  r1.notes.push("x");
  r1.inscription.push("x");
  r1.envelope.colors.push("x");
  const r2 = recommend({ scene: "wedding", relation: "friend", age: "20s" });
  assert.ok(!r2.notes.includes("x") && !r2.inscription.includes("x") && !r2.envelope.colors.includes("x"),
    `結果の配列が元データを共有している。${fix("recommend でコピーを返す")}`);
});

test("UC-4: 金額チェック（忌み数・偶数・端数・範囲）", () => {
  const w2 = checkAmount("wedding", 20000);
  assert.equal(w2.level, "warn");
  assert.match(w2.messages.join(), /割り切れる/);
  assert.match(w2.messages.join(), /ペア/);
  assert.equal(checkAmount("wedding", 30000).level, "ok");
  assert.equal(checkAmount("wedding", 100000).level, "ok", "10万円は先頭が1なので偶数扱いしない");
  assert.match(checkAmount("koden", 40000).messages[0], /死/);
  assert.match(checkAmount("otoshidama", 9000).messages[0], /苦/);
  assert.equal(checkAmount("koden", 20000).level, "warn");
  assert.match(checkAmount("birth", 5500).messages.join(), /1,000円単位/);
  assert.equal(checkAmount("otoshidama", 1500).level, "ok", "お年玉は硬貨も可");
  const over = checkAmount("koden", 30000, { min: 5000, max: 10000 });
  assert.match(over.messages.join(), /多め/);
  const under = checkAmount("wedding", 10000, { min: 30000, max: 30000 });
  assert.match(under.messages.join(), /少なめ/);
  assert.match(under.messages.join(), /目安（30,000円）/, `min=max のときは範囲を1つで表示する: ${under.messages}`);
});

test("UC-5: 金額の入力エラー", () => {
  for (const bad of ["", "abc", "-1", "0", "1.5", "100000000", null, undefined, NaN, Infinity, "1e5"]) {
    const r = checkAmount("wedding", bad);
    assert.equal(r.level, "error", `入力 ${String(bad)} がエラーにならない。${fix("parseAmount / checkAmount の検証を確認する")}`);
    assert.ok(r.messages[0].length > 0);
  }
  assert.equal(checkAmount("nope", 1000).level, "error");
});

test("全角数字・カンマ・「円」付きの入力を受け付ける", () => {
  assert.equal(parseAmount("３０，０００円"), 30000);
  assert.equal(parseAmount(" 5,000 "), 5000);
  assert.equal(parseAmount("1万"), null, "「万」表記は未対応（数字で入力してもらう）");
});

test("大字表記", () => {
  const cases = {
    1000: "金壱阡圓也",
    3000: "金参阡圓也",
    5000: "金伍阡圓也",
    10000: "金壱萬圓也",
    15000: "金壱萬伍阡圓也",
    20000: "金弐萬圓也",
    30000: "金参萬圓也",
    50000: "金伍萬圓也",
    100000: "金拾萬圓也",
    110000: "金拾壱萬圓也",
    1000000: "金壱佰萬圓也",
    500: "金伍佰圓也",
    10010: "金壱萬壱拾圓也",
  };
  for (const [n, want] of Object.entries(cases)) {
    assert.equal(toDaiji(Number(n)), want, `${n} の大字が違う。${fix("groupToDaiji の規則（docs/architecture.md §2）を確認する")}`);
  }
  assert.equal(toDaiji(30000, { withNari: false }), "金参萬圓");
  for (const bad of [0, -1, 1.5, 100000000, NaN]) {
    assert.throws(() => toDaiji(bad), RangeError, `toDaiji(${bad}) が RangeError を投げない`);
  }
});

test("formatRange と buildSummary", () => {
  assert.equal(formatRange({ min: 30000, max: 30000 }), "30,000円");
  assert.equal(formatRange({ min: 5000, max: 10000 }), "5,000円〜10,000円");
  const r = recommend({ scene: "koden", relation: "friend", age: "30s", religion: "shin" });
  const text = buildSummary(r, "5000");
  for (const part of ["香典", "御仏前", "薄墨", "金伍阡圓也", "目安"]) {
    assert.ok(text.includes(part), `コピー用テキストに「${part}」がない:\n${text}`);
  }
  assert.ok(!buildSummary(r, "abc").includes("中袋"), "不正な金額のときは中袋の行を出さない");
  assert.equal(buildSummary({ ok: false }), "");
});

// ---- Step 6（レビュー対応）の回帰テスト ----

test("RC2: 目安から外れる金額は ok ではなく info になる（レビュー #4）", () => {
  const big = checkAmount("otoshidama", 30000, { min: 3000, max: 5000 });
  assert.equal(big.level, "info", `目安の6倍が ${big.level}。直し方: 範囲外は infos に入れ level を info にする`);
  assert.equal(checkAmount("wedding", 10000, { min: 30000, max: 30000 }).level, "info");
  assert.equal(checkAmount("wedding", 30000, { min: 30000, max: 30000 }).level, "ok");
  assert.equal(checkAmount("wedding", 20000, { min: 30000, max: 30000 }).level, "warn", "warn は info より優先する");
});

test("RC4: 注意文は選んだ宗教に関係するものだけ出す（レビュー #8, #9）", () => {
  const base = { scene: "koden", relation: "friend", age: "30s" };
  const shinto = recommend({ ...base, religion: "shinto" }).notes.join("\n");
  assert.ok(!shinto.includes("浄土真宗では「御仏前」を使う"), `神式で仏式向けの注意が出る:\n${shinto}\n直し方: notes の religions を確認する`);
  const shin = recommend({ ...base, religion: "shin" }).notes.join("\n");
  assert.match(shin, /浄土真宗では、亡くなるとすぐに仏/);
  const hoyoUnknown = recommend({ scene: "hoyo", relation: "friend", age: "30s" }).notes.join("\n");
  assert.match(hoyoUnknown, /確認すると確実/, "法要で宗教不明なら確認を促す");
  const hoyoChristian = recommend({ scene: "hoyo", relation: "friend", age: "30s", religion: "christian" }).notes.join("\n");
  assert.ok(!hoyoChristian.includes("四十九日を過ぎると故人は仏"), "キリスト教の法要に仏式の説明を出さない");
  for (const r of recommend({ ...base, religion: "unknown" }).notes) assert.equal(typeof r, "string", "notes は文字列の配列で返す");
});

test("長い数字列・丸められる小数を正しく弾く（レビュー #10）", () => {
  const long = checkAmount("wedding", "9".repeat(100000));
  assert.match(long.messages[0], /99,999,999円以下/, `長い数字列のメッセージ: ${long.messages[0]}`);
  assert.match(checkAmount("wedding", "1.000000000000000001").messages[0], /整数/, "小数部が0以外なら非整数");
  assert.equal(checkAmount("wedding", "30000.0").level, "ok", "小数部が0だけなら整数として扱う");
  assert.equal(checkAmount("wedding", "0000000030000").level, "ok", "先頭の0は無視する");
  assert.match(checkAmount("wedding", "-" + "9".repeat(30)).messages[0], /1円以上/);
  assert.match(checkAmount("wedding", "3万").messages[0], /「万」/, "「万」表記に未対応であることを伝える（レビュー #11）");
});

test("コピー文に金額の注意が入る（レビュー #7）", () => {
  const r = recommend({ scene: "wedding", relation: "friend", age: "20s" });
  assert.match(buildSummary(r, "20000"), /注意: .*割り切れる/);
  assert.ok(!buildSummary(r, "30000").includes("注意:"), "注意のない金額では注意行を出さない");
});
