// つつみかた — 判定ロジックと相場データ（DOM 非依存の純粋関数）
// 相場は一般的に紹介されることの多い目安で、出典は未確認。地域・家・宗派の慣習を優先すること。

export const AGE_BANDS = [
  { id: "20s", label: "20代" },
  { id: "30s", label: "30代" },
  { id: "40s", label: "40代以上" },
];

export const RELIGIONS = [
  { id: "unknown", label: "わからない" },
  { id: "buddhist", label: "仏式" },
  { id: "shin", label: "浄土真宗" },
  { id: "shinto", label: "神式" },
  { id: "christian", label: "キリスト教" },
];

const KID_AGES = [
  { id: "preschool", label: "未就学児", amount: { min: 500, max: 1000, suggested: 1000 } },
  { id: "lower", label: "小学1〜3年", amount: { min: 1000, max: 3000, suggested: 2000 } },
  { id: "upper", label: "小学4〜6年", amount: { min: 3000, max: 5000, suggested: 3000 } },
  { id: "junior", label: "中学生", amount: { min: 3000, max: 5000, suggested: 5000 } },
  { id: "high", label: "高校生", amount: { min: 5000, max: 10000, suggested: 5000 } },
  { id: "college", label: "大学生・専門学生", amount: { min: 5000, max: 10000, suggested: 10000 } },
];

const a = (min, max, byAge) => ({ min, max, byAge });

const ENV_CELEBRATE_ONCE = {
  name: "のし付きの祝儀袋",
  mizuhiki: "紅白または金銀",
  knot: "結び切り（あわじ結び）",
  count: "10本",
  colors: ["#c8102e", "#f2f2f2"],
  noshi: true,
};
const ENV_CELEBRATE_REPEAT = {
  name: "のし付きの祝儀袋",
  mizuhiki: "紅白",
  knot: "蝶結び（花結び）",
  count: "5本または7本",
  colors: ["#c8102e", "#f2f2f2"],
  noshi: true,
};
const ENV_MOURNING = {
  name: "不祝儀袋（のしなし）",
  mizuhiki: "黒白または双銀（関西などでは黄白も）",
  knot: "結び切り（あわじ結び）",
  count: "5本または7本",
  colors: ["#1f1f1f", "#f2f2f2"],
  noshi: false,
};

