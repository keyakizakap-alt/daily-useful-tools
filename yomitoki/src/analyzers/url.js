const TRACKING = /^(utm_[a-z]+|fbclid|gclid|gbraid|wbraid|yclid|msclkid|mc_cid|mc_eid|_ga|_gl|igshid|ref_src|spm)$/i;

function safeDecode(s) {
  try {
    return decodeURIComponent(s.replace(/\+/g, " "));
  } catch {
    return s;
  }
}

function parse(input) {
  const s = input.trim();
  if (/\s/.test(s) || !/^[a-z][a-z0-9+.-]*:/i.test(s)) return null;
  try {
    return new URL(s);
  } catch {
    return null;
  }
}

export const url = {
  id: "url",
  label: "URL",
  name: "URL",
  detect(input) {
    const u = parse(input);
    if (u) return /^https?:$/.test(u.protocol) ? 0.95 : 0.6;
    return /%[0-9A-Fa-f]{2}/.test(input) ? 0.7 : 0;
  },
  analyze(input) {
    const u = parse(input);
    if (!u) {
      const decoded = safeDecode(input.trim());
      return {
        title: "URL",
        subtitle: "%エンコードされた文字列",
        status: { tone: "success", text: "復号できた" },
        blocks: [
          { type: "code", heading: "復号した文字列", text: decoded, copy: true, wrap: true },
          { type: "code", heading: "エンコードし直した形（encodeURIComponent）", text: encodeURIComponent(decoded), copy: true, wrap: true },
        ],
      };
    }
    const params = [...u.searchParams.entries()];
    const tracking = params.filter(([k]) => TRACKING.test(k));
    const rows = [
      ["スキーム", u.protocol.replace(/:$/, "")],
      ["ホスト", u.hostname],
      ["ポート", u.port || "（既定）"],
      ["パス", safeDecode(u.pathname)],
      ["フラグメント", u.hash ? safeDecode(u.hash.slice(1)) : "なし"],
    ];
    if (u.username) rows.splice(2, 0, ["ユーザー情報", `${u.username}${u.password ? ":＊＊＊" : ""}`]);
    const parts = [{ text: u.protocol.replace(/:$/, ""), label: "スキーム", tone: "key" }, { text: u.host ? "://" : ":", sep: true }];
    if (u.host) parts.push({ text: u.host, label: "ホスト", tone: "string" });
    if (u.pathname && u.pathname !== "/") parts.push({ text: safeDecode(u.pathname), label: "パス", tone: "literal" });
    else if (u.host) parts.push({ text: "/", sep: true });
    if (u.search) parts.push({ text: "?", sep: true }, { text: safeDecode(u.search.slice(1)), label: `クエリ ${params.length}件`, tone: "number" });
    if (u.hash) parts.push({ text: "#", sep: true }, { text: safeDecode(u.hash.slice(1)), label: "フラグメント", tone: "key" });
    const blocks = [{ type: "parts", heading: "分解", parts }, { type: "kv", heading: "構成", rows, mono: true }];
    if (params.length) {
      blocks.push({ type: "table", heading: `クエリ（${params.length}件）`, columns: ["名前", "値（復号後）", ""], rows: params.map(([k, v]) => [k, v, TRACKING.test(k) ? "追跡用" : ""]), mono: [0, 1] });
    }
    const notes = [];
    if (u.password) notes.push({ tone: "danger", text: "URL にパスワードが含まれています。共有やログへの記録に注意してください。" });
    if (u.protocol === "http:" && !/^(localhost|127\.|\[::1\])/.test(u.hostname)) notes.push({ tone: "neutral", text: "暗号化されていない http です。" });
    if (/^xn--|\.xn--/.test(u.hostname)) notes.push({ tone: "danger", text: "国際化ドメイン（xn--）です。見た目の似た偽のドメインでないか確かめてください。" });
    if (tracking.length) {
      const clean = new URL(u.href);
      tracking.forEach(([k]) => clean.searchParams.delete(k));
      blocks.push({ type: "code", heading: `追跡用パラメータ${tracking.length}件を除いたURL`, text: clean.href, copy: true, wrap: true });
    }
    blocks.push({ type: "code", heading: "復号した全体", text: safeDecode(u.href), copy: true, wrap: true });
    return {
      title: "URL",
      subtitle: u.hostname || u.protocol,
      status: { tone: "success", text: `クエリ${params.length}件` },
      notes,
      blocks,
    };
  },
};
