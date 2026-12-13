// やすみつなぎ: 入力解析・最適化・ICS のテスト。assert のメッセージには「直し方」を書く。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const H = require('../holidays.js');
const P = require('../planner.js');
const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');

const D = (s) => { const [y, m, d] = s.split('-').map(Number); return H.toDay(y, m, d); };
const iso = (day) => H.formatISO(day);
const base = (over = {}) => ({
  period: P.periodOf(2026, 1), weeklyOff: [0, 6], includeHolidays: true,
  companyRanges: [], blockedRanges: [], leaveDays: 5, mode: 'total', ...over,
});

/* ---------------- 入力の解析 ---------------- */

test('年を省いた「12/29-1/3」は毎年の休みとして、前年末と当年末の両方に当てはまる', () => {
  const { ranges, errors } = P.parseRanges('12/29-1/3', P.periodOf(2027, 1));
  assert.deepEqual(errors, [], '正しい入力をエラーにしている。直し方: parseRanges の SEP と parseDateToken を確認する');
  const got = ranges.map((r) => `${iso(r.start)}..${iso(r.end)}`);
  assert.deepEqual(got, ['2026-12-29..2027-01-03', '2027-12-29..2028-01-03'], `年またぎの毎年の休みがずれている（${got}）。直し方: 年を省いた行のループ（y0 - 1 から y1）と wraps を確認する`);
});

test('全角数字・「〜」・「月日」表記・# メモを読める', () => {
  const { ranges, errors } = P.parseRanges('８／１３〜８／１５ # お盆\n2027年5月6日\n5月1日から5月2日', P.periodOf(2027, 1));
  assert.deepEqual(errors, [], `エラーになった: ${JSON.stringify(errors)}。直し方: NFKC 正規化と parseDateToken の正規表現を確認する`);
  const got = ranges.map((r) => `${iso(r.start)}..${iso(r.end)}`);
  assert.ok(got.includes('2027-08-13..2027-08-15'), `全角の 8/13〜8/15 が読めていない（${got}）。直し方: normalize('NFKC') を確認する`);
  assert.ok(got.includes('2027-05-06..2027-05-06'), `年つきの単日が読めていない（${got}）。直し方: 年月日の正規表現を確認する`);
  assert.ok(got.includes('2027-05-01..2027-05-02'), `「から」区切りが読めていない（${got}）。直し方: SEP に「から」があるか確認する`);
});

test('年つきの ISO 形式（2027-08-13〜2027-08-16）と、片方だけ年つきの範囲を読める', () => {
  const period = P.periodOf(2027, 1);
  for (const [text, want] of [
    ['2027-08-13〜2027-08-16', '2027-08-13..2027-08-16'],
    ['2027-08-13', '2027-08-13..2027-08-13'],
    ['2027-8-13 - 2027-8-16', '2027-08-13..2027-08-16'],
    ['2027-12-29〜1/3', '2027-12-29..2028-01-03'],
  ]) {
    const { ranges, errors } = P.parseRanges(text, period);
    assert.deepEqual(errors, [], `「${text}」がエラーになった: ${JSON.stringify(errors)}。直し方: LINE_RE が日付内の「-」で区切っていないか確認する`);
    assert.deepEqual(ranges.map((r) => `${iso(r.start)}..${iso(r.end)}`), [want], `「${text}」の読み取り結果が違う。直し方: parseRanges の年つきの分岐を確認する`);
  }
});

test('対象期間に1日も当てはまらない行は、黙って捨てずにエラーで知らせる', () => {
  const r = P.parseRanges('2/29\n2025-01-01', P.periodOf(2027, 1));
  assert.deepEqual(r.errors.map((e) => e.line), [1, 2], `期間外の行を知らせていない: ${JSON.stringify(r.errors)}。直し方: parseRanges の noEffect を確認する`);
  assert.deepEqual(r.ranges, [], '期間外の範囲が残っている。直し方: noEffect で追加分を取り消す');
});

