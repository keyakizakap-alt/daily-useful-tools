// 5項目の cron 式（分 時 日 月 曜日）の解析・説明・次回実行時刻の計算。

const FIELDS = [
  { key: "minute", min: 0, max: 59, unit: "分" },
  { key: "hour", min: 0, max: 23, unit: "時" },
  { key: "dom", min: 1, max: 31, unit: "日" },
  { key: "month", min: 1, max: 12, unit: "月", names: ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"] },
  { key: "dow", min: 0, max: 7, unit: "曜日", names: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] },
];

const MACROS = {
  "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *",
};

const DOW_JA = ["日", "月", "火", "水", "木", "金", "土", "日"];

function toNum(tok, f) {
  if (/^\d+$/.test(tok)) return Number(tok);
  const i = f.names ? f.names.indexOf(tok.toUpperCase()) : -1;
  if (i < 0) return NaN;
  return f.key === "month" ? i + 1 : i;
}

function parseField(expr, f) {
  const set = new Set();
  for (const part of expr.split(",")) {
    const m = /^(\*|[A-Za-z0-9]+(?:-[A-Za-z0-9]+)?)(?:\/(\d+))?$/.exec(part);
    if (!m) throw new Error(`${f.unit}の項目「${part}」が読めません`);
    const step = m[2] ? Number(m[2]) : 1;
    if (step < 1) throw new Error(`${f.unit}の間隔は1以上にしてください`);
    let lo, hi;
    if (m[1] === "*") { lo = f.min; hi = f.max; }
    else if (m[1].includes("-")) { [lo, hi] = m[1].split("-").map((t) => toNum(t, f)); }
    else { lo = toNum(m[1], f); hi = m[2] ? f.max : lo; }
    if ([lo, hi].some((n) => Number.isNaN(n) || n < f.min || n > f.max) || lo > hi) throw new Error(`${f.unit}の範囲は ${f.min}〜${f.max} です（「${part}」）`);
    for (let n = lo; n <= hi; n += step) set.add(f.key === "dow" && n === 7 ? 0 : n);
  }
  return set;
}

/** cron 式を解析する。失敗したら Error を投げる。 */
export function parseCron(input) {
  let s = input.trim().replace(/\s+/g, " ");
  const macro = MACROS[s.toLowerCase()];
  if (macro) s = macro;
  const exprs = s.split(" ");
  if (exprs.length !== 5) throw new Error(`項目が${exprs.length}個あります。cron は「分 時 日 月 曜日」の5個です`);
  const sets = {};
  FIELDS.forEach((f, i) => { sets[f.key] = parseField(exprs[i], f); });
  return { exprs, sets, domStar: exprs[2] === "*", dowStar: exprs[4] === "*", macro: macro ? input.trim() : null };
}

function fieldText(expr, f) {
  const name = (n) => (f.key === "dow" ? DOW_JA[n] : String(n));
  return expr.split(",").map((part) => {
    const [base, step] = part.split("/");
    const conv = (t) => name(toNum(t, f));
    if (base === "*") return step ? `${step}${f.unit === "曜日" ? "日" : f.unit}ごと` : "毎";
    if (base.includes("-")) {
      const [a, b] = base.split("-").map(conv);
      return step ? `${a}〜${b}の${step}ごと` : `${a}〜${b}`;
    }
    return step ? `${conv(base)}から${step}ごと` : conv(base);
  }).join("・");
}

/** 日本語の説明文。 */
export function describeCron(parsed) {
  const [mi, ho, dom, mon, dow] = parsed.exprs;
  const F = Object.fromEntries(FIELDS.map((f) => [f.key, f]));
  const out = [];
  if (mon !== "*") out.push(`${fieldText(mon, F.month)}月の`);
  if (parsed.domStar && parsed.dowStar) out.push("毎日");
  else if (!parsed.domStar && parsed.dowStar) out.push(`毎月${fieldText(dom, F.dom)}日`);
  else if (parsed.domStar && !parsed.dowStar) out.push(`毎週${fieldText(dow, F.dow)}曜日`);
  else out.push(`毎月${fieldText(dom, F.dom)}日と、毎週${fieldText(dow, F.dow)}曜日`);
  const single = (e) => /^\d+$/.test(e);
  if (single(mi) && single(ho)) out.push(`${ho.padStart(2, "0")}:${mi.padStart(2, "0")}`);
  else if (mi === "*" && ho === "*") out.push("毎分");
  else if (ho === "*") out.push(/^\*\//.test(mi) ? fieldText(mi, F.minute) : `毎時${fieldText(mi, F.minute)}分`);
  else out.push(`${fieldText(ho, F.hour)}時台の${mi === "*" ? "毎分" : /^\*\//.test(mi) ? fieldText(mi, F.minute) : `${fieldText(mi, F.minute)}分`}`);
  return out.join(" ").replace("毎日 ", "毎日 ").replace(/の (毎)/, "の$1");
}

/**
 * 次の実行時刻を count 件返す。offsetMinutes は cron を動かす時計の UTC からのずれ（日本時間なら 540）。
 * 夏時間のない固定オフセットで計算する。
 */
export function nextRuns(parsed, from, count = 5, offsetMinutes = 540) {
  const { sets, domStar, dowStar } = parsed;
  const off = offsetMinutes * 60000;
  // 「壁時計」の時刻を UTC の関数で扱う
  let t = new Date(Math.floor((from.getTime() + off) / 60000) * 60000 + 60000);
  const out = [];
  const limit = from.getTime() + off + 5 * 366 * 86400000;
  while (out.length < count && t.getTime() < limit) {
    const domOk = sets.dom.has(t.getUTCDate());
    const dowOk = sets.dow.has(t.getUTCDay());
    const dayOk = domStar || dowStar ? domOk && dowOk : domOk || dowOk;
    if (!sets.month.has(t.getUTCMonth() + 1) || !dayOk) {
      t = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + 1));
      continue;
    }
    if (!sets.hour.has(t.getUTCHours())) {
      t = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), t.getUTCHours() + 1));
      continue;
    }
    if (sets.minute.has(t.getUTCMinutes())) out.push(new Date(t.getTime() - off));
    t = new Date(t.getTime() + 60000);
  }
  return out;
}

/**
 * これから7日間の実行回数を「曜日×時」の表にする（日本時間の壁時計、月曜始まり）。
 * 返り値: { grid: number[7][24], total }。grid[0] が月曜。
 */
export function weekHeat(parsed, from, offsetMinutes = 540) {
  const grid = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const end = from.getTime() + 7 * 86400000;
  const runs = nextRuns(parsed, from, 7 * 1440, offsetMinutes).filter((d) => d.getTime() <= end);
  const off = offsetMinutes * 60000;
  for (const d of runs) {
    const w = new Date(d.getTime() + off);
    grid[(w.getUTCDay() + 6) % 7][w.getUTCHours()]++;
  }
  return { grid, total: runs.length };
}
