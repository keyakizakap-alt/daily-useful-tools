import { formatJst } from "../core/time.js";

const RE = /^\{?([0-9a-f]{8})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{12})\}?$/i;

const VERSION = {
  1: "v1（時刻＋MACアドレス）", 2: "v2（DCE セキュリティ）", 3: "v3（名前の MD5）", 4: "v4（乱数）",
  5: "v5（名前の SHA-1）", 6: "v6（並べ替えやすい時刻）", 7: "v7（UNIX ミリ秒＋乱数）", 8: "v8（独自形式）",
};

function parse(input) {
  const m = RE.exec(input.trim());
  if (!m) return null;
  const hex = m.slice(1).join("").toLowerCase();
  return { hex, version: parseInt(hex[12], 16), variantBits: parseInt(hex[16], 16) };
}

function uuidParts(c, version) {
  const timed = version === 1 || version === 6 || version === 7;
  return [
    { text: c.slice(0, 13), label: timed ? "時刻" : "乱数・値", tone: timed ? "number" : "literal" },
    { text: "-", sep: true },
    { text: c[14], label: "版", tone: "key" },
    { text: c.slice(15, 18), label: timed && version !== 7 ? "時刻" : "乱数", tone: timed && version !== 7 ? "number" : "literal" },
    { text: "-", sep: true },
    { text: c[19], label: "種別", tone: "key" },
    { text: c.slice(20), label: "乱数・ノード", tone: "literal" },
  ];
}

export const uuid = {
  id: "uuid",
  label: "UUID",
  name: "UUID",
  detect(input) {
    return parse(input) ? (input.includes("-") ? 0.97 : 0.6) : 0;
  },
  analyze(input) {
    const u = parse(input);
    const canonical = `${u.hex.slice(0, 8)}-${u.hex.slice(8, 12)}-${u.hex.slice(12, 16)}-${u.hex.slice(16, 20)}-${u.hex.slice(20)}`;
    const variant = u.variantBits >= 8 && u.variantBits <= 0xb ? "RFC 9562" : u.variantBits < 8 ? "NCS（旧形式）" : "Microsoft・予約";
    const rows = [["バージョン", VERSION[u.version] ?? `不明（${u.version}）`], ["バリアント", variant], ["正規の書き方", canonical], ["大文字", canonical.toUpperCase()]];
    let created = null;
    if (u.version === 7) created = new Date(parseInt(u.hex.slice(0, 12), 16));
    if (u.version === 1 || u.version === 6) {
      const h = u.hex;
      const ts = u.version === 1 ? h.slice(13, 16) + h.slice(8, 12) + h.slice(0, 8) : h.slice(0, 12) + h.slice(13, 16);
      created = new Date(Number((BigInt(`0x${ts}`) - 122192928000000000n) / 10000n));
    }
    if (created) rows.push(["生成時刻", formatJst(created)]);
    const nil = /^0+$/.test(u.hex);
    return {
      title: "UUID",
      subtitle: nil ? "Nil UUID（すべて0）" : VERSION[u.version] ?? "不明なバージョン",
      status: { tone: variant === "RFC 9562" || nil ? "success" : "neutral", text: variant },
      notes: u.version === 1 ? [{ tone: "neutral", text: "v1 は生成した機器の MAC アドレスを含むことがあります。外に出す ID には v4 か v7 が向きます。" }] : [],
      blocks: [{ type: "parts", heading: "分解", parts: uuidParts(canonical, u.version) }, { type: "kv", heading: "読み解き", rows, mono: true, copy: true }],
    };
  },
};
