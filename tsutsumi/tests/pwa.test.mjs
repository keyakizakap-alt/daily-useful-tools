// つつみかた: スマホアプリ（PWA）として配布するための検査。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

function pngSize(p) {
  const buf = readFileSync(join(root, p));
  assert.equal(buf.toString("ascii", 1, 4), "PNG", `${p} が PNG ではない。直し方: tools/make_icons.py で作り直す`);
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

test("manifest にインストールに必要な項目がそろい、アイコンが実在して寸法が合う", () => {
  const m = JSON.parse(read("manifest.webmanifest"));
  for (const k of ["name", "short_name", "start_url", "scope", "display", "icons", "theme_color", "background_color", "lang"]) {
    assert.ok(m[k], `manifest に ${k} がない。直し方: manifest.webmanifest に追加する`);
  }
  assert.equal(m.display, "standalone");
  assert.equal(m.lang, "ja");
  assert.ok(m.short_name.length <= 12, "short_name はホーム画面で切れないよう12文字以内");
  const sizes = new Set();
  for (const icon of m.icons) {
    assert.ok(existsSync(join(root, icon.src)), `${icon.src} がない`);
    const [w, h] = pngSize(icon.src);
    assert.equal(`${w}x${h}`, icon.sizes, `${icon.src} の実寸 ${w}x${h} が manifest の ${icon.sizes} と違う`);
    sizes.add(icon.sizes);
  }
  assert.ok(sizes.has("192x192") && sizes.has("512x512"), "192px と 512px のアイコンが必要");
  assert.ok(m.icons.some((i) => i.purpose === "maskable"), "Android 用の maskable アイコンが必要");
  assert.deepEqual(pngSize("icons/apple-touch-icon.png"), [180, 180], "iOS のホーム画面用アイコンは 180x180");
});

test("Service Worker が事前に保存するファイルがすべて実在し、画面のファイルを漏れなく含む", () => {
  const sw = read("sw.js");
  const shell = [...sw.matchAll(/"\.\/([^"]*)"/g)].map((m) => m[1]);
  assert.match(sw, /const CACHE = "tsutsumi-shell-v\d+"/, "CACHE 名に版番号を付ける");
  for (const f of shell) {
    assert.ok(existsSync(join(root, f, f === "" || f.endsWith("/") ? "index.html" : "")), `sw.js の SHELL にある ${f} が存在しない。直し方: SHELL を実ファイルに合わせる`);
  }
  const needed = ["", "privacy/", "manifest.webmanifest",
    ...readdirSync(join(root, "src")).map((f) => `src/${f}`),
    ...readdirSync(join(root, "icons")).map((f) => `icons/${f}`)];
  for (const f of needed) {
    assert.ok(shell.includes(f), `${f} が sw.js の SHELL にない（オフラインで開けない）。直し方: SHELL に追加し CACHE の版を上げる`);
  }
  assert.ok(!/fetch\([^)]*https?:/.test(sw), "外部への通信をしない");
  // 本番は cleanUrls のため .html はリダイレクトになり、オフラインの画面遷移に使えない（レビュー指摘）
  assert.ok(!shell.some((f) => f.endsWith(".html")), "SHELL に .html の URL がある。直し方: ./ や ./privacy/ のような .html なしの URL にする");
  assert.match(sw, /c\.put\(url\.pathname/, "実行時のキャッシュはクエリを除いた URL で、SHELL のファイルだけにする");
});

test("index.html が PWA の部品を読み込み、CSP が manifest と Service Worker を許可する", () => {
  const html = read("index.html");
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.ok(csp.includes("manifest-src 'self'"), "CSP に manifest-src 'self' がない");
  assert.ok(csp.includes("worker-src 'self'"), "CSP に worker-src 'self' がない");
  for (const [, href] of html.matchAll(/<link [^>]*href="([^"]+)"/g)) {
    if (href.startsWith("http") || href.startsWith("../")) continue;
    assert.ok(existsSync(join(root, href)), `index.html が参照する ${href} がない`);
  }
  assert.match(html, /rel="manifest"/);
  assert.match(html, /rel="apple-touch-icon"/);
  assert.match(html, /viewport-fit=cover/, "iPhone の切り欠きに対応する viewport-fit=cover がない");
  assert.match(html, /href="privacy\/"/, "プライバシーポリシーへのリンクがない（ストア申請で必要）");
  for (const file of ["index.html", "privacy/index.html"]) {
    for (const [, href] of read(file).matchAll(/<a [^>]*href="([^"]+)"/g)) {
      assert.ok(!href.endsWith(".html"), `${file} のリンク ${href} が .html で終わる。直し方: 本番の cleanUrls に合わせて .html なしにする`);
    }
  }
  assert.match(read("src/app.js"), /serviceWorker\.register\("sw\.js"/, "app.js が Service Worker を登録していない");
});

test("プライバシーポリシーがあり、厳しい CSP で、取得しない情報を明記している", () => {
  const html = read("privacy/index.html");
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.ok(csp.includes("default-src 'none'") && !/unsafe-/.test(csp), "privacy/index.html の CSP を厳しくする");
  for (const word of ["取得する情報", "送信せず", "キャッシュ", "お問い合わせ", "制定日"]) {
    assert.ok(html.includes(word), `プライバシーポリシーに「${word}」がない`);
  }
  assert.ok(!/<script/.test(html), "privacy/index.html にスクリプトは不要");
});

test("配信設定: sw.js と manifest はキャッシュせず、開発用ファイルは配信しない", () => {
  const vercel = JSON.parse(readFileSync(join(root, "..", "vercel.json"), "utf8"));
  const sw = vercel.headers.find((h) => h.source === "/tsutsumi/sw.js");
  assert.ok(sw && sw.headers.some((h) => h.key === "Cache-Control" && h.value.includes("max-age=0")),
    "vercel.json に /tsutsumi/sw.js の Cache-Control: max-age=0 がない（更新が端末に届かなくなる）");
  const ignore = readFileSync(join(root, "..", ".vercelignore"), "utf8");
  for (const p of ["/tsutsumi/tools", "/tsutsumi/tests", "/tsutsumi/docs"]) {
    assert.ok(ignore.includes(p), `.vercelignore に ${p} がない`);
  }
});
