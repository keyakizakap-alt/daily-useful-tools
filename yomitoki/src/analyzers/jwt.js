import { base64ToBytes, bytesToUtf8 } from "../core/bytes.js";
import { formatJst, relative } from "../core/time.js";

const PART = /^[A-Za-z0-9_-]+$/;

const CLAIMS = {
  iss: "発行者",
  sub: "主体（ユーザーID など）",
  aud: "受け手",
  exp: "有効期限",
  nbf: "有効になる時刻",
  iat: "発行時刻",
  jti: "トークンID",
  scope: "権限の範囲",
  scp: "権限の範囲",
  azp: "認可されたクライアント",
  nonce: "リプレイ防止の値",
  email: "メールアドレス",
  name: "名前",
  roles: "役割",
  tid: "テナントID",
  client_id: "クライアントID",
};

const ALG = {
  HS256: "HMAC-SHA256（共有鍵）", HS384: "HMAC-SHA384（共有鍵）", HS512: "HMAC-SHA512（共有鍵）",
  RS256: "RSA-SHA256（公開鍵）", RS384: "RSA-SHA384（公開鍵）", RS512: "RSA-SHA512（公開鍵）",
  PS256: "RSA-PSS-SHA256（公開鍵）", ES256: "ECDSA P-256（公開鍵）", ES384: "ECDSA P-384（公開鍵）",
  EdDSA: "EdDSA（公開鍵）", none: "署名なし",
};

function decodePart(part) {
  const bytes = base64ToBytes(part);
  if (!bytes) return null;
  const text = bytesToUtf8(bytes);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function split(input) {
  const s = input.trim().replace(/^Bearer\s+/i, "");
  const parts = s.split(".");
  if (parts.length !== 3 || !parts.slice(0, 2).every((p) => PART.test(p)) || !(parts[2] === "" || PART.test(parts[2]))) return null;
  return parts;
}

export const jwt = {
  id: "jwt",
  label: "JWT",
  name: "JSON Web Token",
  detect(input) {
    const parts = split(input);
    if (!parts) return 0;
    const header = decodePart(parts[0]);
    return header && typeof header === "object" && "alg" in header ? 0.99 : 0;
  },
  analyze(input, { now = new Date() } = {}) {
    const [h, p, sig] = split(input);
    const header = decodePart(h);
    const payload = decodePart(p) ?? {};
    const blocks = [];
    const notes = [];
    let status = { tone: "neutral", text: "期限の指定なし" };

    if (header.alg === "none" || sig === "") {
      notes.push({ tone: "danger", text: "署名がありません（alg: none）。受け入れる側で拒否しないと、誰でも中身を書き換えられます。" });
    }

    const timeRows = [];
    for (const key of ["exp", "nbf", "iat"]) {
      if (typeof payload[key] === "number") {
        const d = new Date(payload[key] * 1000);
        timeRows.push([`${key}（${CLAIMS[key]}）`, formatJst(d), relative(d, now)]);
      }
    }
    if (typeof payload.exp === "number") {
      const left = payload.exp * 1000 - now.getTime();
      status = left > 0
        ? { tone: "success", text: `有効・あと${relative(new Date(payload.exp * 1000), now).replace("後", "")}` }
        : { tone: "danger", text: `期限切れ・${relative(new Date(payload.exp * 1000), now)}` };
    }
    if (typeof payload.nbf === "number" && payload.nbf * 1000 > now.getTime()) {
      notes.push({ tone: "danger", text: "まだ有効になっていません（nbf が未来）。" });
    }
    if (typeof payload.iat === "number" && typeof payload.exp === "number") {
      const hours = (payload.exp - payload.iat) / 3600;
      if (hours > 24 * 30) notes.push({ tone: "neutral", text: `有効期間が約${Math.round(hours / 24)}日と長めです。アクセストークンなら短くするのが一般的です。` });
    }

    blocks.push({ type: "parts", heading: "分解", parts: [
      { text: h, label: "ヘッダー", tone: "key" }, { text: ".", sep: true },
      { text: p, label: "ペイロード", tone: "string" }, { text: ".", sep: true },
      { text: sig || "（空）", label: "署名", tone: sig ? "number" : "danger" },
    ] });
    if (typeof payload.iat === "number" && typeof payload.exp === "number" && payload.exp > payload.iat) {
      blocks.push({ type: "span", heading: "有効期間", start: payload.iat * 1000, end: payload.exp * 1000, now: now.getTime(), startLabel: "発行 iat", endLabel: "期限 exp" });
    }
    if (timeRows.length) blocks.push({ type: "table", heading: "時刻", columns: ["クレーム", "日本時間", "いまから"], rows: timeRows });

    const claimRows = Object.entries(payload)
      .filter(([k]) => !["exp", "nbf", "iat"].includes(k))
      .map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v), CLAIMS[k] ?? ""]);
    if (claimRows.length) blocks.push({ type: "table", heading: "クレーム", columns: ["名前", "値", "意味"], rows: claimRows, mono: [0, 1] });

    blocks.push({ type: "code", heading: "ペイロード", text: JSON.stringify(payload, null, 2), lang: "json", copy: true });
    blocks.push({ type: "code", heading: "ヘッダー", text: JSON.stringify(header, null, 2), lang: "json", copy: true });
    blocks.push({ type: "note", tone: "neutral", text: "署名は検証していません。中身を読んだだけで、本物かどうかは鍵を持つ側でしか確かめられません。" });

    return {
      title: "JWT",
      subtitle: `${ALG[header.alg] ?? header.alg}${header.kid ? `・kid ${header.kid}` : ""}`,
      status,
      notes,
      blocks,
    };
  },
};
