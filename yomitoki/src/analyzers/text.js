import { textMetrics } from "../core/hygiene.js";

// どの型にも当てはまらないときの受け皿。文字数とエンコードの読み替えだけを出す。
export const text = {
  id: "text",
  label: "テキスト",
  name: "ただの文字列",
  detect(input) {
    return input.trim() ? 0.05 : 0;
  },
  analyze(input) {
    const m = textMetrics(input);
    const enc = (s) => {
      try { return encodeURIComponent(s); } catch { return "（変換できない文字を含む）"; }
    };
    const b64 = (() => {
      const bytes = new TextEncoder().encode(input);
      let bin = "";
      bytes.forEach((b) => { bin += String.fromCharCode(b); });
      return typeof btoa === "function" ? btoa(bin) : "";
    })();
    return {
      title: "テキスト",
      subtitle: "決まった型は見つかりませんでした",
      status: { tone: "neutral", text: `${m.chars}文字` },
      metrics: [["文字", m.chars], ["バイト", m.bytes], ["行", m.lines]],
      blocks: [
        { type: "code", heading: "Base64 にする", text: b64, copy: true, wrap: true },
        { type: "code", heading: "URL 用にエンコードする", text: enc(input), copy: true, wrap: true },
      ],
    };
  },
};
