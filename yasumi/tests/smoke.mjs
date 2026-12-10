/* ============================================================
   やすみつなぎ — ブラウザ結合スモークテスト
   ------------------------------------------------------------
   file:// で開いた yasumi/index.html に対して、初期表示 → 条件変更 →
   エラー表示 → .ics 保存 → 保存/消去 → スマホ幅の横スクロール → 通信 0 件 を確認する。
   playwright が無い環境では「未実行」として正常終了する。
   実行: npm run smoke
   ============================================================ */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const PAGE = pathToFileURL(path.resolve(import.meta.dirname, '../index.html')).href;

async function loadPlaywright() {
  const candidates = ['playwright'];
  try {
    const globalRoot = execFileSync('npm', ['root', '-g'], { encoding: 'utf-8' }).trim();
    if (globalRoot) candidates.push(pathToFileURL(path.join(globalRoot, 'playwright', 'index.js')).href);
  } catch { /* npm が無い環境は候補を増やさない */ }
  for (const c of candidates) {
    try {
      const mod = await import(c);
      const pw = mod && mod.chromium ? mod : mod && mod.default;
      if (pw && pw.chromium) return pw;
    } catch { /* 次の候補 */ }
  }
  return null;
}

const playwright = await loadPlaywright();
if (!playwright) {
  console.log('skip: playwright が見つからないため、ブラウザスモークは実行しません');
  process.exit(0);
}

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`); }
}

const browser = await playwright.chromium.launch();
try {
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  const external = [];
  const errors = [];
  page.on('request', (req) => { if (!req.url().startsWith('file://') && !req.url().startsWith('blob:')) external.push(req.url()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(PAGE);
  await page.waitForSelector('.block');
  check('初期表示で提案が出る', (await page.locator('.block').count()) > 0);
  check('年間カレンダーが12か月出る', (await page.locator('.month').count()) === 12);

  // 2026年・有給2日・最長連休 → GW 9連休
  await page.selectOption('#year', '2026');
  await page.fill('#leave', '2');
  await page.check('input[name=mode][value=longest]', { force: true });
  await page.waitForFunction(() => document.querySelector('.block .len')?.textContent === '9連休');
  check('最長連休（2026年・有給2日）が 9連休', true);
  check('有給日がカレンダーに 2 日表示される', (await page.locator('.d.leave').count()) === 2);
  check('祝日名が読み上げラベルに入る', (await page.locator('[aria-label*="振替休日"]').count()) >= 1);

  // 会社の休み・不正な行
  await page.click('#more summary');
  await page.fill('#company', '12/29-1/3\n13/40\n2026-08-13〜2026-08-14');
  await page.waitForSelector('#errors li');
  const errText = await page.locator('#errors').innerText();
  check('不正な行に行番号つきのエラーが出る', /2行目/.test(errText), errText);
  check('会社の休みがカレンダーに出る', (await page.locator('.d.company').count()) >= 3);
  check('ISO 形式（2026-08-13〜2026-08-14）がエラーにならず反映される', !/3行目/.test(errText) && (await page.locator('[aria-label^="8月13日"].company').count()) === 1, errText);

  // 有給の不正値
  await page.fill('#leave', '99');
  await page.waitForFunction(() => /1〜40/.test(document.getElementById('summary').textContent));
  check('有給 99 日は日本語のメッセージで止まる', await page.locator('#ics').isDisabled());
  await page.fill('#leave', '5');
  await page.check('input[name=mode][value=total]', { force: true });
  await page.waitForFunction(() => document.querySelectorAll('.block').length > 1);
  check('「合計を最大に」で複数の連休が出る', true);

  // ICS 保存
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ics')]);
  const icsPath = await dl.path();
  const ics = readFileSync(icsPath, 'utf8');
  check('.ics が保存され、VEVENT を含む', dl.suggestedFilename().endsWith('.ics') && ics.includes('BEGIN:VEVENT'), dl.suggestedFilename());

  // 保存 → 再読み込みで復元 → 消去
  await page.check('#remember');
  await page.reload();
  await page.waitForSelector('.block');
  check('保存を選ぶと再読み込み後も条件が残る', (await page.inputValue('#company')).includes('12/29-1/3'));
  await page.click('#clear');
  await page.reload();
  await page.waitForSelector('.block');
  check('「保存した条件を消す」で消える', (await page.inputValue('#company')) === '');

  // 週休日をすべて選ぶ
  await page.click('#more summary');
  for (const i of [1, 2, 3, 4, 5]) await page.check(`input[name=weeklyOff][value="${i}"]`, { force: true });
  await page.waitForFunction(() => /見つかりませんでした/.test(document.getElementById('summary').textContent));
  check('平日が無いときは案内を出す', true);

  // スマホ幅
  const phone = await context.newPage();
  await phone.setViewportSize({ width: 360, height: 760 });
  await phone.goto(PAGE);
  await phone.waitForSelector('.block');
  check('スマホで結果が画面外のとき、下部に要約バーが出る', await phone.locator('#minibar').isVisible());
  check('要約バーに提案の要約が入る', /有給 \d+日 で/.test(await phone.locator('#mini-text').innerText()));
  await phone.click('#mini-go');
  await phone.waitForFunction(() => document.getElementById('result').getBoundingClientRect().top < window.innerHeight);
  await phone.waitForFunction(() => document.getElementById('minibar').hidden);
  check('「提案を見る」で結果まで移動し、バーが消える', true);
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('360px 幅で横スクロールが出ない', overflow <= 0, `はみ出し ${overflow}px`);
  if (process.env.SMOKE_SHOT_DIR) { // 画面の目視確認用（指定したときだけ保存）
    await phone.screenshot({ path: path.resolve(process.env.SMOKE_SHOT_DIR, 'yasumi-phone.png'), fullPage: true });
    await page.screenshot({ path: path.resolve(process.env.SMOKE_SHOT_DIR, 'yasumi-desktop.png'), fullPage: true });
  }

  check('外部への通信が 0 件', external.length === 0, external.join(', '));
  check('JavaScript のエラーが 0 件', errors.length === 0, errors.join(' | '));
} finally {
  await browser.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
