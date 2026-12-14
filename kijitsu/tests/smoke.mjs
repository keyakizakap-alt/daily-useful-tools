// きじつナビ: 画面の動作確認（Playwright）。npm test には含めない（ブラウザが必要なため）。
// 実行: node kijitsu/tests/smoke.mjs  （終了コード0で合格）
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css" };

const server = http.createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
  const file = join(root, p === "" ? "index.html" : p);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); console.log(`${ok ? "ok  " : "NG  "} ${msg}`); };

const browser = await chromium.launch();
for (const vp of [{ width: 390, height: 844, name: "スマホ" }, { width: 1280, height: 900, name: "PC" }]) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(base);

  // 支払期日
  await page.fill("#due-receipt", "2026-12-15");
  await page.click('[data-preset="end,1,end"]');
  const hero = await page.textContent("#due-result .hero-value");
  check(hero === "2027年1月29日(金)", `[${vp.name}] 月末締め翌月末払い・12/15受領 → 2027/1/29(金)（実際: ${hero}）`);
  check((await page.textContent("#due-result")).includes("日曜日のため、前の営業日"), `[${vp.name}] 休日でずらした理由が出る`);

  await page.fill("#due-receipt", "2026-07-01");
  await page.click('[data-preset="end,1,end"]');
  check(await page.isVisible("#due-result .limit.caution"), `[${vp.name}] 7/1受領・翌月末払いは『2か月以内・要確認』の表示`);
  check((await page.textContent("#status")).includes("62 日目"), `[${vp.name}] 読み上げ用の要約が入る`);
  await page.fill("#due-receipt", "2026-05-31");
  await page.selectOption("#due-offset", "0");
  await page.click("#due-form .primary");
  check((await page.textContent("#due-result")).includes("受領日より前"), `[${vp.name}] 前倒しで受領日より前になると警告`);
  await page.fill("#due-receipt", "2026-12-15");
  await page.click('[data-preset="end,2,end"]');
  check(await page.isVisible("#due-result .limit.warn"), `[${vp.name}] 翌々月末払いで60日超の警告が出る`);

  await page.selectOption("#due-closing", "20");
  await page.selectOption("#due-offset", "0");
  await page.selectOption("#due-payday", "10");
  await page.click("#due-form .primary");
  check(await page.isVisible("#due-error"), `[${vp.name}] 20日締め当月10日払いでエラー表示`);

  // ICS ダウンロード
  await page.click('[data-preset="end,1,end"]');
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#due-result .ghost")]);
  check(/^shiharai-2027-01-29\.ics$/.test(dl.suggestedFilename()), `[${vp.name}] .ics の保存（${dl.suggestedFilename()}）`);

  // 営業日
  await page.click("#tab-biz");
  await page.fill("#biz-start", "2026-12-28");
  await page.fill("#biz-n", "3");
  await page.click("#biz-form .primary");
  check((await page.textContent("#biz-result .hero-value")) === "2027年1月4日(月)", `[${vp.name}] 12/28の3営業日後 → 1/4`);

  await page.click("#biz-form summary");
  await page.fill("#biz-extra", "2027-01-04 仕事始め休み");
  await page.click("#biz-form .primary");
  check((await page.textContent("#biz-result .hero-value")) === "2027年1月5日(火)", `[${vp.name}] 独自休業日を反映 → 1/5`);

  await page.fill("#biz-extra", "<img src=x onerror=alert(1)>");
  await page.click("#biz-form .primary");
  check(await page.isVisible("#biz-error"), `[${vp.name}] 不正な休業日の行でエラー表示`);
  check((await page.locator("img").count()) === 0, `[${vp.name}] 入力がHTMLとして描画されない`);
  await page.fill("#biz-extra", "");

  await page.check('input[name="biz-mode"][value="count"]');
  await page.fill("#biz-start", "2026-12-25");
  await page.fill("#biz-end", "2027-01-08");
  await page.click("#biz-form .primary");
  check((await page.textContent("#biz-result .hero-value")) === "8 営業日", `[${vp.name}] 12/25〜1/8 は 8 営業日`);

  // 祝日一覧
  await page.click("#tab-hol");
  await page.fill("#hol-year", "2026");
  await page.dispatchEvent("#hol-year", "change");
  check((await page.locator(".hol-list li").count()) === 18, `[${vp.name}] 2026年の祝日は18日`);
  await page.fill("#hol-year", "1999");
  await page.dispatchEvent("#hol-year", "change");
  check(await page.isVisible("#hol-error"), `[${vp.name}] 範囲外の年でエラー表示`);

  // 横スクロールが出ない
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check(!overflow, `[${vp.name}] 横スクロールが出ない`);

  // 書き換えられた保存値でも空の選択肢にならない
  await page.evaluate(() => localStorage.setItem("kijitsu-navi:v1", JSON.stringify({ offset: null, closing: "<b>", adjust: 9 })));
  await page.reload();
  check((await page.inputValue("#due-offset")) === "1" && (await page.inputValue("#due-closing")) === "end", `[${vp.name}] 壊れた保存値は既定値に戻す`);
  check(!(await page.isVisible("#due-error")), `[${vp.name}] 壊れた保存値でエラーを出さない`);
  await page.click("#tab-hol");

  // 再読み込みでタブと設定を復元
  await page.reload();
  check((await page.getAttribute("#tab-hol", "aria-selected")) === "true", `[${vp.name}] 再読み込みで最後のタブを復元`);

  await page.screenshot({ path: join(process.env.SHOT_DIR || root, `smoke-${vp.width}.png`), fullPage: true }).catch(() => {});
  check(errors.length === 0, `[${vp.name}] コンソールエラーなし ${errors.join(" / ")}`);
  await page.close();
}
await browser.close();
server.close();
if (failures.length) { console.error(`\n${failures.length} 件失敗。直し方: 上の NG の項目を src/app.js で確認する`); process.exit(1); }
console.log("\nすべて合格");