test('不正な行は行番号と理由つきで返し、正しい行は使う', () => {
  const { ranges, errors } = P.parseRanges('13/40\nあした\n8/13\n2027-02-30\n1/1-2/3-4/5', P.periodOf(2027, 1));
  assert.deepEqual(errors.map((e) => e.line), [1, 2, 4, 5], `エラーの行番号が違う: ${JSON.stringify(errors)}。直し方: parseRanges の fail 呼び出しを確認する`);
  assert.ok(errors.every((e) => /[ぁ-んァ-ン一-龥]/.test(e.reason)), 'エラー理由が日本語でない。直し方: fail に渡す文言を日本語にする');
  assert.ok(ranges.some((r) => iso(r.start) === '2027-08-13'), '正しい行（8/13）まで捨てている。直し方: 不正な行だけを飛ばす');
});

test('2/29 はうるう年だけに当てはめ、長すぎる行と多すぎる行は制限する', () => {
  const leap = P.parseRanges('2/29', P.periodOf(2028, 1));
  assert.deepEqual(leap.ranges.map((r) => iso(r.start)), ['2028-02-29'], '2/29 の扱いが違う。直し方: 年を省いた行で isValidDate を年ごとに確認する');
  const long = P.parseRanges('1'.repeat(P.MAX_LINE_LENGTH + 1), P.periodOf(2027, 1));
  assert.match(long.errors[0].reason, /文字まで/, '長すぎる行を制限していない。直し方: MAX_LINE_LENGTH の判定を確認する');
  const many = P.parseRanges(Array(P.MAX_LINES + 5).fill('1/5').join('\n'), P.periodOf(2027, 1));
  assert.ok(many.errors.some((e) => /行を超えた/.test(e.reason)), '行数の上限が効いていない。直し方: MAX_LINES の判定を確認する');
});

/* ---------------- カレンダー ---------------- */

test('週休日・祝日の扱い・会社の休み・取れない時期が日の分類に反映される', () => {
  const period = P.periodOf(2026, 1);
  const cal = P.buildCalendar({
    period, weeklyOff: [0, 3], includeHolidays: false,
    companyRanges: [{ start: D('2026-08-13'), end: D('2026-08-14') }],
    blockedRanges: [{ start: D('2026-03-01'), end: D('2026-03-31') }],
  });
  const at = (s) => cal.days.find((d) => d.day === D(s));
  assert.equal(at('2026-11-04').kind, 'weekend', '水曜が週休日になっていない。直し方: weeklyOff の判定を確認する');
  assert.equal(at('2026-11-07').kind, 'work', '週休日に含めない土曜が休みになっている。直し方: weeklyOff の既定値を使っていないか確認する');
  assert.equal(at('2026-11-03').kind, 'work', '「祝日は休み」を外しても祝日が休みのまま。直し方: includeHolidays の判定を確認する');
  assert.ok(at('2026-11-03').holiday, '祝日名の情報が消えている。直し方: includeHolidays に関係なく holiday を保持する');
  assert.equal(at('2026-08-13').kind, 'company', '会社の休みが反映されていない。直し方: companyRanges の判定を確認する');
  assert.equal(at('2026-03-10').leaveable, false, '取れない時期に有給を入れられる。直し方: blockedRanges の判定を確認する');
  assert.equal(cal.days[0].leaveable, false, '対象期間外（余白）に有給を入れられる。直し方: inPeriod の判定を確認する');
});

/* ---------------- 最適化 ---------------- */

