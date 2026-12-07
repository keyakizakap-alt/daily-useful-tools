import { jsonErrorPosition, jsonPaths, jsonStats } from "../core/json-tokens.js";

export const json = {
  id: "json",
  label: "JSON",
  name: "JSON データ",
  detect(input) {
    const s = input.trim();
    if (!/^[[{]/.test(s)) return 0;
    try {
      JSON.parse(s);
      return 0.95;
    } catch {
      // 括弧で始まるが壊れている JSON も、直す手がかりを出すため候補に残す
      return /[}\]]$/.test(s) ? 0.55 : 0.4;
    }
  },
  analyze(input) {
    const s = input.trim();
    let value;
    try {
      value = JSON.parse(s);
    } catch (e) {
      const pos = jsonErrorPosition(s, e);
      const lines = s.split("\n");
      const blocks = [{ type: "note", tone: "danger", text: pos ? `${pos.line}行目 ${pos.column}文字目で構文が崩れています。` : "JSON として読めません。" }];
      if (pos) {
        const from = Math.max(0, pos.line - 3);
        const excerpt = lines.slice(from, pos.line).map((l, i) => `${String(from + i + 1).padStart(4)} │ ${l}`).join("\n");
        blocks.push({ type: "code", heading: "崩れている箇所", text: `${excerpt}\n     │ ${" ".repeat(Math.max(0, pos.column - 1))}^` });
      }
      blocks.push({ type: "kv", heading: "よくある原因", rows: [["末尾のカンマ", "最後の要素の後ろに , が残っている"], ["引用符", "キーや文字列が ' で囲まれている（JSON は \" だけ）"], ["コメント", "// や /* */ は JSON では書けない"]] });
      return { title: "JSON", subtitle: "構文エラー", status: { tone: "danger", text: "読めない" }, blocks };
    }
    const st = jsonStats(value);
    const pretty = JSON.stringify(value, null, 2);
    const paths = jsonPaths(value);
    return {
      title: "JSON",
      subtitle: Array.isArray(value) ? `配列・${value.length}件` : typeof value === "object" && value ? `オブジェクト・キー${Object.keys(value).length}個` : "値",
      status: { tone: "success", text: "構文は正しい" },
      metrics: [["深さ", st.depth], ["キー", st.keys], ["配列", st.arrays], ["葉", st.leaves]],
      blocks: [
        { type: "code", heading: "整形", text: pretty, lang: "json", copy: true },
        { type: "code", heading: "1行に圧縮", text: JSON.stringify(value), copy: true, wrap: true },
        { type: "table", heading: `パス一覧${paths.length >= 300 ? "（先頭300件）" : ""}`, columns: ["パス", "値"], rows: paths, mono: true },
      ],
    };
  },
};