const SCENES = [
  {
    id: "wedding",
    label: "結婚祝い",
    hint: "披露宴に出席するご祝儀",
    relations: [
      { id: "friend", label: "友人・知人", amount: a(30000, 30000, [30000, 30000, 30000]) },
      { id: "colleague", label: "職場の同僚", amount: a(30000, 30000, [30000, 30000, 30000]) },
      { id: "junior", label: "職場の部下", amount: a(30000, 50000, [30000, 30000, 50000]) },
      { id: "boss", label: "職場の上司", amount: a(30000, 30000, [30000, 30000, 30000]) },
      { id: "client", label: "取引先", amount: a(30000, 30000, [30000, 30000, 30000]) },
      { id: "cousin", label: "いとこ", amount: a(30000, 50000, [30000, 30000, 50000]) },
      { id: "sibling", label: "兄弟姉妹", amount: a(50000, 100000, [50000, 50000, 100000]) },
      { id: "nephew", label: "甥・姪", amount: a(30000, 100000, [30000, 50000, 50000]) },
    ],
    envelope: ENV_CELEBRATE_ONCE,
    inscription: ["寿", "御結婚御祝"],
    ink: "濃い墨（筆ペン可）",
    bills: "新札を用意する。お札の肖像が袋の表側・上に来るように入れる。",
    notes: [
      "結婚は「一度きり」が望ましいため、ほどけない結び切りを選ぶ。",
      "金額に見合った袋を選ぶ（3万円なら一般的な祝儀袋、10万円なら大判で豪華なもの）。",
      "披露宴に出席しない場合は、1万円前後を目安に贈ることが多い。",
    ],
  },
  {
    id: "birth",
    label: "出産祝い",
    hint: "赤ちゃんの誕生を祝う",
    relations: [
      { id: "friend", label: "友人・知人", amount: a(5000, 10000, [5000, 10000, 10000]) },
      { id: "colleague", label: "職場の同僚", amount: a(5000, 10000, [5000, 5000, 10000]) },
      { id: "junior", label: "職場の部下", amount: a(5000, 10000, [5000, 10000, 10000]) },
      { id: "sibling", label: "兄弟姉妹", amount: a(10000, 30000, [10000, 10000, 30000]) },
      { id: "relative", label: "親戚（いとこ・甥姪など）", amount: a(5000, 10000, [5000, 10000, 10000]) },
    ],
    envelope: ENV_CELEBRATE_REPEAT,
    inscription: ["御出産御祝", "御祝"],
    ink: "濃い墨（筆ペン可）",
    bills: "新札を用意する。お札の肖像が袋の表側・上に来るように入れる。",
    notes: [
      "何度あってもうれしいお祝いなので、結び直せる蝶結びを選ぶ。",
      "贈る時期は、生後7日（お七夜）から1か月（お宮参り）ごろまでが目安。",
      "職場で連名にする場合は、1人あたり1,000〜3,000円を集めることが多い。",
    ],
  },
  {
    id: "koden",
    label: "香典",
    hint: "お通夜・葬儀に持参する",
    religion: true,
    relations: [
      { id: "parent", label: "両親（義理を含む）", amount: a(30000, 100000, [30000, 50000, 100000]) },
      { id: "sibling", label: "兄弟姉妹", amount: a(30000, 50000, [30000, 30000, 50000]) },
      { id: "grandparent", label: "祖父母", amount: a(10000, 30000, [10000, 10000, 30000]) },
      { id: "relative", label: "おじ・おば・その他の親戚", amount: a(10000, 30000, [10000, 10000, 10000]) },
      { id: "friend", label: "友人・知人", amount: a(5000, 10000, [5000, 5000, 10000]) },
      { id: "colleague", label: "職場の同僚（その家族を含む）", amount: a(3000, 10000, [5000, 5000, 5000]) },
      { id: "boss", label: "職場の上司（その家族を含む）", amount: a(5000, 10000, [5000, 5000, 10000]) },
      { id: "client", label: "取引先", amount: a(5000, 10000, [5000, 10000, 10000]) },
    ],
    envelope: ENV_MOURNING,
    inscriptionByReligion: {
      unknown: ["御霊前"],
      buddhist: ["御霊前", "御香典"],
      shin: ["御仏前"],
      shinto: ["御玉串料", "御榊料"],
      christian: ["御花料"],
    },
    ink: "薄墨（悲しみで墨が薄まった、という意味）",
    bills: "新札は避ける（新札しかなければ一度折り目を付ける）。お札の肖像が袋の裏側・下に来るように入れる。",
    notes: [
      { text: "宗教がわからないときは、多くの宗教で使える「御霊前」が無難とされる。ただし浄土真宗では「御仏前」を使う。", religions: ["unknown", "buddhist"] },
      { text: "浄土真宗では、亡くなるとすぐに仏になると考えるため、お通夜・葬儀でも「御仏前」とする。", religions: ["shin"] },
      { text: "蓮の花の絵が入った袋は仏式用。神式・キリスト教では使わない。", religions: ["unknown", "shinto", "christian"] },
      "金額が多いほど遺族のお返し（香典返し）の負担も増える。目安の範囲に収めるのが無難。",
    ],
  },
  {
    id: "hoyo",
    label: "法要",
    hint: "四十九日・一周忌など",
    religion: true,
    relations: [
      { id: "family", label: "親・兄弟姉妹", amount: a(10000, 50000, [10000, 30000, 30000]) },
      { id: "relative", label: "その他の親戚", amount: a(10000, 30000, [10000, 10000, 30000]) },
      { id: "friend", label: "友人・知人", amount: a(5000, 10000, [5000, 5000, 10000]) },
    ],
    envelope: ENV_MOURNING,
    inscriptionByReligion: {
      unknown: ["御仏前", "御供物料"],
      buddhist: ["御仏前", "御供物料"],
      shin: ["御仏前"],
      shinto: ["御玉串料", "御神前"],
      christian: ["御花料"],
    },
    ink: "濃い墨でよい（四十九日以降は薄墨でなくてよいとされることが多い）",
    bills: "新札は避けるか、折り目を付けてから入れる。肖像が袋の裏側・下に来るように入れる。",
    notes: [
      { text: "先方の宗教がわからないときは、表書きを書く前に親族や会場に確認すると確実。「御仏前」「御供物料」は仏式の書き方。", religions: ["unknown"] },
      { text: "仏式では四十九日を過ぎると故人は仏になると考えるため、「御霊前」ではなく「御仏前」とする。", religions: ["unknown", "buddhist", "shin"] },
      "法要後の会食（お斎）に参加する場合は、目安に5,000〜10,000円ほど上乗せすることが多い。",
    ],
  },
  {
    id: "otoshidama",
    label: "お年玉",
    hint: "親戚・知人の子どもへ",
    kids: true,
    envelope: {
      name: "ポチ袋",
      mizuhiki: "なし（印刷柄のものでよい）",
      knot: "—",
      count: "—",
      colors: ["#e0452b", "#f6c344"],
      noshi: false,
    },
    inscription: ["お年玉"],
    ink: "ペンでよい。表に子どもの名前、裏に自分の名前を書く。",
    bills: "新札を用意する。お札の表（肖像側）を上に向け、左→右の順に三つ折りにして入れる。硬貨は表（絵柄側）を上にする。",
    notes: [
      "目上の方のお子さんに渡すときは「お年玉」ではなく「御年賀」「文具料」とするのが丁寧とされる。",
      "きょうだいで金額に差をつけるときは、年齢順にするとトラブルになりにくい。",
      "親戚どうしで事前に金額をそろえておくと、気を遣わずに済む。",
    ],
  },
  {
    id: "mimai",
    label: "お見舞い",
    hint: "病気・けがのお見舞い",
    relations: [
      { id: "friend", label: "友人・知人", amount: a(3000, 5000, [3000, 5000, 5000]) },
      { id: "colleague", label: "職場の同僚", amount: a(3000, 5000, [3000, 5000, 5000]) },
      { id: "relative", label: "親戚", amount: a(5000, 10000, [5000, 10000, 10000]) },
      { id: "family", label: "親・兄弟姉妹", amount: a(10000, 30000, [10000, 10000, 30000]) },
    ],
    envelope: {
      name: "紅白結び切りの袋、または左側に赤い帯の入った白封筒",
      mizuhiki: "紅白（のしなし）",
      knot: "結び切り",
      count: "5本または7本",
      colors: ["#c8102e", "#f2f2f2"],
      noshi: false,
    },
    inscription: ["御見舞"],
    ink: "濃い墨（筆ペン可）",
    bills: "新札は避ける（用意していたように見えるため）。新札しかなければ折り目を付ける。",
    notes: [
      "「繰り返さない」ように結び切りを選ぶ。蝶結びは使わない。",
      "4（死）・9（苦）は特に避ける。鉢植えの花（根付く＝寝付く）も避ける。",
      "目上の方に現金を渡すのは失礼とされる場合がある。品物を選ぶか、家族に相談する。",
    ],
  },
];

