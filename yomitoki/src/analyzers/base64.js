import { base64ToBytes, bytesToUtf8, guessFileType, hexDump, isMostlyPrintable } from "../core/bytes.js";

const RE = /^[A-Za-z0-9+/_-]+={0,2}$/;

function decode(input) {
  const s = input.trim().replace(/^data:[^;,]+;base64,/, "").replace(/\s+/g, "");
  if (s.length < 4 || !RE.test(s)) return null;
  const bytes = base64ToBytes(s);
  if (!bytes || bytes.length === 0) return null;
  const text = bytesToUtf8(bytes);
  return { s, bytes, text: text !== null && isMostlyPrintable(text) ? text : null, urlSafe: /[-_]/.test(s) };
}

export const base64 = {
  id: "base64",
  label: "Base64",
  name: "Base64 エンコード",
  detect(input) {
    const d = decode(input);
    if (!d) return 0;
    const hasDataUri = /^data:[^;,]+;base64,/.test(input.trim());
    if (hasDataUri) return 0.95;
    // 普通の英単語も Base64 として読めてしまうため、長さと記号の有無で確からしさを下げる
    const looksEncoded = /[+/=]|[A-Z].*[a-z].*\d|\d.*[A-Z]/.test(d.s);
    if (d.text) return Math.min(0.85, (d.s.length >= 16 ? 0.6 : 0.25) + (looksEncoded ? 0.2 : 0));
    if (guessFileType(d.bytes)) return 0.8;
    return d.s.length >= 24 && looksEncoded ? 0.45 : 0.1;
  },
  analyze(input) {
    const d = decode(input);
    const type = guessFileType(d.bytes);
    const blocks = [];
    const metrics = [["バイト数", d.bytes.length], ["形式", d.urlSafe ? "URL用" : "標準"]];
    if (d.text) {
      blocks.push({ type: "code", heading: "UTF-8 として読んだ文字列", text: d.text, copy: true, wrap: true });
      const t = d.text.trim();
      if (/^[[{]/.test(t)) {
        try {
          JSON.parse(t);
          blocks.push({ type: "action", label: "この文字列を JSON として読み直す", input: t });
        } catch { /* JSON でなければ案内しない */ }
      }
    } else {
      blocks.push({ type: "note", tone: "neutral", text: type ? `中身は ${type} のようです（先頭のバイトから推定）。` : "文字列ではないバイナリです。" });
      blocks.push({ type: "code", heading: `16進ダンプ（先頭${Math.min(256, d.bytes.length)}バイト）`, text: hexDump(d.bytes), copy: true });
    }
    return {
      title: "Base64",
      subtitle: d.text ? "文字列に戻せました" : type ?? "バイナリ",
      status: { tone: "success", text: "復号できた" },
      metrics,
      blocks,
    };
  },
};
