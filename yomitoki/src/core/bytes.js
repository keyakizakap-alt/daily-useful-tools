// バイト列と文字列の変換。ブラウザと Node の両方で動くよう、標準の API だけを使う。

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_INDEX = new Map([...B64].map((c, i) => [c, i]));

/** Base64 / Base64URL を Uint8Array に戻す。読めない文字があれば null。 */
export function base64ToBytes(input) {
  let s = input.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  s = s.replace(/=+$/, "");
  if (s.length % 4 === 1) return null;
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let buf = 0;
  let bits = 0;
  let j = 0;
  for (const c of s) {
    const v = B64_INDEX.get(c);
    if (v === undefined) return null;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[j++] = (buf >> bits) & 0xff;
    }
  }
  return out.subarray(0, j);
}

/** UTF-8 として厳密に読む。不正なバイト列なら null。 */
export function bytesToUtf8(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** 人が読む文字列らしいか（制御文字の割合で判定）。 */
export function isMostlyPrintable(text) {
  if (!text) return false;
  let bad = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0);
    if ((c < 0x20 && c !== 0x0a && c !== 0x0d && c !== 0x09) || (c >= 0x7f && c < 0xa0) || c === 0xfffd) bad++;
  }
  return bad / text.length < 0.02;
}

/** 16進ダンプ（1行16バイト）。 */
export function hexDump(bytes, limit = 256) {
  const rows = [];
  const n = Math.min(bytes.length, limit);
  for (let i = 0; i < n; i += 16) {
    const chunk = bytes.subarray(i, Math.min(i + 16, n));
    const hex = [...chunk].map((b) => b.toString(16).padStart(2, "0")).join(" ");
    const ascii = [...chunk].map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : ".")).join("");
    rows.push(`${i.toString(16).padStart(8, "0")}  ${hex.padEnd(47, " ")}  ${ascii}`);
  }
  return rows.join("\n");
}

const MAGIC = [
  { sig: [0x89, 0x50, 0x4e, 0x47], name: "PNG 画像" },
  { sig: [0xff, 0xd8, 0xff], name: "JPEG 画像" },
  { sig: [0x47, 0x49, 0x46, 0x38], name: "GIF 画像" },
  { sig: [0x25, 0x50, 0x44, 0x46], name: "PDF 文書" },
  { sig: [0x1f, 0x8b], name: "gzip 圧縮" },
  { sig: [0x50, 0x4b, 0x03, 0x04], name: "ZIP 書庫（docx・xlsx・jar を含む）" },
  { sig: [0x52, 0x49, 0x46, 0x46], name: "RIFF（WebP・WAV など）" },
  { sig: [0x30, 0x82], name: "DER 形式（証明書・鍵の可能性）" },
];

/** 先頭のバイトからファイル形式を推定する。 */
export function guessFileType(bytes) {
  for (const m of MAGIC) {
    if (m.sig.every((b, i) => bytes[i] === b)) return m.name;
  }
  return null;
}
