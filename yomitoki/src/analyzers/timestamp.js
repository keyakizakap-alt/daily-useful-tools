import { timeRows } from "../core/time.js";

const ISO = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

function parse(input) {
  const s = input.trim();
  if (/^-?\d{9,19}(\.\d+)?$/.test(s)) {
    const intLen = s.replace(/^-/, "").split(".")[0].length;
    const n = Number(s);
    let unit, ms;
    if (intLen <= 11) { unit = "秒"; ms = n * 1000; }
    else if (intLen <= 14) { unit = "ミリ秒"; ms = n; }
    else if (intLen <= 17) { unit = "マイクロ秒"; ms = n / 1000; }
    else { unit = "ナノ秒"; ms = n / 1e6; }
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return null;
    return { kind: "unix", unit, date: d };
  }
  if (ISO.test(s)) {
    const d = new Date(s.replace(" ", "T"));
    if (Number.isNaN(d.getTime())) return null;
    return { kind: "iso", date: d, hasZone: /(Z|[+-]\d{2}:?\d{2})$/.test(s), dateOnly: s.length === 10 };
  }
  return null;
}

export const timestamp = {
  id: "timestamp",
  label: "時刻",
  name: "UNIX時刻・ISO 8601",
  detect(input) {
    const p = parse(input);
    if (!p) return 0;
    if (p.kind === "iso") return 0.9;
    const y = p.date.getUTCFullYear();
    return y >= 2000 && y <= 2100 ? 0.9 : 0.35;
  },
  analyze(input, { now = new Date() } = {}) {
    const p = parse(input);
    const d = p.date;
    const sec = Math.floor(d.getTime() / 1000);
    const notes = [];
    if (p.kind === "iso" && !p.hasZone) notes.push({ tone: "neutral", text: p.dateOnly ? "日付だけの ISO 8601 は UTC の0時として読みました。" : "時差の指定がないため、この端末の時刻として読みました。" });
    return {
      title: p.kind === "unix" ? "UNIX" : "ISO 8601",
      subtitle: p.kind === "unix" ? `${p.unit}単位の UNIX 時刻` : "日時の文字列",
      status: { tone: "neutral", text: timeRows(d, now)[3][1] },
      notes,
      blocks: [
        { type: "kv", heading: "読み替え", rows: timeRows(d, now), mono: true },
        { type: "kv", heading: "ほかの書き方", rows: [["UNIX 秒", String(sec)], ["UNIX ミリ秒", String(d.getTime())], ["ISO 8601", d.toISOString()], ["RFC 2822（メール・HTTP）", d.toUTCString()]], mono: true, copy: true },
      ],
    };
  },
};
