// ブラウザでの結合テスト（手動実行: npm run e2e）。file:// で開き、主要な操作を確かめる。
import { createRequire } from "node:module";
// playwright は devDependency にせず、環境に入っているものを require で使う（ESM の import は NODE_PATH を見ないため）
const { chromium } = createRequire(import.meta.url)("playwright");
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const page_url = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), "..", "src", "index.html")).href;
const shotDir = process.env.SHOT_DIR || null;
const browser = await chromium.launch();
const errors = [];
try {
  for (const [label, viewport, scheme] of [["pc", { width: 1200, height: 900 }, "light"], ["sp", { width: 375, height: 812 }, "dark"]]) {
    const ctx = await browser.newContext({ viewport, colorScheme: scheme });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`${label}: ${m.text()}`); });
    const requests = [];
    page.on("request", (r) => { if (!r.url().startsWith("file:")) requests.push(r.url()); });
    await page.goto(page_url);

    // 初期表示
    assert.match(await page.textContent("#result-body"), /場面と相手を選ぶと/, "初期の案内が出ない。直し方: renderResult の空表示");
    // UC1: 結婚祝い・友人
    await page.locator("label.event", { hasText: "結婚祝い（披露宴に出席）" }).click();
    assert.equal(await page.inputValue("#relation"), "", "相手が自動で選ばれている。直し方: selectEvent で relationId を null にする");
    assert.match(await page.textContent("#result-body"), /相手との関係を選ぶと/, "相手未選択の案内が出ない");
    await page.selectOption("#relation", "friend");
    const r1 = await page.textContent("#result-body");
    assert.match(r1, /30,000円/, "結婚祝い（友人）の目安が出ない。直し方: getGuide / renderResult");
    assert.match(r1, /寿/, "表書き「寿」が出ない");
    assert.equal(await page.isHidden("#religion-field"), true, "結婚祝いで宗教欄が出ている。直し方: selectEvent の hidden 制御");
    assert.equal(await page.locator("#result-body svg").count(), 1, "袋の図が描かれない。直し方: drawEnvelope");
    // UC3: 金額チェック
    await page.fill("#amount", "２万");
    const a1 = await page.textContent("#amount-result");
    assert.match(a1, /金弐萬圓/, "大字が出ない。直し方: renderAmount");
    assert.match(a1, /ペア/, "2万円の補足が出ない");
    assert.match(a1, /目安: /, "メッセージに種類の文字ラベルがない。直し方: msg() の LEVEL_LABEL");
    await page.fill("#amount", "<img src=x onerror=alert(1)>");
    assert.match(await page.textContent("#amount-result"), /数字で入力/, "不正な金額のエラーが出ない");
    assert.equal(await page.locator("#amount-result img").count(), 0, "入力が HTML として解釈された（XSS）");
    assert.equal(await page.getAttribute("#amount", "aria-invalid"), "true", "エラー時に aria-invalid が付かない");
    // UC5: 名前（XSS を含む）
    await page.fill("#name", "<b>山田</b>");
    assert.equal(await page.locator("#result-body b:text('山田')").count(), 0, "名前が HTML として解釈された（XSS）");
    // 10文字の名前でも袋の図の中に収まる
    await page.fill("#name", "あいうえおかきくけこ");
    const fits = await page.evaluate(() => [...document.querySelectorAll("#result-body svg text")].every((t) => { const b = t.getBBox(); return b.y + b.height <= 228; }));
    assert.equal(fits, true, "長い名前が袋の図からはみ出す。直し方: drawEnvelope の nameSize");
    assert.equal(await page.locator("#result-body svg text").count(), 1 + 10, "名前が10文字表示されない（表書き1文字＋名前10文字のはず）");
    // UC2: 香典・宗教切り替え
    await page.locator("label.event", { hasText: "香典（通夜・葬儀）" }).click();
    assert.equal(await page.isVisible("#religion-field"), true, "香典で宗教欄が出ない");
    await page.selectOption("#relation", "colleague");
    await page.selectOption("#religion", "shin");
    assert.match(await page.textContent("#result-body"), /御仏前/, "浄土真宗で御仏前が出ない");
    await page.fill("#amount", "9000");
    assert.match(await page.textContent("#amount-result"), /苦/, "9千円の警告が出ない");
    // キーボード操作: 場面のラジオを矢印キーで移動
    await page.focus("input[name=event][value=koden]");
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.inputValue("input[name=event]:checked"), "hoyo", "矢印キーで場面を変えられない。直し方: ラジオボタンを同じ name でまとめる");
    assert.equal(await page.isVisible("#religion-field"), true, "法要で宗教欄が出ない");
    // 横スクロールが出ない
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, `${label}: 横スクロールが発生。直し方: style.css の幅指定`);
    assert.deepEqual(requests, [], `${label}: 外部通信が発生: ${requests.join(", ")}`);
    if (shotDir) {
      await page.locator("label.event", { hasText: "結婚祝い（披露宴に出席）" }).click();
      await page.selectOption("#relation", "friend");
      await page.fill("#amount", "30000");
      await page.fill("#name", "山田 花子");
      await page.screenshot({ path: join(shotDir, `tsutsumi-${label}.png`), fullPage: true });
    }
    await ctx.close();
  }
  assert.deepEqual(errors, [], `ブラウザでエラー: ${errors.join(" / ")}`);
  console.log("e2e: すべて成功（PC・スマホ幅、ライト・ダーク、file://）");
} finally {
  await browser.close();
}