const NAMING = [
  "表書きの下に、表書きより少し小さくフルネームを書く。",
  "連名は3名まで。右から目上の順に並べる（立場が同じなら五十音順）。",
  "4名以上なら代表者の名前の左に「外一同」と書き、全員の名前を書いた紙を中に入れる。",
  "中袋の表に金額、裏に住所と名前を書く。",
];

export function listScenes() {
  return SCENES.map(({ id, label, hint }) => ({ id, label, hint }));
}

export function getScene(id) {
  return SCENES.find((s) => s.id === id) ?? null;
}

/** 場面に応じた「相手」の選択肢（お年玉は子どもの年齢）。 */
export function listTargets(sceneId) {
  const scene = getScene(sceneId);
  if (!scene) return [];
  const src = scene.kids ? KID_AGES : scene.relations;
  return src.map(({ id, label }) => ({ id, label }));
}

/**
 * 選択値から金額の目安と包み方を返す。例外は投げず、不正値は {ok:false, error} を返す。
 */
export function recommend({ scene: sceneId, relation, age, religion } = {}) {
  const scene = getScene(sceneId);
  if (!scene) return { ok: false, error: "場面を選んでください。" };

  let amount;
  let relationLabel;
  if (scene.kids) {
    const kid = KID_AGES.find((k) => k.id === relation);
    if (!kid) return { ok: false, error: "子どもの年齢を選んでください。" };
    amount = { ...kid.amount };
    relationLabel = kid.label;
  } else {
    const rel = scene.relations.find((r) => r.id === relation);
    if (!rel) return { ok: false, error: "相手との関係を選んでください。" };
    const ageIndex = AGE_BANDS.findIndex((b) => b.id === age);
    if (ageIndex < 0) return { ok: false, error: "あなたの年代を選んでください。" };
    amount = { min: rel.amount.min, max: rel.amount.max, suggested: rel.amount.byAge[ageIndex] };
    relationLabel = rel.label;
  }

  let inscription = scene.inscription;
  let religionLabel = null;
  if (scene.religion) {
    const rid = religion ?? "unknown";
    const rel = RELIGIONS.find((r) => r.id === rid);
    if (!rel) return { ok: false, error: "宗教の選択が正しくありません。" };
    inscription = scene.inscriptionByReligion[rid];
    religionLabel = rel.label;
  }

  const rid = scene.religion ? religion ?? "unknown" : null;
  const notes = scene.notes
    .filter((n) => typeof n === "string" || !rid || n.religions.includes(rid))
    .map((n) => (typeof n === "string" ? n : n.text));
  if (scene.religion && (religion === "shinto" || religion === "christian")) {
    notes.unshift("神式・キリスト教では、水引のない白無地の封筒や、専用の袋（キリスト教は十字架や百合の柄）を使ってもよい。");
  }

  return {
    ok: true,
    sceneId: scene.id,
    sceneLabel: scene.label,
    relationLabel,
    religionLabel,
    amount,
    envelope: { ...scene.envelope, colors: [...scene.envelope.colors] },
    inscription: [...inscription],
    ink: scene.ink,
    bills: scene.bills,
    naming: scene.kids ? [] : [...NAMING],
    notes,
  };
}

