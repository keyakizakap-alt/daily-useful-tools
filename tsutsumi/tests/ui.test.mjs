// 画面ファイルの静的検査（CSP・XSS・通信の有無）。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const src = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (f) => readFileSync(join(src, f), "utf8");
const html = read("index.html");
const js = { "app.js": read("app.js"), "logic.js": read("logic.js") };

test("CSP で外部通信とインラインスクリプトを禁止している", () => {
  const m = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html);
  assert.ok(m, "CSP のメタタグがない。直し方: src/index.html の head に CSP を追加する");
  for (const d of ["default-src 'none'", "script-src 'self'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'"]) {
    assert.ok(m[1].includes(d), `CSP に ${d} がない。直し方: src/index.html の CSP に追記する`);
  }
  assert.ok(!/unsafe-inline|unsafe-eval/.test(m[1]), "CSP に unsafe-* がある。直し方: インラインの script/style をファイルに移す");
  assert.ok(!/<script>(?!\s*<\/script>)/.test(html) && !/<script(?![^>]*src=)[^>]*>/.test(html), "インライン script がある。直し方: app.js に移す");
  assert.ok(!/\son[a-z]+=/i.test(html), "インラインのイベント属性がある。直し方: addEventListener を使う");
  assert.ok(!/style="/.test(html), "style 属性がある（CSP で無効になる）。直し方: style.css のクラスに移す");
});

test("innerHTML・eval・通信 API・保存 API を使っていない", () => {
  const banned = [/\.innerHTML/, /\.outerHTML/, /insertAdjacentHTML/, /document\.write/, /\beval\(/, /new Function/, /\bfetch\(/, /XMLHttpRequest/, /WebSocket/, /sendBeacon/, /localStorage/, /sessionStorage/, /document\.cookie/, /setAttribute\(\s*["']style/];
  for (const [file, code] of Object.entries(js)) {
    for (const re of banned) {
      assert.ok(!re.test(code), `${file} に ${re} がある。直し方: textContent / createElement で描画し、通信・保存をしない設計に戻す`);
    }
  }
});

test("app.js が参照する ID はすべて index.html にある", () => {
  const ids = [...js["app.js"].matchAll(/getElementById\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(ids.length >= 8, "ID の参照が見つからない。直し方: テストの正規表現か app.js を確認する");
  for (const id of ids) {
    assert.ok(html.includes(`id="${id}"`), `index.html に id="${id}" がない。直し方: index.html に要素を追加するか app.js の参照を直す`);
  }
});

test("外部ファイルを読み込まない（file:// でも動く）", () => {
  assert.ok(!/(src|href)="https?:/.test(html), "外部 URL を読み込んでいる。直し方: ローカルファイルに置き換える");
  assert.ok(!/type="module"/.test(html), "ES Modules は file:// で動かない。直し方: classic script にする");
});