test('2026年・有給2日の最長連休は 9連休で、同じ長さなら早い GW（5/2〜5/10）を選ぶ', () => {
  const r = P.plan(base({ leaveDays: 2, mode: 'longest' }));
  assert.equal(r.blocks.length, 1, '最長連休なのに複数の連休を返した。直し方: optimizeLongest を確認する');
  const b = r.blocks[0];
  assert.deepEqual([iso(b.start), iso(b.end), b.length], ['2026-05-02', '2026-05-10', 9], `最長連休が違う: ${iso(b.start)}..${iso(b.end)}。直し方: enumerateWindows の伸ばし方と optimizeLongest の同点時の順序を確認する`);
  assert.deepEqual(b.leaveDays.map(iso), ['2026-05-07', '2026-05-08'], '有給を取る日が違う。直し方: plan の leave 抽出を確認する');
  // シルバーウィーク後（9/24・9/25）も同じ 9 連休になる
  const blocked = [{ start: D('2026-05-01'), end: D('2026-05-31') }];
  const sw = P.plan(base({ leaveDays: 2, mode: 'longest', blockedRanges: blocked })).blocks[0];
  assert.deepEqual([iso(sw.start), iso(sw.end)], ['2026-09-19', '2026-09-27'], `5月を外したときの最長連休が違う: ${iso(sw.start)}..${iso(sw.end)}。直し方: 国民の休日 9/22 が休みになっているか確認する`);
});

test('会社の休みとつながる年末年始を正しく数える（期間外の日も連休の長さに含める）', () => {
  const period = P.periodOf(2027, 1);
  const company = P.parseRanges('12/29-1/3', period).ranges;
  const r = P.plan(base({ period, companyRanges: company, leaveDays: 1, mode: 'longest' }));
  const b = r.blocks[0];
  assert.ok(b.length >= 7, `年末年始の連休が短い（${b.length}日）。直し方: buildCalendar の MARGIN と年を省いた行の展開を確認する`);
  assert.ok(P.formatShort(D('2026-12-29'), period).startsWith('2026/'), '期間外の日付に年がついていない。直し方: formatShort の period 引数を確認する');
});

test('取れない時期には有給を入れない', () => {
  const blocked = [{ start: D('2026-04-01'), end: D('2026-05-31') }, { start: D('2026-09-01'), end: D('2026-09-30') }];
  const r = P.plan(base({ blockedRanges: blocked, leaveDays: 10 }));
  for (const b of r.blocks) for (const d of b.leaveDays) {
    assert.ok(!blocked.some((x) => d >= x.start && d <= x.end), `取れない時期 ${iso(d)} に有給を入れた。直し方: leaveable に blocked を反映する`);
  }
});

// 小さな乱数（再現できるよう種を固定）
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

/** 総当たり: 有給の組み合わせをすべて試し、目的関数の最大値を返す */
function bruteForce(cal, leaveDays, mode) {
  const days = cal.days;
  const cand = days.map((d, i) => (d.leaveable ? i : -1)).filter((i) => i >= 0);
  let best = 0;
  const pick = [];
  const evalPick = () => {
    const off = days.map((d, i) => d.kind !== 'work' || pick.includes(i));
    let total = 0, longest = 0;
    for (let i = 0; i < days.length;) {
      if (!off[i]) { i++; continue; }
      let j = i, hasLeave = false;
      while (j < days.length && off[j]) { if (pick.includes(j)) hasLeave = true; j++; }
      if (hasLeave) { total += j - i; longest = Math.max(longest, j - i); }
      i = j;
    }
    return mode === 'longest' ? longest : total;
  };
  const rec = (start) => {
    best = Math.max(best, evalPick());
    if (pick.length === leaveDays) return;
    for (let k = start; k < cand.length; k++) { pick.push(cand[k]); rec(k + 1); pick.pop(); }
  };
  rec(0);
  return best;
}