const MAX_AMOUNT = 99_999_999;

/** 数値または文字列（全角数字・カンマ・「円」を許容）を数値に変換。数字でなければ null、10桁以上は ±Infinity。 */
export function parseAmount(input) {
  if (typeof input === "number") return Number.isNaN(input) ? null : input;
  if (typeof input !== "string") return null;
  const s = input
    .trim()
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，、\s]/g, "")
    .replace(/円$/, "");
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const [, sign, intPart, frac = ""] = m;
  const digits = intPart.replace(/^0+(?=\d)/, "");
  if (digits.length > 9) return sign ? -Infinity : Infinity; // 上限超過として扱う（Number の丸めを避ける）
  // 小数部に0以外があれば、Number の丸め（1.000…001 → 1）に頼らず必ず非整数として返す
  if (/[1-9]/.test(frac)) return Number(`${sign}${digits}`) + 0.5;
  return Number(`${sign}${digits}`);
}

function leadingDigit(n) {
  return Number(String(n)[0]);
}

/**
 * 金額の注意点を返す。range を渡すと目安との差も判定する。
 * @returns {{ok:boolean, level:'ok'|'info'|'warn'|'error', messages:string[]}}
 * info = 避けたい点はないが目安と違う、warn = 慣習上避けたい点がある
 */
export function checkAmount(sceneId, input, range) {
  const scene = getScene(sceneId);
  if (!scene) return { ok: false, level: "error", messages: ["場面を選んでください。"] };
  const n = parseAmount(input);
  if (n === null) return { ok: false, level: "error", messages: ["金額は数字だけで入力してください（例: 30000）。「3万」のような「万」を使った書き方には対応していません。"] };
  if (n === -Infinity) return { ok: false, level: "error", messages: ["金額は1円以上で入力してください。"] };
  if (n > MAX_AMOUNT) return { ok: false, level: "error", messages: ["金額は99,999,999円以下で入力してください。"] };
  if (!Number.isInteger(n)) return { ok: false, level: "error", messages: ["金額は1円単位の整数で入力してください。"] };
  if (n <= 0) return { ok: false, level: "error", messages: ["金額は1円以上で入力してください。"] };

  const warns = [];
  const infos = [];
  const d = leadingDigit(n);

  if (d === 4 || d === 9) {
    warns.push(`「${d}」で始まる金額（${d}千円・${d}万円など）は「${d === 4 ? "死" : "苦"}」を連想させるため、避けるのが一般的です。`);
  }
  if (scene.id === "wedding" && d % 2 === 0) {
    let msg = "結婚祝いでは「割り切れる」偶数を避けるのが一般的です。";
    if (d === 2) msg += "2万円は「ペア」として近年は許容されることもありますが、目上の方への場合は避けると無難です。";
    if (d === 8) msg += "8は「末広がり」として許容されることもあります。";
    warns.push(msg);
  }
  if ((scene.id === "koden" || scene.id === "hoyo") && d % 2 === 0 && d !== 4) {
    warns.push("弔事でも偶数は「縁が切れる」として避ける人が多い金額です（1万・3万・5万円などの奇数が無難）。");
  }
  if (scene.id !== "otoshidama" && n % 1000 !== 0) {
    warns.push("お札だけで包める金額（1,000円単位）にするのが一般的です。");
  }
  if (scene.id === "otoshidama" && n % 500 !== 0) {
    infos.push("500円単位でない金額です。硬貨を入れる場合は500円玉が使いやすいです。");
  }
  if (range && Number.isFinite(range.min) && Number.isFinite(range.max)) {
    if (n < range.min) infos.push(`目安（${formatRange(range)}）より少なめです。`);
    else if (n > range.max) {
      infos.push(
        scene.id === "otoshidama"
          ? `目安（${formatRange(range)}）より多めです。親御さんが気を遣うこともあります。`
          : `目安（${formatRange(range)}）より多めです。相手のお返しの負担になることもあります。`,
      );
    }
  }

  return {
    ok: true,
    level: warns.length ? "warn" : infos.length ? "info" : "ok",
    messages: warns.length || infos.length ? [...warns, ...infos] : ["避けたほうがよいとされる点は見つかりませんでした。"],
  };
}

