/* ============================================================
   やすみつなぎ — 祝日計算
   ------------------------------------------------------------
   「国民の祝日に関する法律」の規則から、指定年の祝日を計算する。
   DOM に依存しない純粋関数のみ。ブラウザでは <script src> で
   グローバル YasumiHolidays として、Node では require() で読む。
   日付は 1970-01-01 からの日数（整数, UTC 基準）で扱う。
   ============================================================ */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.YasumiHolidays = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MIN_YEAR = 2022;
  var MAX_YEAR = 2099;
  var MS_PER_DAY = 86400000;

  /** 年月日 → 日数。月は 1〜12 */
  function toDay(y, m, d) {
    return Math.floor(Date.UTC(y, m - 1, d) / MS_PER_DAY);
  }

  /** 日数 → { y, m, d } */
  function fromDay(day) {
    var dt = new Date(day * MS_PER_DAY);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }

  /** 曜日（0=日 … 6=土）。1970-01-01 は木曜 */
  function weekday(day) {
    return (((day + 4) % 7) + 7) % 7;
  }

  /** 日数 → "YYYY-MM-DD" */
  function formatISO(day) {
    var p = fromDay(day);
    return p.y + '-' + pad2(p.m) + '-' + pad2(p.d);
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  /** その月の第 n 月曜日 */
  function nthMonday(y, m, n) {
    var first = toDay(y, m, 1);
    var offset = (8 - weekday(first)) % 7; // 最初の月曜までの日数
    return first + offset + (n - 1) * 7;
  }

  /** 春分日（3月の日）。1980〜2099 年で有効な近似式 */
  function vernalEquinox(y) {
    return Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  }

  /** 秋分日（9月の日）。1980〜2099 年で有効な近似式 */
  function autumnalEquinox(y) {
    return Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  }

  function isSupportedYear(y) {
    return Number.isInteger(y) && y >= MIN_YEAR && y <= MAX_YEAR;
  }

  /**
   * 指定年の祝日一覧（日付順）。
   * @returns {{day:number, date:string, name:string, kind:string, estimated:boolean}[]}
   *   kind: 'fixed'（法定の祝日） / 'substitute'（振替休日） / 'citizens'（国民の休日）
   *   estimated: 春分・秋分（近似式による推定）なら true
   */
  function holidaysOf(y) {
    if (!isSupportedYear(y)) {
      throw new RangeError('祝日を計算できるのは ' + MIN_YEAR + '〜' + MAX_YEAR + ' 年です（指定: ' + y + '）');
    }
    var base = [
      [toDay(y, 1, 1), '元日'],
      [nthMonday(y, 1, 2), '成人の日'],
      [toDay(y, 2, 11), '建国記念の日'],
      [toDay(y, 2, 23), '天皇誕生日'],
      [toDay(y, 3, vernalEquinox(y)), '春分の日', true],
      [toDay(y, 4, 29), '昭和の日'],
      [toDay(y, 5, 3), '憲法記念日'],
      [toDay(y, 5, 4), 'みどりの日'],
      [toDay(y, 5, 5), 'こどもの日'],
      [nthMonday(y, 7, 3), '海の日'],
      [toDay(y, 8, 11), '山の日'],
      [nthMonday(y, 9, 3), '敬老の日'],
      [toDay(y, 9, autumnalEquinox(y)), '秋分の日', true],
      [nthMonday(y, 10, 2), 'スポーツの日'],
      [toDay(y, 11, 3), '文化の日'],
      [toDay(y, 11, 23), '勤労感謝の日']
    ];
    var map = new Map();
    base.forEach(function (b) {
      map.set(b[0], { name: b[1], kind: 'fixed', estimated: !!b[2] });
    });

    // 国民の休日: 前日と翌日が祝日で、その日自体は祝日でない日（振替休日より先に判定する）
    var fixedDays = Array.from(map.keys());
    fixedDays.forEach(function (d) {
      var mid = d + 1;
      if (!map.has(mid) && map.has(mid + 1) && map.get(mid + 1).kind === 'fixed') {
        map.set(mid, { name: '国民の休日', kind: 'citizens', estimated: map.get(d).estimated || map.get(mid + 1).estimated });
      }
    });

    // 振替休日: 祝日が日曜なら、その後の最初の「祝日でない日」
    fixedDays.forEach(function (d) {
      if (weekday(d) !== 0) return;
      var s = d + 1;
      while (map.has(s)) s += 1;
      map.set(s, { name: '振替休日', kind: 'substitute', estimated: map.get(d).estimated });
    });

    return Array.from(map.entries())
      .filter(function (e) { return fromDay(e[0]).y === y; })
      .sort(function (a, b) { return a[0] - b[0]; })
      .map(function (e) {
        return { day: e[0], date: formatISO(e[0]), name: e[1].name, kind: e[1].kind, estimated: e[1].estimated };
      });
  }

  /** 期間 [startDay, endDay] の祝日を Map<day, holiday> で返す */
  function holidayMap(startDay, endDay) {
    var y0 = fromDay(startDay).y;
    var y1 = fromDay(endDay).y;
    var map = new Map();
    for (var y = y0; y <= y1; y++) {
      if (!isSupportedYear(y)) continue;
      holidaysOf(y).forEach(function (h) {
        if (h.day >= startDay && h.day <= endDay) map.set(h.day, h);
      });
    }
    return map;
  }

  return {
    MIN_YEAR: MIN_YEAR,
    MAX_YEAR: MAX_YEAR,
    toDay: toDay,
    fromDay: fromDay,
    weekday: weekday,
    formatISO: formatISO,
    nthMonday: nthMonday,
    vernalEquinox: vernalEquinox,
    autumnalEquinox: autumnalEquinox,
    isSupportedYear: isSupportedYear,
    holidaysOf: holidaysOf,
    holidayMap: holidayMap
  };
});
