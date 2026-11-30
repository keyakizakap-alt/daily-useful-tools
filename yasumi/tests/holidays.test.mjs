// やすみつなぎ: 祝日計算のテスト。assert のメッセージには「直し方」を書く。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const H = require('../holidays.js');

const list = (y) => H.holidaysOf(y).map((h) => `${h.date} ${h.name}`);

test('2025年の祝日が内閣府の公表と一致する', () => {
  assert.deepEqual(list(2025), [
    '2025-01-01 元日', '2025-01-13 成人の日', '2025-02-11 建国記念の日', '2025-02-23 天皇誕生日',
    '2025-02-24 振替休日', '2025-03-20 春分の日', '2025-04-29 昭和の日', '2025-05-03 憲法記念日',
    '2025-05-04 みどりの日', '2025-05-05 こどもの日', '2025-05-06 振替休日', '2025-07-21 海の日',
    '2025-08-11 山の日', '2025-09-15 敬老の日', '2025-09-23 秋分の日', '2025-10-13 スポーツの日',
    '2025-11-03 文化の日', '2025-11-23 勤労感謝の日', '2025-11-24 振替休日',
  ], '2025年の祝日がずれている。直し方: holidays.js の固定日・nthMonday・振替休日の判定を確認する');
});

test('2026年の祝日が内閣府の公表と一致する（国民の休日 9/22 を含む）', () => {
  assert.deepEqual(list(2026), [
    '2026-01-01 元日', '2026-01-12 成人の日', '2026-02-11 建国記念の日', '2026-02-23 天皇誕生日',
    '2026-03-20 春分の日', '2026-04-29 昭和の日', '2026-05-03 憲法記念日', '2026-05-04 みどりの日',
    '2026-05-05 こどもの日', '2026-05-06 振替休日', '2026-07-20 海の日', '2026-08-11 山の日',
    '2026-09-21 敬老の日', '2026-09-22 国民の休日', '2026-09-23 秋分の日', '2026-10-12 スポーツの日',
    '2026-11-03 文化の日', '2026-11-23 勤労感謝の日',
  ], '2026年の祝日がずれている。直し方: 国民の休日（前後が祝日の平日）の判定を確認する');
});

test('2027年の春分・秋分が官報で公表された日付（3/21・9/23）と一致し、3/22 が振替休日になる', () => {
  const l = list(2027);
  for (const want of ['2027-03-21 春分の日', '2027-03-22 振替休日', '2027-09-23 秋分の日']) {
    assert.ok(l.includes(want), `${want} が無い（実際: ${l.join(', ')}）。直し方: vernalEquinox / autumnalEquinox の式と振替休日の判定を確認する`);
  }
});

test('曜日と日付の変換がタイムゾーンに依存しない', () => {
  assert.equal(H.weekday(H.toDay(1970, 1, 1)), 4, '1970-01-01 は木曜。直し方: weekday の (day + 4) mod 7 を確認する');
  assert.equal(H.weekday(H.toDay(2026, 11, 30)), 1, '2026-11-30 は月曜。直し方: toDay が Date.UTC を使っているか確認する');
  assert.deepEqual(H.fromDay(H.toDay(2028, 2, 29)), { y: 2028, m: 2, d: 29 }, 'うるう日の往復変換が崩れている。直し方: fromDay が getUTC* を使っているか確認する');
});

test('春分・秋分は推定として印がつき、他の祝日にはつかない', () => {
  const hs = H.holidaysOf(2030);
  const est = hs.filter((h) => h.estimated).map((h) => h.name);
  assert.deepEqual(est.filter((n) => n === '春分の日' || n === '秋分の日'), ['春分の日', '秋分の日'], '春分・秋分に estimated が付いていない。直し方: holidaysOf の base 配列の3番目の要素を確認する');
  assert.ok(!hs.find((h) => h.name === '元日').estimated, '元日に推定の印がついている。直し方: 固定日に estimated を付けない');
});

test('対応範囲外の年は日本語のエラーになる', () => {
  assert.throws(() => H.holidaysOf(2021), /2022〜2099/, '2021年（五輪特例の年）を計算してしまう。直し方: MIN_YEAR を確認する');
  assert.throws(() => H.holidaysOf(2100), /2022〜2099/, '2100年を計算してしまう。直し方: MAX_YEAR を確認する');
});

test('2022〜2099年のどの年でも、祝日が月曜〜日曜に重複なく並び、振替休日は日曜にならない', () => {
  for (let y = H.MIN_YEAR; y <= H.MAX_YEAR; y++) {
    const hs = H.holidaysOf(y);
    const days = hs.map((h) => h.day);
    assert.equal(new Set(days).size, days.length, `${y}年に同じ日の祝日が重複している。直し方: Map で日付ごとに1件にする`);
    for (const h of hs) {
      if (h.kind === 'substitute') assert.notEqual(H.weekday(h.day), 0, `${h.date} の振替休日が日曜。直し方: 振替休日の探索を確認する`);
    }
    assert.ok(hs.length >= 16 && hs.length <= 22, `${y}年の祝日数が ${hs.length}。直し方: holidaysOf の年の絞り込みを確認する`);
  }
});