const DAIJI_DIGITS = ["", "壱", "弐", "参", "肆", "伍", "陸", "漆", "捌", "玖"];

function groupToDaiji(g, isLeadingGroup) {
  // g: 0〜9999。阡・佰の1には「壱」を付け、拾の1は金額の先頭のときだけ省く（例: 拾萬圓）。
  const units = [
    [1000, "阡"],
    [100, "佰"],
    [10, "拾"],
  ];
  let out = "";
  let rest = g;
  let first = isLeadingGroup;
  for (const [base, unit] of units) {
    const digit = Math.floor(rest / base);
    rest %= base;
    if (digit === 0) continue;
    const omitOne = digit === 1 && first && unit === "拾";
    out += (omitOne ? "" : DAIJI_DIGITS[digit]) + unit;
    first = false;
  }
  if (rest > 0) out += DAIJI_DIGITS[rest];
  return out;
}

/** 中袋に書く大字表記。例: 30000 → "金参萬圓也" */
export function toDaiji(input, { withNari = true } = {}) {
  const n = typeof input === "number" ? input : parseAmount(input);
  if (!Number.isInteger(n) || n <= 0 || n > MAX_AMOUNT) {
    throw new RangeError("1〜99,999,999 の整数を指定してください。");
  }
  const man = Math.floor(n / 10000);
  const rest = n % 10000;
  let body = "";
  if (man > 0) {
    const manStr = man === 1 ? "壱" : groupToDaiji(man, true);
    body += manStr + "萬";
  }
  if (rest > 0) body += groupToDaiji(rest, man === 0);
  return `金${body}圓${withNari ? "也" : ""}`;
}

export function formatYen(n) {
  return `${Math.trunc(n).toLocaleString("ja-JP")}円`;
}

/** 目安の幅の表示。min と max が同じなら1つだけ。 */
export function formatRange({ min, max }) {
  return min === max ? formatYen(min) : `${formatYen(min)}〜${formatYen(max)}`;
}

/** コピー用のプレーンテキスト。 */
export function buildSummary(result, amountInput) {
  if (!result || !result.ok) return "";
  const lines = [];
  const head = [result.sceneLabel, result.relationLabel, result.religionLabel].filter(Boolean).join(" / ");
  lines.push(`【つつみかた】${head}`);
  const { min, max, suggested } = result.amount;
  lines.push(`金額の目安: ${formatYen(suggested)}（目安の幅: ${formatRange({ min, max })}）`);
  lines.push(`袋: ${result.envelope.name}`);
  if (result.envelope.knot !== "—") {
    lines.push(`水引: ${result.envelope.mizuhiki}・${result.envelope.knot}・${result.envelope.count}`);
  }
  lines.push(`表書き: ${result.inscription.join(" / ")}`);
  lines.push(`墨: ${result.ink}`);
  lines.push(`お札: ${result.bills}`);
  const n = parseAmount(amountInput ?? "");
  if (Number.isInteger(n) && n > 0 && n <= MAX_AMOUNT) {
    lines.push(`中袋の金額: ${toDaiji(n)}（${formatYen(n)}）`);
    const check = checkAmount(result.sceneId, n, result.amount);
    if (check.level === "warn" || check.level === "info") {
      for (const m of check.messages) lines.push(`注意: ${m}`);
    }
  }
  lines.push("※相場は一般的な目安です。地域・家・宗派の慣習を優先してください。");
  return lines.join("\n");
}
