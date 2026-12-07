// 正規表現の試し打ち。一致の位置とグループを返す（描画は ui 側）。

export const FLAG_TEXT = {
  g: "すべての一致を探す",
  i: "大文字と小文字を区別しない",
  m: "^ と $ を各行の先頭・末尾に合わせる",
  s: ". が改行にも一致する",
  u: "Unicode のコードポイント単位で扱う",
  v: "Unicode の集合演算を使う（u の拡張）",
  y: "lastIndex の位置からだけ探す",
  d: "グループの位置も記録する",
};

/** "/pattern/flags" を分解する。形が違えば null。 */
export function splitLiteral(input) {
  const m = /^\/((?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n])+)\/([dgimsuvy]*)$/.exec(input.trim());
  return m ? { pattern: m[1], flags: m[2] } : null;
}

/** 入れ子の量指定子など、極端に遅くなりやすい形を探す。 */
export function riskyPatterns(pattern) {
  const out = [];
  if (/\((?:[^()\\]|\\.)*[+*](?:[^()\\]|\\.)*\)[+*{]/.test(pattern)) out.push("量指定子が入れ子になっています（例: (a+)+）。一致しない入力で処理が極端に遅くなることがあります。");
  if (/\.\*.*\.\*/.test(pattern) && !/^\^/.test(pattern)) out.push(".* が複数あり、先頭の ^ がありません。長い入力で遅くなりやすい形です。");
  return out;
}

/** text への一致を最大 limit 件返す。 */
export function findMatches(pattern, flags, text, limit = 500) {
  const re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
  const out = [];
  let m;
  while ((m = re.exec(text)) && out.length < limit) {
    out.push({ index: m.index, value: m[0], groups: m.slice(1), named: m.groups ?? null });
    if (m[0] === "") re.lastIndex++;
  }
  return out;
}