test('動的計画法の結果が総当たりの最大値と一致する（ランダムな条件 60 通り）', () => {
  const r = rng(20261130);
  for (let t = 0; t < 60; t++) {
    const startDay = D('2026-01-01') + Math.floor(r() * 340);
    const period = { start: startDay, end: startDay + 13 + Math.floor(r() * 10) };
    const weeklyOff = [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.3);
    const cs = period.start + Math.floor(r() * 20);
    const companyRanges = r() < 0.5 ? [{ start: cs, end: cs + Math.floor(r() * 3) }] : [];
    const bs = period.start + Math.floor(r() * 20);
    const blockedRanges = r() < 0.4 ? [{ start: bs, end: bs + Math.floor(r() * 4) }] : [];
    const leaveDays = 1 + Math.floor(r() * 3);
    const cal = P.buildCalendar({ period, weeklyOff, includeHolidays: r() < 0.7, companyRanges, blockedRanges });
    const windows = P.enumerateWindows(cal, leaveDays);
    for (const mode of ['total', 'longest']) {
      const picked = mode === 'total' ? P.optimizeTotal(windows, leaveDays) : P.optimizeLongest(windows);
      const value = picked.reduce((s, w) => s + w.value, 0);
      const cost = picked.reduce((s, w) => s + w.cost, 0);
      const want = bruteForce(cal, leaveDays, mode);
      const ctx = `試行${t} mode=${mode} period=${iso(period.start)}..${iso(period.end)} weeklyOff=${weeklyOff} leave=${leaveDays}`;
      assert.equal(value, want, `${ctx}: DP=${value} 総当たり=${want}。直し方: optimizeTotal の prev（隣接禁止）と enumerateWindows の範囲を確認する`);
      assert.ok(cost <= leaveDays, `${ctx}: 有給を ${cost} 日使っている。直し方: dp の予算判定を確認する`);
      for (let a = 0; a < picked.length; a++) for (let b = a + 1; b < picked.length; b++) {
        const [x, y] = [picked[a], picked[b]].sort((p, q) => p.s - q.s);
        assert.ok(x.e < y.s - 1, `${ctx}: 連休が重なるか隣接している。直し方: prev の二分探索の条件 ends[mid] < w.s - 1 を確認する`);
      }
    }
  }
});

test('有給を増やしても休みの合計は減らない', () => {
  let prev = 0;
  for (let n = 1; n <= 12; n++) {
    const r = P.plan(base({ leaveDays: n }));
    assert.ok(r.totalDays >= prev, `有給${n}日の合計 ${r.totalDays} が ${n - 1}日の ${prev} より少ない。直し方: dp[k][b] が「b 日以下」の最良を持つか確認する`);
    assert.ok(r.usedLeave <= n, `有給${n}日なのに ${r.usedLeave} 日使っている。直し方: 予算判定を確認する`);
    prev = r.totalDays;
  }
});

test('有給40日・年度（4月始まり）でも 1 秒未満で計算できる', () => {
  const t0 = performance.now();
  const r = P.plan(base({ period: P.periodOf(2027, 4), leaveDays: 40 }));
  const ms = performance.now() - t0;
  assert.ok(ms < 1000, `${Math.round(ms)}ms かかった。直し方: enumerateWindows の打ち切り条件（cost > leaveDays）を確認する`);
  assert.ok(r.usedLeave > 0 && r.totalDays > r.usedLeave, '40日の提案が空。直し方: plan の戻り値を確認する');
});

test('有給の日数が範囲外なら日本語のエラーになる', () => {
  assert.throws(() => P.plan(base({ leaveDays: 0 })), /1〜40/, '0日を受け付けた。直し方: plan の leaveDays 検査を確認する');
  assert.throws(() => P.plan(base({ leaveDays: 41 })), /1〜40/, '41日を受け付けた。直し方: MAX_LEAVE を確認する');
  assert.throws(() => P.plan(base({ leaveDays: 2.5 })), /1〜40/, '小数を受け付けた。直し方: Number.isInteger の検査を確認する');
});

test('週休日をすべて選ぶと、有給を入れる平日が無く空の提案になる', () => {
  const r = P.plan(base({ weeklyOff: [0, 1, 2, 3, 4, 5, 6] }));
  assert.deepEqual(r.blocks, [], '平日が無いのに提案を返した。直し方: enumerateWindows の leaveable 判定を確認する');
});

