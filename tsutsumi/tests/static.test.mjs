// つつみかた: 画面ファイルの静的検査（XSS につながる API の不使用、CSP、参照ファイルの存在）。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

test("app.js / engine.js が危険な API を使っていない", () => {
  for (const file of ["src/app.js", "src/engine.js"]) {
    const code = read(file);
    for (const pattern of [/\.innerHTML\b/, /\.outerHTML\b/, /insertAdjacentHTML/, /\beval\s*\(/, /new\s+Function\s*\(/, /document\.write/, /setAttribute\(\s*["']on/i]) {
      assert.ok(!pattern.test(code), `${file} に ${pattern} がある。直し方: createElement と textContent で描画する`);
    }
    assert.ok(!/fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/.test(code), `${file} が通信している。直し方: 通信ゼロの方針（docs/architecture.md §4）に従い削除する`);
    assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(code), `${file} が保存している。直し方: 保存しない方針に従い削除する`);
  }
});

test("index.html に厳しい CSP があり、インラインスクリプトがない", () => {
  const html = read("index.html");
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(csp, "CSP の meta がない。直し方: index.html の head に追加する");
  for (const d of ["default-src 'none'", "script-src 'self'", "base-uri 'none'", "form-action 'none'"]) {
    assert.ok(csp[1].includes(d), `CSP に ${d} がない`);
  }
  assert.ok(!/unsafe-inline|unsafe-eval/.test(csp[1]), "CSP に unsafe-* がある。直し方: インラインのスクリプト・スタイルを外部ファイルへ移す");
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), "インラインの <script> がある");
  assert.ok(!/\sstyle="/.test(html), "style 属性がある（CSP の style-src 'self' で無効になる）");
  assert.ok(!/\son[a-z]+="/.test(html), "インラインのイベントハンドラ属性がある");
});

test("index.html が参照するファイルと要素 ID が存在する", () => {
  const html = read("index.html");
  for (const [, src] of html.matchAll(/(?:src|href)="(src\/[^"]+)"/g)) {
    assert.ok(existsSync(join(root, src)), `${src} が存在しない`);
  }
  const app = read("src/app.js");
  for (const [, id] of app.matchAll(/\$\("([\w-]+)"\)/g)) {
    assert.ok(html.includes(`id="${id}"`), `app.js が参照する #${id} が index.html にない。直し方: ID をそろえる`);
  }
  assert.match(html, /<html lang="ja">/, "lang=ja がない");
});

// WCAG の相対輝度によるコントラスト比
function contrast(hex1, hex2) {
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(hex1), lum(hex2)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

test("文字色のコントラストが 4.5:1 以上（ライト・ダーク）（レビュー #14）", () => {
  const css = read("src/styles.css");
  const blocks = [css.slice(0, css.indexOf("@media (prefers-color-scheme: dark)")), css.slice(css.indexOf("@media (prefers-color-scheme: dark)"))];
  for (const [i, block] of blocks.entries()) {
    const v = (name) => block.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`))?.[1];
    for (const fg of ["text", "text-2", "text-3"]) {
      for (const bg of ["bg", "surface", "surface-2"]) {
        const ratio = contrast(v(fg), v(bg));
        assert.ok(ratio >= 4.5, `${i ? "ダーク" : "ライト"}: --${fg} と --${bg} の比が ${ratio.toFixed(2)}。直し方: styles.css の --${fg} を濃く（ダークでは明るく）する`);
      }
    }
  }
});

test("読み上げ領域は1か所で、結果カードと金額チェックに aria-live がない（レビュー #3）", () => {
  const html = read("index.html");
  assert.equal((html.match(/aria-live=/g) || []).length, 1, "aria-live は #live だけに付ける");
  assert.match(html, /id="live"[^>]*role="status"/);
});
