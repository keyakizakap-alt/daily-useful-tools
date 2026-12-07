// 見えない文字や混ざりやすい文字（混入物）を数え、取り除いた文字列を返す。

const RULES = [
  { id: "zw", label: "ゼロ幅文字", re: /[​-‍⁠]/g, fix: "" },
  { id: "bom", label: "BOM（U+FEFF）", re: /﻿/g, fix: "" },
  { id: "bidi", label: "文字の向きを変える制御文字", re: /[‪-‮⁦-⁩]/g, fix: "" },
  { id: "nbsp", label: "ノーブレークスペース", re: / /g, fix: " " },
  { id: "ideo", label: "全角スペース", re: /　/g, fix: " " },
  { id: "ctrl", label: "制御文字", re: /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, fix: "" },
  { id: "quote", label: "曲がった引用符（“ ” ‘ ’）", re: /[“”‘’]/g, fix: (c) => (c === "‘" || c === "’" ? "'" : '"') },
  { id: "fwalnum", label: "全角英数字", re: /[！-～]/g, fix: (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0) },
  { id: "trail", label: "行末の空白", re: /[ \t]+(?=\r?\n|$)/g, fix: "" },
];

/** 検出結果 [{id,label,count,lines:[行番号...]}] を返す。 */
export function scanHygiene(text) {
  const found = [];
  for (const r of RULES) {
    const lines = new Set();
    let count = 0;
    for (const m of text.matchAll(r.re)) {
      count++;
      if (lines.size < 6) lines.add(text.slice(0, m.index).split("\n").length);
    }
    if (count) found.push({ id: r.id, label: r.label, count, lines: [...lines] });
  }
  // 改行コードの混在は数えない。textarea の value は改行を LF にそろえるため、画面からは判別できない。
  return { found };
}

/** 混入物を取り除いた文字列。改行は LF に揃える。全角英数字は ascii にするかを選べる。 */
export function cleanText(text, { halfwidth = true, quotes = true } = {}) {
  let out = text.replace(/\r\n?/g, "\n");
  for (const r of RULES) {
    if (r.id === "fwalnum" && !halfwidth) continue;
    if (r.id === "quote" && !quotes) continue;
    out = out.replace(r.re, r.fix);
  }
  return out;
}

/** 文字数（書記素ではなくコードポイント）、UTF-8 のバイト数、行数。 */
export function textMetrics(text) {
  return {
    chars: [...text].length,
    bytes: new TextEncoder().encode(text).length,
    lines: text === "" ? 0 : text.split(/\r\n|\r|\n/).length,
  };
}
