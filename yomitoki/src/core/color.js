// 色の読み取りとコントラスト比。式は app-design-foundation の check_contrast.py と同じ（WCAG 2.2 の相対輝度）。

export function parseColor(input) {
  const s = input.trim();
  let m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
  if (m && (s.startsWith("#") || /[a-f]/i.test(m[1]))) {
    let h = m[1];
    if (h.length === 3) h = [...h].map((c) => c + c).join("");
    return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), hex: `#${h.toUpperCase()}` };
  }
  m = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,/]+[\d.]+%?)?\s*\)$/i.exec(s);
  if (m) {
    const rgb = m.slice(1, 4).map(Number);
    if (rgb.some((v) => v > 255)) return null;
    return { rgb, hex: `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}` };
  }
  return null;
}

export function luminance([r, g, b]) {
  const ch = (c) => {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

export function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

export function toHsl([r, g, b]) {
  const [R, G, B] = [r, g, b].map((v) => v / 255);
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}
