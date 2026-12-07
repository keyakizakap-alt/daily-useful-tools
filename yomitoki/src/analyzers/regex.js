import { FLAG_TEXT, riskyPatterns, splitLiteral } from "../core/regex.js";

export const SAMPLE_TEXT = "2026-12-07 注文 #A-1024 は user@example.com 宛に発送済み\n2026-12-08 注文 #B-77 は保留";

export const regex = {
  id: "regex",
  label: "正規表現",
  name: "正規表現",
  detect(input) {
    const lit = splitLiteral(input);
    if (!lit) return 0;
    try {
      new RegExp(lit.pattern, lit.flags);
      return 0.9;
    } catch {
      return 0.5;
    }
  },
  analyze(input) {
    const { pattern, flags } = splitLiteral(input);
    try {
      new RegExp(pattern, flags);
    } catch (e) {
      return { title: "正規表現", subtitle: "コンパイルできない", status: { tone: "danger", text: "読めない" }, blocks: [{ type: "note", tone: "danger", text: `JavaScript の RegExp として読めません: ${e.message}` }] };
    }
    const groupCount = new RegExp(`${pattern}|`, flags.replace(/[gy]/g, "")).exec("").length - 1;
    const notes = riskyPatterns(pattern).map((text) => ({ tone: "danger", text }));
    return {
      title: "正規表現",
      subtitle: `グループ${groupCount}個${flags ? `・フラグ ${flags}` : ""}`,
      status: { tone: "success", text: "コンパイルできた" },
      notes,
      blocks: [
        { type: "regex", heading: "試し打ち", pattern, flags, sample: SAMPLE_TEXT },
        ...(flags ? [{ type: "kv", heading: "フラグ", rows: [...flags].map((f) => [f, FLAG_TEXT[f] ?? ""]) }] : []),
        { type: "note", tone: "neutral", text: "JavaScript（ECMAScript）の正規表現として解釈しています。PCRE や Python の re とは、後読みや名前付きグループの書き方が違うことがあります。" },
      ],
    };
  },
};
