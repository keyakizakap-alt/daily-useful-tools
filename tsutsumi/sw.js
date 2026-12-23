/* つつみかた — Service Worker
 *   アプリ本体のファイルだけを端末にキャッシュし、電波がなくても開けるようにする。
 *   入力した内容は扱わない（このアプリは入力を送信も保存もしない）。
 *   ファイルを変えたら CACHE の版を上げる（tests/pwa.test.mjs が SHELL の中身を検査する）。
 *   ページは「.html なし」の URL で持つ。本番の vercel.json は cleanUrls のため
 *   index.html / privacy.html へのアクセスはリダイレクトになり、リダイレクトされた応答は
 *   画面遷移に使えない（オフラインで開けなくなる）。
 */
const CACHE = "tsutsumi-shell-v2";
const SHELL = [
  "./",
  "./privacy/",
  "./src/app.js",
  "./src/engine.js",
  "./src/styles.css",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png",
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("tsutsumi-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const SHELL_PATHS = new Set(SHELL.map((p) => new URL(p, self.location.href).pathname));

// リダイレクトを経た応答は画面遷移に使えないため、中身だけを詰め直して返す
function clean(res) {
  if (!res || !res.redirected) return res;
  return res.blob().then((body) => new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers }));
}

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // 同じオリジンの、このアプリの範囲（scope）のファイルだけを扱う
  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;

  // ネットワーク優先・失敗したらキャッシュ（更新をすぐ反映しつつ、オフラインでも開ける）
  ev.respondWith(
    fetch(req)
      .then((res) => {
        // アプリ本体のファイルだけを、クエリを除いた URL で更新する（任意の URL を溜め込まない）
        if (res && res.ok && res.type === "basic" && !res.redirected && SHELL_PATHS.has(url.pathname)) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(url.pathname, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true })
          .then((hit) => hit || (req.mode === "navigate" ? caches.match("./") : null))
          .then((hit) => (hit ? clean(hit) : Response.error())),
      ),
  );
});
