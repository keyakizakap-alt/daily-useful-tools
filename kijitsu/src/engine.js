/* ============================================================
   きじつナビ — 計算エンジン
   ------------------------------------------------------------
   日本の祝日・銀行休業日・営業日・支払期日を計算する純粋関数のみ。
   DOM にも現在時刻にも依存しない（「今日」は呼び出し側が渡す）。
   ブラウザからは <script src> でグローバル Kijitsu として、
   Node からは require() で読む。
   日付は内部で「1970-01-01 からの通算日数（整数）」として扱い、
   タイムゾーン・夏時間の影響を受けないようにしている。
   ============================================================ */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Kijitsu = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** 祝日を計算できる年の範囲（春分・秋分の近似式が使える範囲） */
  var MIN_YEAR = 2020;
  var MAX_YEAR = 2099;
  /** 営業日の加算で探す最大日数（無限ループ防止） */
  var MAX_SCAN_DAYS = 3660;
  var MAX_BUSINESS_DAYS = 999;
  var WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

  /* ---------- 日付の基本 ---------- */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /** 年月日 → 通算日数 */
  function toDay(y, m, d) { return Math.floor(Date.UTC(y, m - 1, d) / 86400000); }

  /** 通算日数 → {y, m, d, dow} */
  function fromDay(day) {
    var t = new Date(day * 86400000);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), dow: t.getUTCDay() };
  }

  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }

  /** "YYYY-MM-DD" → 通算日数。不正な文字列・存在しない日付・範囲外は null */
  function parseDate(s) {
    if (typeof s !== 'string') return null;
    var mt = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
    if (!mt) return null;
    var y = +mt[1], m = +mt[2], d = +mt[3];
    if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
    if (y < MIN_YEAR || y > MAX_YEAR) return null;
    return toDay(y, m, d);
  }

  function formatISO(day) {
    var p = fromDay(day);
    return p.y + '-' + pad2(p.m) + '-' + pad2(p.d);
  }

  /** 2026年12月14日(月) */
  function formatJa(day) {
    var p = fromDay(day);
    return p.y + '年' + p.m + '月' + p.d + '日(' + WEEKDAYS[p.dow] + ')';
  }

  /** その月の第 n 月曜日 */
  function nthMonday(y, m, n) {
    var first = fromDay(toDay(y, m, 1)).dow;
    var offset = (8 - first) % 7; // 1日から最初の月曜までの日数
    return 1 + offset + (n - 1) * 7;
  }

  /* ---------- 祝日 ---------- */

  /** 春分日（1980〜2099年で使われる近似式。正式には前年2月の官報で決まる） */
  function vernalEquinoxDay(y) {
    return Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  }
  /** 秋分日（同上） */
  function autumnalEquinoxDay(y) {
    return Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  }

  var holidayCache = {};

  /**
   * その年の国民の祝日・振替休日・国民の休日。
   * 戻り値: { 通算日数: 名前 }。範囲外の年は null。
   */
  function holidaysOfYear(y) {
    if (y < MIN_YEAR || y > MAX_YEAR || y !== Math.floor(y)) return null;
    if (holidayCache[y]) return holidayCache[y];
    var h = {};
    function add(m, d, name) { h[toDay(y, m, d)] = name; }

    add(1, 1, '元日');
    add(1, nthMonday(y, 1, 2), '成人の日');
    add(2, 11, '建国記念の日');
    add(2, 23, '天皇誕生日');
    add(3, vernalEquinoxDay(y), '春分の日');
    add(4, 29, '昭和の日');
    add(5, 3, '憲法記念日');
    add(5, 4, 'みどりの日');
    add(5, 5, 'こどもの日');
    // 2020・2021年は東京オリンピック・パラリンピック特措法で移動
    if (y === 2020) { add(7, 23, '海の日'); add(7, 24, 'スポーツの日'); add(8, 10, '山の日'); }
    else if (y === 2021) { add(7, 22, '海の日'); add(7, 23, 'スポーツの日'); add(8, 8, '山の日'); }
    else { add(7, nthMonday(y, 7, 3), '海の日'); add(8, 11, '山の日'); add(10, nthMonday(y, 10, 2), 'スポーツの日'); }
    add(9, nthMonday(y, 9, 3), '敬老の日');
    add(9, autumnalEquinoxDay(y), '秋分の日');
    add(11, 3, '文化の日');
    add(11, 23, '勤労感謝の日');

    var base = Object.keys(h).map(Number).sort(function (a, b) { return a - b; });

    // 振替休日: 祝日が日曜なら、その後で最も近い「祝日でない日」
    base.forEach(function (day) {
      if (fromDay(day).dow !== 0) return;
      var next = day + 1;
      while (h[next]) next++;
      h[next] = '振替休日';
    });

    // 国民の休日: 前日と翌日が祝日で、その日自体は祝日でも日曜でもない日
    base.forEach(function (day) {
      var mid = day + 1;
      if (!h[mid] && base.indexOf(day + 2) >= 0 && fromDay(mid).dow !== 0) h[mid] = '国民の休日';
    });

    holidayCache[y] = h;
    return h;
  }

  /** 祝日名（祝日でなければ null） */
  function holidayName(day) {
    var h = holidaysOfYear(fromDay(day).y);
    return h ? (h[day] || null) : null;
  }

  /** その年の祝日一覧 [{day, iso, label, name}]（日付順） */
  function listHolidays(y) {
    var h = holidaysOfYear(y);
    if (!h) return null;
    return Object.keys(h).map(Number).sort(function (a, b) { return a - b; }).map(function (day) {
      return { day: day, iso: formatISO(day), label: formatJa(day), name: h[day] };
    });
  }

  /* ---------- 休業日の判定 ---------- */

  /**
   * 休業日の理由（営業日なら null）。
   * opts.calendar: 'bank'（銀行: 土日祝＋12/31〜1/3）| 'company'（土日祝のみ）
   * opts.yearEndHoliday: true なら 12/29〜1/3 を休業日にする（会社の年末年始休み）
   * opts.extraHolidays: { 通算日数: 名前 }（会社独自の休業日）
   */
  function closedReason(day, opts) {
    opts = opts || {};
    var p = fromDay(day);
    if (opts.extraHolidays && opts.extraHolidays[day]) return opts.extraHolidays[day];
    if (p.dow === 0) return '日曜日';
    if (p.dow === 6) return '土曜日';
    var hn = holidayName(day);
    if (hn) return hn;
    var md = p.m * 100 + p.d;
    if (opts.yearEndHoliday && (md >= 1229 || md <= 103)) return '年末年始休業';
    if (opts.calendar === 'bank' && (md === 1231 || md <= 103)) return '銀行休業日（年末年始）';
    return null;
  }

  function isBusinessDay(day, opts) { return closedReason(day, opts) === null; }

  function assertInRange(day) {
    var y = fromDay(day).y;
    if (y < MIN_YEAR || y > MAX_YEAR) {
      throw new RangeError(MIN_YEAR + '〜' + MAX_YEAR + '年の範囲を超えるため計算できません。');
    }
  }

  /**
   * 休業日だったときにずらす。
   * mode: 'before'（前営業日）| 'after'（翌営業日）| 'none'（ずらさない）
   */
  function adjustToBusinessDay(day, mode, opts) {
    if (mode === 'none') return day;
    var step = mode === 'before' ? -1 : 1;
    var cur = day;
    for (var i = 0; i < MAX_SCAN_DAYS; i++) {
      assertInRange(cur);
      if (isBusinessDay(cur, opts)) return cur;
      cur += step;
    }
    throw new RangeError('営業日が見つかりません。休業日の設定を確認してください。');
  }

  /**
   * start から n 営業日後（n が負なら前）。start 自体は数えない。
   * 例: 金曜日の1営業日後は（祝日がなければ）月曜日。
   */
  function addBusinessDays(start, n, opts) {
    if (!Number.isInteger(n) || Math.abs(n) > MAX_BUSINESS_DAYS) {
      throw new RangeError('営業日数は -' + MAX_BUSINESS_DAYS + '〜' + MAX_BUSINESS_DAYS + ' の整数で指定してください。');
    }
    var step = n < 0 ? -1 : 1;
    var left = Math.abs(n), cur = start, scanned = 0;
    while (left > 0) {
      cur += step;
      assertInRange(cur);
      if (++scanned > MAX_SCAN_DAYS) throw new RangeError('営業日が見つかりません。休業日の設定を確認してください。');
      if (isBusinessDay(cur, opts)) left--;
    }
    return cur;
  }

  /**
   * from と to の間の日数の内訳。from は含めず to は含める（「何営業日後か」と一致させる）。
   * from > to の場合は入れ替えずにエラーにする。
   */
  function countBetween(from, to, opts) {
    if (to < from) throw new RangeError('終了日は開始日以降の日付にしてください。');
    if (to - from > MAX_SCAN_DAYS) throw new RangeError('期間は10年以内にしてください。');
    var business = 0, closed = 0;
    for (var d = from + 1; d <= to; d++) {
      assertInRange(d);
      if (isBusinessDay(d, opts)) business++; else closed++;
    }
    return { calendarDays: to - from, businessDays: business, closedDays: closed };
  }

  /* ---------- 支払期日 ---------- */

  var END = 'end';

  function resolveDayOfMonth(y, m, dayOfMonth) {
    var last = daysInMonth(y, m);
    return dayOfMonth === END ? last : Math.min(dayOfMonth, last);
  }

  function addMonths(y, m, k) {
    var idx = y * 12 + (m - 1) + k;
    return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
  }

  function validDayOfMonth(v) { return v === END || (Number.isInteger(v) && v >= 1 && v <= 31); }

  /**
   * 受領日を1日目として「2か月」が満了する日（民法143条の考え方）。
   * 2か月後の同じ日の前日。同じ日がない月（例: 12/31 → 2月）はその月の末日。
   */
  function twoMonthsEnd(receipt) {
    var r = fromDay(receipt);
    var t = addMonths(r.y, r.m, 2);
    if (r.d > daysInMonth(t.y, t.m)) return toDay(t.y, t.m, daysInMonth(t.y, t.m));
    return toDay(t.y, t.m, r.d) - 1;
  }

  /**
   * 「〇日締め・〇か月後の〇日払い」から支払期日を求める。
   * input:
   *   receipt: 受領日（納品・役務提供を受けた日）の通算日数
   *   closingDay: 締め日 1〜31 | 'end'（月末）。31 などその月にない日は月末として扱う
   *   payMonthOffset: 締め日の月から何か月後に払うか（0=当月, 1=翌月, 2=翌々月, 3）
   *   payDay: 支払日 1〜31 | 'end'
   *   adjust: 支払日が休業日のとき 'before' | 'after' | 'none'
   *   opts: closedReason と同じ休業日設定（通常は calendar:'bank'）
   * 戻り値: { closing, nominal, due, adjustedReason, elapsedDays, limitDay, withinLimit, limitIsClosed }
   *   elapsedDays: 受領日を1日目として、支払期日が何日目か（フリーランス法の「受領日から起算して60日」の数え方）
   */
  function computeDueDate(input) {
    var receipt = input.receipt;
    if (typeof receipt !== 'number' || !isFinite(receipt)) throw new TypeError('受領日を入力してください。');
    if (!validDayOfMonth(input.closingDay)) throw new RangeError('締め日は1〜31日か「月末」を選んでください。');
    if (!validDayOfMonth(input.payDay)) throw new RangeError('支払日は1〜31日か「月末」を選んでください。');
    var off = input.payMonthOffset;
    if (!Number.isInteger(off) || off < 0 || off > 3) throw new RangeError('支払月は当月〜3か月後から選んでください。');
    var adjust = input.adjust || 'before';
    var opts = input.opts || { calendar: 'bank' };
    assertInRange(receipt);

    // 受領日以降で最初に来る締め日
    var r = fromDay(receipt);
    var closing = toDay(r.y, r.m, resolveDayOfMonth(r.y, r.m, input.closingDay));
    if (closing < receipt) {
      var nm = addMonths(r.y, r.m, 1);
      closing = toDay(nm.y, nm.m, resolveDayOfMonth(nm.y, nm.m, input.closingDay));
    }

    var c = fromDay(closing);
    var pm = addMonths(c.y, c.m, off);
    var nominal = toDay(pm.y, pm.m, resolveDayOfMonth(pm.y, pm.m, input.payDay));
    if (nominal < closing) {
      throw new RangeError('支払日が締め日より前になります。支払月を「翌月」以降にするか、支払日を締め日より後にしてください。');
    }
    assertInRange(nominal);

    var due = adjustToBusinessDay(nominal, adjust, opts);
    var limitDay = receipt + 59; // 受領日を1日目として60日目
    var twoMonthDay = twoMonthsEnd(receipt);
    return {
      receipt: receipt,
      closing: closing,
      nominal: nominal,
      due: due,
      adjustedReason: due !== nominal ? closedReason(nominal, opts) : null,
      elapsedDays: due - receipt + 1,
      limitDay: limitDay,
      withinLimit: due <= limitDay,
      twoMonthDay: twoMonthDay,
      // 'ok': 60日以内 / 'monthly': 60日は超えるが受領後2か月以内 / 'over': 2か月も超える
      limitLevel: due <= limitDay ? 'ok' : (due <= twoMonthDay ? 'monthly' : 'over'),
      limitIsClosed: !isBusinessDay(limitDay, opts),
      // 前倒しの結果、受領日より前になった（実務上ありえない支払日）
      beforeReceipt: due < receipt
    };
  }

  /**
   * ある締め条件で、どの受領日でも60日以内に収まるかを調べる（その年の各日を受領日として計算）。
   * 戻り値: { worstElapsed, worstReceipt, exceedCount, overTwoMonthsCount, checked }
   */
  function worstCaseOfYear(y, cond) {
    var worst = -1, worstReceipt = null, exceed = 0, overTwoMonths = 0, checked = 0;
    var start = toDay(y, 1, 1), end = toDay(y, 12, 31);
    for (var d = start; d <= end; d++) {
      var res;
      try {
        res = computeDueDate({
          receipt: d, closingDay: cond.closingDay, payMonthOffset: cond.payMonthOffset,
          payDay: cond.payDay, adjust: cond.adjust, opts: cond.opts
        });
      } catch (e) {
        if (e instanceof RangeError && /範囲を超える/.test(e.message)) continue; // 支払日が2100年以降になる受領日は集計しない
        throw e;
      }
      checked++;
      if (!res.withinLimit) exceed++;
      if (res.limitLevel === 'over') overTwoMonths++;
      if (res.elapsedDays > worst) { worst = res.elapsedDays; worstReceipt = d; }
    }
    return { worstElapsed: worst, worstReceipt: worstReceipt, exceedCount: exceed, overTwoMonthsCount: overTwoMonths, checked: checked };
  }

  /* ---------- 会社独自の休業日の読み取り ---------- */

  /**
   * 「2026-12-28」「2026/12/28 創立記念日」のような行を読み取る。
   * 戻り値: { holidays: {通算日数: 名前}, errors: [行番号(1始まり)] }
   */
  function parseExtraHolidays(text) {
    var holidays = {}, errors = [];
    String(text || '').split(/\r?\n/).slice(0, 500).forEach(function (line, i) {
      var s = line.trim();
      if (!s || s.charAt(0) === '#') return;
      var mt = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(.{0,40})|$)/.exec(s.replace(/　/g, ' '));
      var day = mt ? parseDate(mt[1] + '-' + pad2(+mt[2]) + '-' + pad2(+mt[3])) : null;
      if (day === null) { errors.push(i + 1); return; }
      holidays[day] = (mt[4] && mt[4].trim()) || '会社の休業日';
    });
    return { holidays: holidays, errors: errors };
  }

  /* ---------- カレンダー登録用ファイル（.ics） ---------- */

  function icsEscape(s) {
    return String(s).replace(/[\\;,]/g, function (c) { return '\\' + c; }).replace(/\r\n|\r|\n/g, '\\n');
  }

  /** 1行を75オクテット以内に折り返す（RFC 5545 3.1）。UTF-8 の文字の途中では切らない */
  function icsFold(line) {
    var out = [], cur = '', bytes = 0, limit = 75;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      var code = line.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF && i + 1 < line.length) { ch += line.charAt(++i); }
      var n = unescape(encodeURIComponent(ch)).length;
      if (bytes + n > limit) { out.push(cur); cur = ' '; bytes = 1; limit = 75; }
      cur += ch; bytes += n;
    }
    out.push(cur);
    return out.join('\r\n');
  }

  /**
   * 終日予定1件の iCalendar 文字列。
   * stamp: "YYYYMMDDTHHMMSSZ"（呼び出し側が現在時刻から作る）
   * uid: 一意な文字列（呼び出し側が作る）
   */
  function buildIcs(day, title, description, stamp, uid) {
    var p = fromDay(day), n = fromDay(day + 1);
    var ymd = function (q) { return q.y + pad2(q.m) + pad2(q.d); };
    return [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//kijitsu-navi//JA', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:' + icsEscape(uid),
      'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + ymd(p),
      'DTEND;VALUE=DATE:' + ymd(n),
      icsFold('SUMMARY:' + icsEscape(String(title).slice(0, 200))),
      icsFold('DESCRIPTION:' + icsEscape(String(description).slice(0, 1000))),
      'END:VEVENT', 'END:VCALENDAR', ''
    ].join('\r\n');
  }

  return {
    MIN_YEAR: MIN_YEAR,
    MAX_YEAR: MAX_YEAR,
    MAX_BUSINESS_DAYS: MAX_BUSINESS_DAYS,
    END: END,
    WEEKDAYS: WEEKDAYS,
    toDay: toDay,
    fromDay: fromDay,
    parseDate: parseDate,
    formatISO: formatISO,
    formatJa: formatJa,
    vernalEquinoxDay: vernalEquinoxDay,
    autumnalEquinoxDay: autumnalEquinoxDay,
    holidaysOfYear: holidaysOfYear,
    holidayName: holidayName,
    listHolidays: listHolidays,
    closedReason: closedReason,
    isBusinessDay: isBusinessDay,
    adjustToBusinessDay: adjustToBusinessDay,
    addBusinessDays: addBusinessDays,
    countBetween: countBetween,
    computeDueDate: computeDueDate,
    worstCaseOfYear: worstCaseOfYear,
    twoMonthsEnd: twoMonthsEnd,
    parseExtraHolidays: parseExtraHolidays,
    buildIcs: buildIcs
  };
});