/* ---------------- 出力 ---------------- */

test('ICS は CRLF・終日・終了日の翌日指定・エスケープ・75オクテット折り返しを守る', () => {
  const r = P.plan(base({ leaveDays: 2, mode: 'longest' }));
  const ics = P.toIcs(r, '20261130T000000Z');
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'), 'ICS の始まり・終わりか改行コードが違う。直し方: toIcs の join を "\\r\\n" にする');
  assert.match(ics, /DTSTART;VALUE=DATE:20260502\r\n/, '開始日が違う。直し方: icsDate を確認する');
  assert.match(ics, /DTEND;VALUE=DATE:20260511\r\n/, 'DTEND は最終日の翌日（終日予定の排他的終了）にする。直し方: b.end + 1 を確認する');
  for (const line of ics.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, `75オクテットを超える行: ${line}。直し方: foldIcsLine を確認する`);
  }
  // 期待値は文字の並びで書く（文字列リテラルのエスケープ誤りで、実装とテストが同じ間違いをしないように）
  const BS = String.fromCharCode(92);
  assert.equal(P.escapeIcsText('a,b;c' + BS + 'd\ne'), ['a', BS, ',b', BS, ';c', BS, BS, 'd', BS, 'ne'].join(''), 'TEXT 値のエスケープが違う（; , \\ 改行の前に \\ が必要）。直し方: escapeIcsText の置換文字列を確認する');
  const folded = P.foldIcsLine('DESCRIPTION:' + 'あ'.repeat(60));
  assert.equal(folded.split('\r\n').slice(1).every((l) => l.startsWith(' ')), true, '折り返した行の先頭に空白が無い。直し方: foldIcsLine の継続行を確認する');
  assert.equal(folded.replace(/\r\n /g, ''), 'DESCRIPTION:' + 'あ'.repeat(60), '折り返しで文字が壊れた。直し方: for...of で文字単位に処理する');
});

test('コピー用テキストに連休・有給日・合計が入る', () => {
  const r = P.plan(base({ leaveDays: 2, mode: 'longest' }));
  const text = P.planToText(r, 'テスト');
  assert.match(text, /5\/2\(土\)〜5\/10\(日\) 9連休/, `連休の行が無い: ${text}。直し方: planToText を確認する`);
  assert.match(text, /5\/7\(木\)〜5\/8\(金\)/, `有給日のまとめ表記が無い: ${text}。直し方: formatDayList を確認する`);
  assert.match(text, /合計: 有給 2日で 休み 9日/, `合計の行が無い: ${text}。直し方: planToText の最終行を確認する`);
});

/* ---------------- セキュリティの静的検査 ---------------- */

test('画面のコードは innerHTML 等を使わず、通信もしない', () => {
  for (const f of ['app.js', 'planner.js', 'holidays.js']) {
    const src = readFileSync(join(appDir, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    for (const bad of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'EventSource']) {
      assert.ok(!src.includes(bad), `${f} に ${bad} がある。直し方: 描画は textContent / createElement で行い、通信コードを置かない`);
    }
  }
});

test('index.html の CSP が通信と外部読み込みを禁止している', () => {
  const html = readFileSync(join(appDir, 'index.html'), 'utf8');
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html);
  assert.ok(csp, 'CSP のメタタグが無い。直し方: index.html の <head> に CSP を置く');
  for (const want of ["default-src 'none'", "script-src 'self'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'"]) {
    assert.ok(csp[1].includes(want), `CSP に ${want} が無い。直し方: index.html の CSP に追加する`);
  }
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), 'インラインスクリプトがある（CSP で動かない）。直し方: app.js に移す');
  assert.ok(!/https?:\/\//.test(html.replace(/<meta[^>]+>/g, '')), '外部 URL を参照している。直し方: 外部フォント・CDN を使わない');
});
