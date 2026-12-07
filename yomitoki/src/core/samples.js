// 空の画面で「読めるもの」の索引に使う見本。実在の秘密情報は含めない。

const b64url = (obj) => {
  const s = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export function buildSamples(now = new Date()) {
  const iat = Math.floor(now.getTime() / 1000) - 3600;
  const jwt = `${b64url({ alg: "RS256", typ: "JWT", kid: "demo-2026" })}.${b64url({ iss: "https://auth.example.com", sub: "user_8f2c", aud: "api", scope: "read:orders", iat, exp: iat + 7200 })}.c2lnbmF0dXJlLW5vdC12ZXJpZmllZA`;
  return [
    { id: "jwt", label: "JWT", example: "eyJhbGciOi…", gives: "期限・クレームの意味・alg の警告", input: jwt },
    { id: "json", label: "JSON", example: '{"order": …}', gives: "整形・圧縮・パス一覧・エラー位置", input: '{"order":{"id":"A-1024","items":[{"sku":"KB-01","qty":2},{"sku":"MS-07","qty":1}],"paid":true,"note":null}}' },
    { id: "url", label: "URL", example: "https://…?utm_source=", gives: "クエリの表・追跡用を除いたURL", input: "https://shop.example.jp/search?q=%E3%82%AD%E3%83%BC%E3%83%9C%E3%83%BC%E3%83%89&sort=new&utm_source=newsletter&utm_medium=email&fbclid=IwAR0demo" },
    { id: "timestamp", label: "UNIX時刻", example: "1765065600", gives: "日本時間・UTC・相対時間", input: String(Math.floor(now.getTime() / 1000) - 86400 * 3) },
    { id: "cron", label: "cron", example: "*/15 9-18 * * 1-5", gives: "日本語の説明・次の5回", input: "*/15 9-18 * * 1-5" },
    { id: "regex", label: "正規表現", example: "/#([A-Z])-(\\d+)/g", gives: "試し打ち・グループ・遅くなる形の警告", input: "/#(?<series>[A-Z])-(?<no>\\d+)/g" },
    { id: "uuid", label: "UUID", example: "0193…-7…", gives: "バージョン・v7 の生成時刻", input: "0193a5b2-7c4e-7d21-9f3a-5e8b1c2d4f60" },
    { id: "color", label: "色コード", example: "#B23C08", gives: "白・黒・地とのコントラスト比", input: "#B23C08" },
    { id: "base64", label: "Base64", example: "eyJ1c2Vy…", gives: "文字列に戻す・ファイル形式の推定", input: "eyJ1c2VyIjoi44Gv44G+44GQ44GhIiwicm9sZSI6ImFkbWluIn0=" },
  ];
}
