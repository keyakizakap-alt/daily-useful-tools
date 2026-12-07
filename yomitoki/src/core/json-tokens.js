// 整形済み JSON を色分け用のトークン列に分ける。描画側は textContent だけで組み立てる。

const RE = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],:])|(\s+)|(.)/gsy;

/** [{t: "key"|"string"|"number"|"literal"|"punct"|"space"|"other", v}] を返す。 */
export function jsonTokens(text) {
  const out = [];
  RE.lastIndex = 0;
  let m;
  while ((m = RE.exec(text))) {
    if (m[1] !== undefined) {
      out.push({ t: m[2] ? "key" : "string", v: m[1] });
      if (m[2]) out.push({ t: "punct", v: m[2] });
    } else if (m[3] !== undefined) out.push({ t: "number", v: m[3] });
    else if (m[4] !== undefined) out.push({ t: "literal", v: m[4] });
    else if (m[5] !== undefined) out.push({ t: "punct", v: m[5] });
    else if (m[6] !== undefined) out.push({ t: "space", v: m[6] });
    else out.push({ t: "other", v: m[7] });
  }
  return out;
}

/** 値をたどって「$.a.b[0]」形式のパスと値の一覧を作る（葉だけ）。 */
export function jsonPaths(value, limit = 300) {
  const rows = [];
  const walk = (v, path) => {
    if (rows.length >= limit) return;
    if (v !== null && typeof v === "object") {
      const entries = Array.isArray(v) ? v.map((x, i) => [`[${i}]`, x]) : Object.entries(v).map(([k, x]) => [/^[A-Za-z_$][\w$]*$/.test(k) ? `.${k}` : `[${JSON.stringify(k)}]`, x]);
      if (entries.length === 0) rows.push([path, Array.isArray(v) ? "[]" : "{}"]);
      for (const [seg, x] of entries) walk(x, path + seg);
    } else {
      rows.push([path, JSON.stringify(v)]);
    }
  };
  walk(value, "$");
  return rows;
}

/** 深さ・キー数・配列数などの概要。 */
export function jsonStats(value) {
  let depth = 0, keys = 0, arrays = 0, objects = 0, leaves = 0;
  const walk = (v, d) => {
    depth = Math.max(depth, d);
    if (Array.isArray(v)) { arrays++; v.forEach((x) => walk(x, d + 1)); }
    else if (v !== null && typeof v === "object") { objects++; const e = Object.entries(v); keys += e.length; e.forEach(([, x]) => walk(x, d + 1)); }
    else leaves++;
  };
  walk(value, 0);
  return { depth, keys, arrays, objects, leaves };
}

/** JSON.parse のエラーから行と列を求める。分からなければ null。 */
export function jsonErrorPosition(text, error) {
  const msg = String(error && error.message);
  let m = /line (\d+) column (\d+)/.exec(msg);
  if (m) return { line: Number(m[1]), column: Number(m[2]) };
  m = /position (\d+)/.exec(msg);
  if (!m) return null;
  const pos = Number(m[1]);
  const before = text.slice(0, pos).split("\n");
  return { line: before.length, column: before[before.length - 1].length + 1 };
}
