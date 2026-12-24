// そらならべ: Service Worker（weather/sw.js）のオフライン起動の検査。
// 本番の vercel.json は cleanUrls のため /weather/index.html は 308 で /weather/ へ飛ぶ。
// リダイレクトを経た応答は画面遷移に使えず、オフラインで開けなくなる（レビュー指摘・tsutsumi と同じ問題）。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const swPath = join(root, "weather", "sw.js");
const sw = readFileSync(swPath, "utf8");
const shell = JSON.parse(sw.match(/const SHELL = (\[[^\]]*\])/)[1]);

test("SHELL のファイルが実在し、.html の URL を含まない", () => {
  const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
  assert.equal(vercel.cleanUrls, true, "前提: vercel.json の cleanUrls が true（変えたならこのテストも見直す）");
  assert.ok(shell.includes("./"), "SHELL に ./ がない（オフラインで開けない）。直し方: SHELL の先頭に \"./\" を入れる");
  for (const f of shell) {
    assert.ok(!f.endsWith(".html"), `SHELL に ${f} がある。本番では 308 になりオフラインの画面遷移に使えない。直し方: ./ のような .html なしの URL にする`);
    const file = join(root, "weather", f === "./" ? "index.html" : f);
    assert.ok(existsSync(file), `SHELL の ${f} が weather/ に存在しない。直し方: SHELL を実ファイルに合わせる`);
  }
  assert.match(sw, /const CACHE = "soranarabe-shell-v\d+"/, "CACHE 名に版番号がない。直し方: soranarabe-shell-vN の形にする");
  assert.notEqual(sw.match(/const CACHE = "([^"]+)"/)[1], "soranarabe-shell-v4",
    "SHELL を変えたのに CACHE の版が v4 のまま。直し方: 版を上げて古いキャッシュを消させる");
  assert.ok(!/caches\.match\(["']\.\/index\.html["']\)/.test(sw),
    "オフライン時の代わりが ./index.html になっている。直し方: caches.match(\"./\") にする");
});

test("通知の受信とタップの処理が残っている", () => {
  assert.match(sw, /addEventListener\("push"/, "push の処理が消えた。直し方: 通知の受信処理を戻す");
  assert.match(sw, /addEventListener\("notificationclick"/, "notificationclick の処理が消えた。直し方: 通知タップの処理を戻す");
});

/* ---------- sw.js を偽物のブラウザ環境で実際に動かす ---------- */
const BASE = "https://example.test/weather/";
function fakeRes(body, { redirected = false, url = BASE } = {}) {
  return {
    ok: true, status: 200, statusText: "OK", type: "basic", redirected, url, body,
    headers: new Headers({ "content-type": "text/html" }),
    clone() { return fakeRes(body, { redirected, url }); },
    blob: async () => new Blob([body]),
  };
}
function load({ online = true, redirectedPaths = new Set() } = {}) {
  const store = new Map(); // パス → 応答
  const key = (r) => new URL(typeof r === "string" ? r : r.url, BASE).pathname;
  const cache = {
    addAll: async (list) => { for (const p of list) store.set(key(p), fakeRes(`body:${key(p)}`, { redirected: redirectedPaths.has(key(p)) })); },
    put: async (r, res) => { store.set(key(r), res); },
  };
  const listeners = {};
  const ctx = {
    self: null, URL, Headers, Blob, Promise,
    Response: class { constructor(body, init) { Object.assign(this, init, { body, redirected: false, isFresh: true }); } static error() { return { error: true }; } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true,
      match: async (r) => store.get(key(r)) },
    fetch: async (r) => { if (!online) throw new TypeError("offline"); return fakeRes(`net:${key(r)}`, { url: r.url }); },
  };
  ctx.self = { location: new URL(BASE + "sw.js"), addEventListener: (t, f) => { listeners[t] = f; },
    skipWaiting: async () => {}, clients: { claim: async () => {} }, registration: {} };
  vm.runInNewContext(sw, ctx, { filename: swPath });
  return { listeners, store, ctx };
}
async function install(env) {
  let p; env.listeners.install({ waitUntil: (x) => { p = x; } }); await p;
}
async function navigate(env, url) {
  let out; env.listeners.fetch({ request: { url, method: "GET", mode: "navigate" }, respondWith: (x) => { out = x; } });
  return out;
}

test("オフラインでキャッシュに無い URL（クエリ付き・スラッシュなし）を開いても ./ の画面が返る", async () => {
  const env = load({ online: true });
  await install(env);
  assert.ok(!env.store.has("/weather/index.html"), "インストール時に index.html を保存している。直し方: SHELL から ./index.html を外す");
  env.ctx.fetch = async () => { throw new TypeError("offline"); };
  for (const url of [BASE + "?utm_source=home", "https://example.test/weather"]) {
    const res = await navigate(env, url);
    assert.ok(res && !res.error, `オフラインで ${url} を開くと画面が返らない。直し方: フォールバックを caches.match("./") にする`);
    assert.equal(res.redirected, false, `${url} にリダイレクト済みの応答を返している（ブラウザが拒否する）`);
    assert.equal(res.body, "body:/weather/", `${url} に ./ 以外の中身を返している`);
  }
});

test("古いキャッシュにリダイレクト済みの応答が残っていても、詰め直して画面遷移に使える形で返す", async () => {
  const env = load({ online: true, redirectedPaths: new Set(["/weather/"]) });
  await install(env);
  env.ctx.fetch = async () => { throw new TypeError("offline"); };
  const res = await navigate(env, BASE + "?x=1");
  assert.ok(res && !res.error, "応答が返らない");
  assert.equal(res.redirected, false, "リダイレクト済みの応答をそのまま返している。直し方: clean() で新しい Response に詰め直す");
  assert.ok(res.isFresh, "新しい Response に詰め直していない");
});

test("オンライン時、リダイレクトを経た応答はキャッシュしない", async () => {
  const env = load({ online: true });
  await install(env);
  env.ctx.fetch = async (r) => fakeRes("moved", { redirected: true, url: r.url });
  await navigate(env, BASE + "other/");
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(!env.store.has("/weather/other/"), "リダイレクト済みの応答を保存した。直し方: res.redirected のときは put しない");
});
