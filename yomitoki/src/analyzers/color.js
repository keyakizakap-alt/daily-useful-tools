import { contrast, parseColor, toHsl } from "../core/color.js";

const GROUNDS = [
  ["白 #FFFFFF", [255, 255, 255]],
  ["黒 #000000", [0, 0, 0]],
  ["よみときの地（明） #F2F3F1", [242, 243, 241]],
  ["よみときの地（暗） #0D0F10", [13, 15, 16]],
];

const verdict = (r) => (r >= 7 ? "AAA" : r >= 4.5 ? "AA" : r >= 3 ? "大きな文字・部品のみ" : "不合格");

export const color = {
  id: "color",
  label: "色",
  name: "色コード",
  detect(input) {
    const s = input.trim();
    const c = parseColor(s);
    if (!c) return 0;
    return s.startsWith("#") || /^rgb/i.test(s) ? 0.93 : 0.3;
  },
  analyze(input) {
    const c = parseColor(input);
    const [h, s, l] = toHsl(c.rgb);
    const rows = GROUNDS.map(([name, bg]) => {
      const r = contrast(c.rgb, bg);
      return [name, `${r.toFixed(2)}:1`, verdict(r)];
    });
    return {
      title: "色",
      subtitle: c.hex,
      status: { tone: "neutral", text: `白に対し ${contrast(c.rgb, [255, 255, 255]).toFixed(2)}:1` },
      blocks: [
        { type: "swatch", hex: c.hex },
        { type: "kv", heading: "書き方", rows: [["HEX", c.hex], ["RGB", `rgb(${c.rgb.join(" ")})`], ["HSL", `hsl(${h} ${s}% ${l}%)`], ["DTCG", JSON.stringify({ colorSpace: "srgb", components: c.rgb.map((v) => Math.round((v / 255) * 1e4) / 1e4), hex: c.hex })]], mono: true, copy: true },
        { type: "table", heading: "コントラスト（文字色として使う場合）", columns: ["地の色", "比", "WCAG 2.2"], rows },
        { type: "note", tone: "neutral", text: "基準: 本文 4.5:1（1.4.3）、大きな文字と部品の境界 3:1（1.4.11）。式は app-design-foundation の check_contrast.py と同じです。" },
      ],
    };
  },
};
