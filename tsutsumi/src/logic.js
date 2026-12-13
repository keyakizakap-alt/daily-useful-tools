/*
 * つつみ帖 — 判定ロジックとデータ（DOM 非依存の純粋関数）
 * ブラウザでは window.Tsutsumi、Node では module.exports として使う。
 * 金額は一般的なマナー解説での「よくある範囲」の目安であり、統計値ではない。
 */
(function (root) {
  "use strict";

  function deepFreeze(obj) {
    Object.values(obj).forEach(function (v) {
      if (v && typeof v === "object") deepFreeze(v);
    });
    return Object.freeze(obj);
  }

  // 水引の種類
  var MIZUHIKI = {
    kekkon: { color: "紅白または金銀", knot: "結び切り（あわじ結び）", colorKey: "gold", knotKey: "musubikiri", reason: "一度きりであってほしいお祝いなので、ほどけない結び方を使う。" },
    chou: { color: "紅白", knot: "蝶結び（花結び）", colorKey: "red", knotKey: "chou", reason: "何度あってもうれしいお祝いなので、何度も結び直せる結び方を使う。" },
    mimai: { color: "紅白", knot: "結び切り（または水引のない白封筒）", colorKey: "red", knotKey: "musubikiri", reason: "繰り返さないことを願う。のし付きは避けるとされることが多い。" },
    kyou: { color: "黒白または双銀（関西などでは黄白も）", knot: "結び切り（あわじ結び）", colorKey: "black", knotKey: "musubikiri", reason: "不幸が繰り返されないよう、ほどけない結び方を使う。のしは付けない。" },
  };

  var FUKUSA = {
    kei: "赤・朱・オレンジなどの暖色、または紫（慶弔両用）",
    kyou: "紺・グレー・深緑などの寒色、または紫（慶弔両用）",
  };

  var BILLS = {
    shin: { label: "新札", detail: "銀行などで新札を用意する。準備して待っていた気持ちを表す。", direction: "肖像（人物）が表側・上に来るように揃えて入れる。" },
    kyuu: { label: "旧札（または新札に一度折り目を付ける）", detail: "新札は「準備していた」と受け取られることがあるため避けるとされる。極端に汚れたお札も避ける。", direction: "肖像が裏側（または下）に来るように揃えて入れる。" },
    mimaiBill: { label: "旧札（または新札に一度折り目を付ける）", detail: "病気やけがを予期していたように受け取られないよう、新札は避けるとされることが多い。", direction: "肖像が表側・上に来るように揃えて入れる。" },
  };

  var INK = {
    koi: "濃い墨（毛筆・筆ペン）",
    usu: "薄墨（悲しみの涙で墨が薄まった、という意味）。四十九日以降の法要では濃い墨でよいとされる。",
  };

  // 宗教別の表書き（香典・法要）
  var RELIGIONS = [
    { id: "unknown", label: "わからない" },
    { id: "buddhist", label: "仏式" },
    { id: "shin", label: "仏式（浄土真宗）" },
    { id: "shinto", label: "神式" },
    { id: "christian", label: "キリスト教" },
  ];

  var KODEN_OMOTE = {
    unknown: { omote: ["御霊前"], note: "宗教がわからないときは、多くの宗教で使える「御霊前」が一般的とされる。ただし浄土真宗（御仏前）やプロテスタント（御花料）では使わないとされるので、案内状や遺族・葬儀社に宗教を確認できれば確実。" },
    buddhist: { omote: ["御霊前", "御香典"], note: "仏式の通夜・葬儀では「御霊前」「御香典」が一般的。" },
    shin: { omote: ["御仏前", "御香典"], note: "浄土真宗では亡くなるとすぐ仏になると考えるため、通夜・葬儀でも「御仏前」を使う。" },
    shinto: { omote: ["御玉串料", "御榊料", "御神前"], note: "神式では蓮の花の絵柄の袋は使わない。白無地の袋に黒白または双銀の水引を選ぶ。" },
    christian: { omote: ["御花料", "献花料"], note: "キリスト教では水引のない白封筒、または十字架・百合の絵柄の封筒を使う。カトリックでは「御ミサ料」とすることもある。" },
  };

  var HOYO_OMOTE = {
    unknown: { omote: ["御供物料", "御仏前"], note: "四十九日以降の仏式の法要では「御仏前」が一般的。迷うときは「御供物料」が使いやすい。" },
    buddhist: { omote: ["御仏前", "御供物料"], note: "四十九日を過ぎると故人は仏になると考え、「御仏前」を使う。" },
    shin: { omote: ["御仏前", "御供物料"], note: "浄土真宗では時期にかかわらず「御仏前」を使う。" },
    shinto: { omote: ["御玉串料", "御榊料"], note: "神式の霊祭（五十日祭など）では「御玉串料」を使う。" },
    christian: { omote: ["御花料"], note: "キリスト教の追悼ミサ・記念式では「御花料」を使う。" },
  };

  // 場面ごとの定義。range は [下限, 上限]、typical は代表額。
  var EVENTS = [
    {
      id: "kekkon", label: "結婚祝い（披露宴に出席）", kind: "kei", mizuhiki: "kekkon",
      omote: ["寿", "御結婚御祝"], bills: "shin", ink: "koi", evenRule: "kekkon",
      notes: ["受付で袱紗から出して渡す。", "お札の枚数も奇数にすると縁起がよいとされる（2万円なら1万円札1枚＋5千円札2枚など）。", "ご祝儀袋は金額に見合った格のものを選ぶ（3万円なら、水引が印刷ではなく実物の水引が付いたもの）。"],
      relations: [
        { id: "friend", label: "友人・知人", range: [20000, 30000], typical: 30000 },
        { id: "colleague", label: "職場の同僚・後輩", range: [20000, 30000], typical: 30000 },
        { id: "boss", label: "職場の上司", range: [30000, 50000], typical: 30000 },
        { id: "sibling", label: "兄弟姉妹", range: [30000, 100000], typical: 50000 },
        { id: "nephew", label: "甥・姪", range: [30000, 100000], typical: 50000 },
        { id: "cousin", label: "いとこ", range: [30000, 50000], typical: 30000 },
      ],
    },
    {
      id: "kekkon-absent", label: "結婚祝い（欠席・贈るだけ）", kind: "kei", mizuhiki: "kekkon",
      omote: ["寿", "御結婚御祝"], bills: "shin", ink: "koi", evenRule: "kekkon",
      notes: ["式の1か月前〜1週間前までに現金書留で送るか、直接手渡しする。", "招待されて欠席する場合は、出席時の1/3程度が目安とされる。"],
      relations: [
        { id: "friend", label: "友人・知人", range: [5000, 10000], typical: 10000 },
        { id: "colleague", label: "職場の同僚・上司", range: [5000, 10000], typical: 10000 },
        { id: "relative", label: "親族", range: [10000, 30000], typical: 10000 },
      ],
    },
    {
      id: "shussan", label: "出産祝い", kind: "kei", mizuhiki: "chou",
      omote: ["御出産御祝", "御祝"], bills: "shin", ink: "koi", evenRule: "kei",
      notes: ["産後1週間〜1か月ごろに贈る。産院へのお見舞いは本人の都合を確認してから。"],
      relations: [
        { id: "friend", label: "友人・知人", range: [5000, 10000], typical: 5000 },
        { id: "colleague", label: "職場の同僚・部下", range: [3000, 5000], typical: 5000 },
        { id: "sibling", label: "兄弟姉妹", range: [10000, 30000], typical: 10000 },
        { id: "relative", label: "親族", range: [5000, 10000], typical: 10000 },
      ],
    },
    {
      id: "nyugaku", label: "入園・入学祝い", kind: "kei", mizuhiki: "chou",
      omote: ["御入学御祝", "御入園御祝", "御祝"], bills: "shin", ink: "koi", evenRule: "kei",
      notes: ["入学式の1か月前〜1週間前ごろに贈る。", "一般に、親族以外の子どもには贈らないことも多い。"],
      relations: [
        { id: "grandchild", label: "孫", range: [10000, 30000], typical: 10000 },
        { id: "nephew", label: "甥・姪", range: [5000, 10000], typical: 10000 },
        { id: "friendchild", label: "友人・知人の子ども", range: [3000, 5000], typical: 5000 },
      ],
    },
    {
      id: "shinchiku", label: "新築祝い", kind: "kei", mizuhiki: "chou",
      omote: ["御新築御祝", "御祝"], bills: "shin", ink: "koi", evenRule: "kei",
      notes: ["火や赤色を連想させるもの（ライター・赤い花など）は品物として避けるとされる。", "新築披露に招かれたら当日持参、そうでなければ新居完成から1〜2か月以内に。"],
      relations: [
        { id: "friend", label: "友人・知人", range: [5000, 10000], typical: 10000 },
        { id: "colleague", label: "職場の同僚・上司", range: [5000, 10000], typical: 5000 },
        { id: "sibling", label: "兄弟姉妹", range: [10000, 30000], typical: 10000 },
        { id: "relative", label: "親族", range: [10000, 30000], typical: 10000 },
      ],
    },
    {
      id: "mimai", label: "病気・けがのお見舞い", kind: "mimai", mizuhiki: "mimai",
      omote: ["御見舞", "祈御全快"], bills: "mimaiBill", ink: "koi", evenRule: "kei",
      notes: ["目上の人への現金のお見舞いは失礼とされることがあるので、品物にするのが無難。", "鉢植えの花（根付く＝寝付く）や、シクラメン・菊などは避ける。", "相手の体調と面会の可否を家族に確認してから訪ねる。"],
      relations: [
        { id: "friend", label: "友人・知人", range: [3000, 5000], typical: 5000 },
        { id: "colleague", label: "職場の同僚", range: [3000, 5000], typical: 3000 },
        { id: "relative", label: "親族", range: [5000, 10000], typical: 10000 },
        { id: "parent", label: "親", range: [10000, 30000], typical: 10000 },
      ],
    },
    {
      id: "koden", label: "香典（通夜・葬儀）", kind: "kyou", mizuhiki: "kyou",
      omoteByReligion: KODEN_OMOTE, bills: "kyuu", ink: "usu", evenRule: "kyou",
      notes: ["通夜か葬儀・告別式のどちらかで渡す（両方に参列する場合は通夜で渡すことが多い）。", "中袋の金額は大字（壱・参・伍・萬など）で書くと改ざんを防げる。", "香典を辞退すると案内があった場合は、無理に渡さない。"],
      relations: [
        { id: "friend", label: "友人・知人", range: [5000, 10000], typical: 5000 },
        { id: "colleague", label: "職場の同僚・上司", range: [5000, 10000], typical: 5000 },
        { id: "neighbor", label: "近所の人", range: [3000, 5000], typical: 5000 },
        { id: "grandparent", label: "祖父母", range: [10000, 30000], typical: 10000 },
        { id: "parent", label: "親（義理の親を含む）", range: [30000, 100000], typical: 50000 },
        { id: "sibling", label: "兄弟姉妹", range: [30000, 50000], typical: 30000 },
        { id: "relative", label: "おじ・おば・その他の親族", range: [10000, 30000], typical: 10000 },
      ],
    },
    {
      id: "hoyo", label: "法要（四十九日・一周忌など）", kind: "kyou", mizuhiki: "kyou",
      omoteByReligion: HOYO_OMOTE, bills: "kyuu", ink: "koi", evenRule: "kyou",
      notes: ["法要後に会食（お斎）がある場合は、その分を上乗せすることが多い。", "四十九日以降は濃い墨で書いてよいとされる。"],
      relations: [
        { id: "friend", label: "友人・知人", range: [5000, 10000], typical: 5000 },
        { id: "relative", label: "親族", range: [10000, 30000], typical: 10000 },
        { id: "family", label: "親・兄弟姉妹", range: [10000, 50000], typical: 30000 },
      ],
    },
  ];

  var COMMON_NOTE = "金額は一般的なマナー解説でよく見られる目安です。地域・年齢・家の慣習やお付き合いの深さを優先してください。";

  deepFreeze(MIZUHIKI); deepFreeze(FUKUSA); deepFreeze(BILLS); deepFreeze(INK);
  deepFreeze(RELIGIONS); deepFreeze(EVENTS);

  function findEvent(eventId) {
    for (var i = 0; i < EVENTS.length; i++) if (EVENTS[i].id === eventId) return EVENTS[i];
    return null;
  }

  function findRelation(ev, relationId) {
    if (!ev) return null;
    for (var i = 0; i < ev.relations.length; i++) if (ev.relations[i].id === relationId) return ev.relations[i];
    return null;
  }

  function listEvents() {
    return EVENTS.map(function (e) { return { id: e.id, label: e.label, kind: e.kind }; });
  }

  function listRelations(eventId) {
    var ev = findEvent(eventId);
    if (!ev) return [];
    return ev.relations.map(function (r) { return { id: r.id, label: r.label }; });
  }

  function needsReligion(eventId) {
    var ev = findEvent(eventId);
    return !!(ev && ev.omoteByReligion);
  }

  function listReligions() {
    return RELIGIONS.map(function (r) { return { id: r.id, label: r.label }; });
  }

  function getGuide(eventId, relationId, religionId) {
    var ev = findEvent(eventId);
    var rel = findRelation(ev, relationId);
    if (!ev || !rel) return null;
    var omote, religionNote = null;
    var mizuhiki = Object.assign({}, MIZUHIKI[ev.mizuhiki]);
    if (ev.omoteByReligion) {
      var key = Object.prototype.hasOwnProperty.call(ev.omoteByReligion, religionId) ? religionId : "unknown";
      omote = ev.omoteByReligion[key].omote.slice();
      religionNote = ev.omoteByReligion[key].note;
      if (key === "christian") {
        mizuhiki.color = "水引なし";
        mizuhiki.knot = "白無地の封筒、または十字架・百合の絵柄の封筒";
        mizuhiki.knotKey = "none";
      }
    } else {
      omote = ev.omote.slice();
    }
    var bill = BILLS[ev.bills];
    var notes = ev.notes.slice();
    if (religionNote) notes.unshift(religionNote);
    return {
      eventId: ev.id,
      eventLabel: ev.label,
      relationLabel: rel.label,
      kind: ev.kind,
      amount: { min: rel.range[0], max: rel.range[1], typical: rel.typical },
      mizuhiki: mizuhiki,
      omote: omote,
      bills: { label: bill.label, detail: bill.detail, direction: bill.direction },
      ink: INK[ev.ink],
      fukusa: ev.kind === "kyou" ? FUKUSA.kyou : FUKUSA.kei,
      nakabukuro: "表の中央に金額（例: " + toDaiji(rel.typical) + "）、裏の左下に住所と氏名を書く。",
      notes: notes,
      commonNote: COMMON_NOTE,
    };
  }

  // 全角数字・カンマ・空白・「円」「万」を受け付けて整数にする
  function parseAmount(text) {
    if (typeof text !== "string") return { ok: false, error: "金額を入力してください。" };
    var s = text.replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xfee0); })
      .replace(/[,，、\s　]/g, "")
      .replace(/^[¥￥]/, "")
      .replace(/円$/, "");
    if (s === "") return { ok: false, error: "金額を入力してください。" };
    // 「3万」「1万5000」「3万5千」「5千」を受け付ける
    var m = /^(?:(\d+)万)?(?:(\d{1,4})|(\d)千)?$/.exec(s);
    var value;
    if (m && (m[1] || m[3])) {
      value = (m[1] ? Number(m[1]) * 10000 : 0) + (m[2] ? Number(m[2]) : 0) + (m[3] ? Number(m[3]) * 1000 : 0);
    } else if (/^\d+$/.test(s)) {
      value = Number(s);
    } else {
      return { ok: false, error: "金額は数字で入力してください（例: 30000、3万）。" };
    }
    if (!Number.isSafeInteger(value) || value < 1) return { ok: false, error: "1円以上の金額を入力してください。" };
    if (value > 99999999) return { ok: false, error: "1億円未満の金額を入力してください。" };
    return { ok: true, value: value };
  }

  function nonZeroDigits(value) {
    return String(value).split("").filter(function (d) { return d !== "0"; });
  }

  function formatYen(value) {
    return value.toLocaleString("ja-JP") + "円";
  }

  function checkAmount(value, eventId, relationId) {
    var out = [];
    var ev = findEvent(eventId);
    if (!Number.isSafeInteger(value) || value < 1 || value > 99999999) {
      return [{ level: "error", message: "1円以上・1億円未満の整数で入力してください。" }];
    }
    var digits = nonZeroDigits(value);
    if (digits.indexOf("4") !== -1) out.push({ level: "warn", message: "「4」は「死」を連想させるため、包む金額には避けるとされます。" });
    if (digits.indexOf("9") !== -1) out.push({ level: "warn", message: "「9」は「苦」を連想させるため、包む金額には避けるとされます。" });
    var lead = Number(digits[0]);
    var isRound = digits.length === 1;
    if (ev && isRound && lead % 2 === 0 && lead !== 4) {
      if (ev.evenRule === "kekkon") {
        if (lead === 2) out.push({ level: "info", message: "偶数は「割り切れる＝別れる」として避けるとされますが、2万円は「ペア」として許容されるという考え方もあります。お札を3枚（1万円札1枚＋5千円札2枚）にする方法もあります。" });
        else if (lead === 8) out.push({ level: "info", message: "8は「末広がり」として慶事では許容されることが多い数です。" });
        else out.push({ level: "warn", message: "偶数は「割り切れる＝別れる」を連想させるため、結婚祝いでは避けるとされます。" });
      } else if (ev.evenRule === "kyou" && lead !== 8) {
        out.push({ level: "info", message: "弔事でも偶数は避けるとされることがあります（2万円は許容されることもあります）。" });
      }
    }
    if (value % 1000 !== 0) out.push({ level: "info", message: "1万円・5千円のような切りのよい金額にするのが一般的です。" });
    var rel = findRelation(ev, relationId);
    if (rel) {
      if (value < rel.range[0]) out.push({ level: "info", message: "目安（" + formatYen(rel.range[0]) + "〜" + formatYen(rel.range[1]) + "）より少なめです。" });
      else if (value > rel.range[1]) out.push({ level: "info", message: "目安（" + formatYen(rel.range[0]) + "〜" + formatYen(rel.range[1]) + "）より多めです。多すぎると相手のお返しの負担になることがあります。" });
    }
    if (out.length === 0) out.push({ level: "ok", message: "避けるとされる数字は含まれていません。" });
    return out;
  }

  // 1万未満の4桁を漢数字にする（digitsMap で数字、units で単位、omitOne で「壱」を省く単位）
  function fourDigits(n, digitsMap, units, omitOne) {
    var s = "";
    var place = [1000, 100, 10, 1];
    for (var i = 0; i < 4; i++) {
      var d = Math.floor(n / place[i]) % 10;
      if (d === 0) continue;
      var unit = units[i];
      if (d === 1 && unit && omitOne.indexOf(unit) !== -1) s += unit;
      else s += digitsMap[d] + unit;
    }
    return s;
  }

  function toKanjiAmount(value, digitsMap, units, man, yen, omitOne) {
    if (!Number.isSafeInteger(value) || value < 1 || value > 99999999) return null;
    var upper = Math.floor(value / 10000);
    var lower = value % 10000;
    var s = "金";
    if (upper > 0) s += fourDigits(upper, digitsMap, units, omitOne) + man;
    if (lower > 0) s += fourDigits(lower, digitsMap, units, omitOne);
    return s + yen;
  }

  var DAIJI = ["", "壱", "弐", "参", "四", "伍", "六", "七", "八", "九"];
  var KANSUJI = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];

  // 中袋用の大字（例: 30000 → 金参萬圓）。慣用に合わせ、拾の前の「壱」は省く。
  function toDaiji(value) {
    return toKanjiAmount(value, DAIJI, ["阡", "百", "拾", ""], "萬", "圓", ["拾"]);
  }

  // 通常の漢数字（例: 30000 → 金三万円）。千・百・十の前の「一」は省く。
  function toKansuji(value) {
    return toKanjiAmount(value, KANSUJI, ["千", "百", "十", ""], "万", "円", ["千", "百", "十"]);
  }

  var api = {
    listEvents: listEvents,
    listRelations: listRelations,
    listReligions: listReligions,
    needsReligion: needsReligion,
    getGuide: getGuide,
    parseAmount: parseAmount,
    checkAmount: checkAmount,
    toDaiji: toDaiji,
    toKansuji: toKansuji,
    formatYen: formatYen,
    COMMON_NOTE: COMMON_NOTE,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Tsutsumi = Object.freeze(api);
})(typeof globalThis !== "undefined" ? globalThis : this);
