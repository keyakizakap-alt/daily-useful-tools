/* ============================================================
   やすみつなぎ — 休みの判定・有給の最適化・入力解析・ICS 生成
   ------------------------------------------------------------
   DOM に依存しない純粋関数のみ。ブラウザでは <script src> で
   グローバル YasumiPlanner として、Node では require() で読む。
   ============================================================ */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./holidays.js'));
  } else {
    root.YasumiPlanner = factory(root.YasumiHolidays);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (H) {
  'use strict';

  var MAX_LEAVE = 40;
  var MAX_LINES = 100;
  var MAX_LINE_LENGTH = 100;
  var MARGIN = 21; // 年をまたぐ連休の長さを数えるための前後の余白（日）

  var KIND = {
    WORK: 'work',
    WEEKEND: 'weekend',
    HOLIDAY: 'holiday',
    COMPANY: 'company'
  };

  /* ------------------------------------------------------------
     期間
     ------------------------------------------------------------ */

  /**
   * 対象期間。startMonth=1 なら y年1/1〜12/31、4 なら y年4/1〜翌年3/31。
   */
  function periodOf(year, startMonth) {
    if (startMonth !== 1 && startMonth !== 4) throw new RangeError('期間の始まりは 1月 か 4月 です');
    var start = H.toDay(year, startMonth, 1);
    var end = startMonth === 1 ? H.toDay(year, 12, 31) : H.toDay(year + 1, 3, 31);
    return { start: start, end: end };
  }

  /* ------------------------------------------------------------
     入力の解析
     ------------------------------------------------------------ */

  // 日付1つ: 2027-08-13 / 2027/8/13 / 2027.8.13 / 2027年8月13日 / 8/13 / 8.13 / 8月13日
  var DATE_SRC = '(\\d{4}[\\/.\\-年]\\d{1,2}[\\/.\\-月]\\d{1,2}日?|\\d{1,2}[\\/.月]\\d{1,2}日?)';
  // 行全体を「日付（区切り 日付）?」で照合する。split すると 2027-08-13 の「-」で分かれてしまうため
  var LINE_RE = new RegExp('^' + DATE_SRC + '(?:\\s*(?:[-~〜～ー−–—]|から)\\s*' + DATE_SRC + ')?$');

  /**
   * 1つの日付表記を解析する。年が無ければ null の y を返す。
   * @returns {{y:(number|null), m:number, d:number}|null}
   */
  function parseDateToken(token) {
    var t = token.trim();
    var m;
    if ((m = /^(\d{4})[\/.\-年](\d{1,2})[\/.\-月](\d{1,2})日?$/.exec(t))) {
      return { y: +m[1], m: +m[2], d: +m[3] };
    }
    if ((m = /^(\d{1,2})[\/.月](\d{1,2})日?$/.exec(t))) {
      return { y: null, m: +m[1], d: +m[2] };
    }
    return null;
  }

  function isValidDate(y, m, d) {
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    var p = H.fromDay(H.toDay(y, m, d));
    return p.y === y && p.m === m && p.d === d;
  }

  /**
   * 複数行のテキストから日付範囲を読み取る。
   * 年を書いた行（2027-08-13〜2027-08-16）はその日だけ、年を省いた行（12/29-1/3、5月1日）は
   * 毎年の休みとして、対象期間とその前後の年すべてに当てはめる。
   * @returns {{ranges:{start:number,end:number,line:number}[], errors:{line:number,text:string,reason:string}[]}}
   */
  function parseRanges(text, period) {
    var ranges = [];
    var errors = [];
    var lines = String(text == null ? '' : text).normalize('NFKC').split(/\r\n|\r|\n/);
    if (lines.length > MAX_LINES) {
      errors.push({ line: MAX_LINES + 1, text: '', reason: MAX_LINES + ' 行を超えた分は読み込みません' });
      lines = lines.slice(0, MAX_LINES);
    }
    var y0 = H.fromDay(period.start).y;
    var y1 = H.fromDay(period.end).y;
    lines.forEach(function (raw, idx) {
      var lineNo = idx + 1;
      var line = raw.replace(/#.*$/, '').trim(); // # 以降はメモとして無視
      if (!line) return;
      function fail(reason) {
        errors.push({ line: lineNo, text: line.length > 30 ? line.slice(0, 30) + '…' : line, reason: reason });
      }
      if (line.length > MAX_LINE_LENGTH) return fail('1行は ' + MAX_LINE_LENGTH + ' 文字までです');
      var mm = LINE_RE.exec(line);
      if (!mm) return fail('日付として読めません（例: 12/29-1/3、2027-08-13〜2027-08-16）');
      var a = parseDateToken(mm[1]);
      var b = mm[2] ? parseDateToken(mm[2]) : a;
      if (!a || !b) return fail('日付として読めません（例: 12/29-1/3、2027-08-13〜2027-08-16）');
      var before = ranges.length;
      function noEffect() {
        // その行が対象期間（前後の余白を含む）に1日も当てはまらないときは、黙って無視せず知らせる
        var lo = period.start - MARGIN, hi = period.end + MARGIN;
        for (var k = before; k < ranges.length; k++) if (ranges[k].end >= lo && ranges[k].start <= hi) return false;
        ranges.length = before;
        return true;
      }

      if (a.y != null || b.y != null) {
        // 年を書いた行: 片方だけ省いた場合は、もう片方の年を使う
        var ay = a.y != null ? a.y : b.y;
        var by = b.y != null ? b.y : ay;
        if (!isValidDate(ay, a.m, a.d) || !isValidDate(by, b.m, b.d)) return fail('存在しない日付です');
        var start = H.toDay(ay, a.m, a.d);
        var end = H.toDay(by, b.m, b.d);
        if (b.y == null && end < start && isValidDate(by + 1, b.m, b.d)) end = H.toDay(by + 1, b.m, b.d);
        if (end < start) return fail('終了日が開始日より前です');
        if (end - start > 366) return fail('1件の期間は1年以内にしてください');
        ranges.push({ start: start, end: end, line: lineNo });
        if (noEffect()) fail('対象期間に当てはまる日がありません');
        return;
      }

      // 年を省いた行: 毎年。2/29 はうるう年だけに当てはめる
      if (!isValidDate(2024, a.m, a.d) || !isValidDate(2024, b.m, b.d)) return fail('存在しない日付です');
      var wraps = b.m * 100 + b.d < a.m * 100 + a.d; // 12/29-1/3 のように年をまたぐ
      for (var y = y0 - 1; y <= y1; y++) {
        var ey = wraps ? y + 1 : y;
        if (!isValidDate(y, a.m, a.d) || !isValidDate(ey, b.m, b.d)) continue;
        ranges.push({ start: H.toDay(y, a.m, a.d), end: H.toDay(ey, b.m, b.d), line: lineNo });
      }
      if (noEffect()) fail('対象期間に当てはまる日がありません（2/29 はうるう年だけです）');
    });
    return { ranges: ranges, errors: errors };
  }

  function inRanges(day, ranges) {
    for (var i = 0; i < ranges.length; i++) {
      if (day >= ranges[i].start && day <= ranges[i].end) return true;
    }
    return false;
  }

  /* ------------------------------------------------------------
     カレンダー（各日の分類）
     ------------------------------------------------------------ */

  /**
   * @param {object} opts
   *   period: {start,end}
   *   weeklyOff: number[]（0=日 … 6=土）
   *   includeHolidays: boolean
   *   companyRanges: {start,end}[]
   *   blockedRanges: {start,end}[]
   * @returns {{from:number, to:number, days:{day,kind,holiday,blocked,inPeriod,leaveable}[]}}
   */
  function buildCalendar(opts) {
    var from = opts.period.start - MARGIN;
    var to = opts.period.end + MARGIN;
    var holidays = H.holidayMap(from, to);
    var weeklyOff = opts.weeklyOff || [];
    var days = [];
    for (var day = from; day <= to; day++) {
      var hol = holidays.get(day) || null;
      var kind = KIND.WORK;
      if (inRanges(day, opts.companyRanges || [])) kind = KIND.COMPANY;
      else if (opts.includeHolidays && hol) kind = KIND.HOLIDAY;
      else if (weeklyOff.indexOf(H.weekday(day)) !== -1) kind = KIND.WEEKEND;
      var inPeriod = day >= opts.period.start && day <= opts.period.end;
      var blocked = inRanges(day, opts.blockedRanges || []);
      days.push({
        day: day,
        kind: kind,
        holiday: hol,
        blocked: blocked,
        inPeriod: inPeriod,
        leaveable: kind === KIND.WORK && inPeriod && !blocked
      });
    }
    return { from: from, to: to, days: days };
  }

  function isOff(d) {
    return d.kind !== KIND.WORK;
  }

  /* ------------------------------------------------------------
     候補区間の列挙
     ------------------------------------------------------------ */

  /**
   * 有給を入れる区間の候補を列挙する。
   * 区間 [i, j] は両端が有給可能な平日で、内部は「休み」か「有給可能な平日」のみ。
   * @returns {{i,j,cost,s,e,value}[]}  s,e は前後の休みまで伸ばした連休のインデックス
   */
  function enumerateWindows(cal, leaveDays) {
    var days = cal.days;
    var n = days.length;
    var windows = [];
    for (var i = 0; i < n; i++) {
      if (!days[i].leaveable) continue;
      var cost = 0;
      for (var j = i; j < n; j++) {
        var dj = days[j];
        if (dj.leaveable) cost += 1;
        else if (!isOff(dj)) break; // 有給を入れられない平日で連続が切れる
        if (cost > leaveDays) break;
        if (!dj.leaveable) continue; // 右端は平日に限る
        var s = i;
        while (s - 1 >= 0 && isOff(days[s - 1])) s -= 1;
        var e = j;
        while (e + 1 < n && isOff(days[e + 1])) e += 1;
        windows.push({ i: i, j: j, cost: cost, s: s, e: e, value: e - s + 1 });
      }
    }
    return windows;
  }

  /* ------------------------------------------------------------
     最適化
     ------------------------------------------------------------ */

  /** 価値が大きい → 有給が少ない → 連休が少ない の順で良い */
  function better(a, b) {
    if (a.value !== b.value) return a.value > b.value;
    if (a.cost !== b.cost) return a.cost < b.cost;
    return a.count < b.count;
  }

  /**
   * 合計の休みを最大にする区間の組み合わせ（予算つき重み付き区間スケジューリング）。
   * 伸ばした後の連休同士は重ならず、隣接もしない（隣接すると1つの連休になるため）。
   */
  function optimizeTotal(windows, leaveDays) {
    var ws = windows.slice().sort(function (a, b) { return a.e - b.e || a.s - b.s; });
    var m = ws.length;
    var ends = ws.map(function (w) { return w.e; });
    // prev[k]: ws[k] の開始より 2 日以上前に終わる最後の区間の番号（-1 なら無し）
    var prev = ws.map(function (w) {
      var lo = 0, hi = m - 1, ans = -1;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        if (ends[mid] < w.s - 1) { ans = mid; lo = mid + 1; } else hi = mid - 1;
      }
      return ans;
    });
    var EMPTY = { value: 0, cost: 0, count: 0, pick: -1, from: null };
    // dp[k+1][b]: ws[0..k] から有給 b 日以下で選んだ最良
    var dp = [new Array(leaveDays + 1).fill(EMPTY)];
    for (var k = 0; k < m; k++) {
      var row = new Array(leaveDays + 1);
      var w = ws[k];
      for (var b = 0; b <= leaveDays; b++) {
        var best = dp[k][b];
        if (w.cost <= b) {
          var base = dp[prev[k] + 1][b - w.cost];
          var cand = { value: base.value + w.value, cost: base.cost + w.cost, count: base.count + 1, pick: k, from: base };
          if (better(cand, best)) best = cand;
        }
        row[b] = best;
      }
      dp.push(row);
    }
    var res = dp[m][leaveDays];
    var picked = [];
    for (var node = res; node && node.pick !== -1; node = node.from) picked.push(ws[node.pick]);
    return picked.reverse();
  }

  /** 1回の最長連休 */
  function optimizeLongest(windows) {
    var best = null;
    windows.forEach(function (w) {
      if (!best || w.value > best.value || (w.value === best.value && (w.cost < best.cost || (w.cost === best.cost && w.s < best.s)))) {
        best = w;
      }
    });
    return best ? [best] : [];
  }

  /**
   * 提案を作る。
   * @param {object} opts buildCalendar の opts ＋ leaveDays, mode('total'|'longest')
   * @returns {{period, calendar, blocks:{start,end,length,leaveDays:number[],efficiency:number,holidays}[], totalDays, usedLeave}}
   */
  function plan(opts) {
    var leaveDays = opts.leaveDays;
    if (!Number.isInteger(leaveDays) || leaveDays < 1 || leaveDays > MAX_LEAVE) {
      throw new RangeError('有給の日数は 1〜' + MAX_LEAVE + ' 日で指定してください');
    }
    var cal = buildCalendar(opts);
    var windows = enumerateWindows(cal, leaveDays);
    var picked = opts.mode === 'longest' ? optimizeLongest(windows) : optimizeTotal(windows, leaveDays);
    var blocks = picked.map(function (w) {
      var leave = [];
      var hols = [];
      for (var x = w.s; x <= w.e; x++) {
        var d = cal.days[x];
        if (x >= w.i && x <= w.j && d.leaveable) leave.push(d.day);
        if (d.holiday && d.kind === KIND.HOLIDAY) hols.push(d.holiday);
      }
      return {
        start: cal.days[w.s].day,
        end: cal.days[w.e].day,
        length: w.value,
        leaveDays: leave,
        efficiency: w.value / leave.length,
        holidays: hols
      };
    }).sort(function (a, b) { return a.start - b.start; });
    var totalDays = blocks.reduce(function (s, b) { return s + b.length; }, 0);
    var usedLeave = blocks.reduce(function (s, b) { return s + b.leaveDays.length; }, 0);
    return { period: opts.period, calendar: cal, blocks: blocks, totalDays: totalDays, usedLeave: usedLeave };
  }

  /* ------------------------------------------------------------
     表示用の文字列
     ------------------------------------------------------------ */

  var WEEKDAY_JA = ['日', '月', '火', '水', '木', '金', '土'];

  /** 日数 → "1/2(土)"。period を渡すと、期間外の日は "2026/12/29(火)" のように年もつける */
  function formatShort(day, period) {
    var p = H.fromDay(day);
    var y = period && (day < period.start || day > period.end) ? p.y + '/' : '';
    return y + p.m + '/' + p.d + '(' + WEEKDAY_JA[H.weekday(day)] + ')';
  }

  /** 連続する有給日を "5/6(水)〜5/8(金)" のようにまとめる */
  function formatDayList(days) {
    var out = [];
    var i = 0;
    while (i < days.length) {
      var j = i;
      while (j + 1 < days.length && days[j + 1] === days[j] + 1) j += 1;
      out.push(i === j ? formatShort(days[i]) : formatShort(days[i]) + '〜' + formatShort(days[j]));
      i = j + 1;
    }
    return out.join('、');
  }

  /** 結果のプレーンテキスト（コピー用） */
  function planToText(result, title) {
    var lines = [title];
    result.blocks.forEach(function (b, idx) {
      lines.push(
        (idx + 1) + '. ' + formatShort(b.start, result.period) + '〜' + formatShort(b.end, result.period) + ' ' + b.length + '連休' +
        '（有給 ' + b.leaveDays.length + '日: ' + formatDayList(b.leaveDays) + '）'
      );
    });
    lines.push('合計: 有給 ' + result.usedLeave + '日で 休み ' + result.totalDays + '日');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------
     ICS（RFC 5545）
     ------------------------------------------------------------ */

  function escapeIcsText(s) {
    return String(s)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n');
  }

  /** 75 オクテットを超える行を折り返す（UTF-8 の文字の途中では切らない） */
  function foldIcsLine(line) {
    var out = [];
    var cur = '';
    var curBytes = 0;
    var limit = 75;
    for (var ch of line) {
      var cp = ch.codePointAt(0);
      var bytes = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
      if (curBytes + bytes > limit) {
        out.push(cur);
        cur = ' ';
        curBytes = 1;
        limit = 75;
      }
      cur += ch;
      curBytes += bytes;
    }
    out.push(cur);
    return out.join('\r\n');
  }

  function icsDate(day) {
    return H.formatISO(day).replace(/-/g, '');
  }

  /**
   * 連休ごとの終日予定を ICS 文字列で返す。
   * @param {object} result plan() の戻り値
   * @param {string} stamp DTSTAMP（例: "20261130T000000Z"）。テストで固定できるよう引数にする
   */
  function toIcs(result, stamp) {
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//daily-useful-tools//yasumi-tsunagi//JA',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH'
    ];
    result.blocks.forEach(function (b) {
      var summary = b.length + '連休（有給 ' + b.leaveDays.length + '日）';
      var desc = '有給を取る日: ' + formatDayList(b.leaveDays) + '\nやすみつなぎで作成';
      lines.push(
        'BEGIN:VEVENT',
        'UID:yasumi-' + icsDate(b.start) + '-' + icsDate(b.end) + '@daily-useful-tools',
        'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + icsDate(b.start),
        'DTEND;VALUE=DATE:' + icsDate(b.end + 1),
        'SUMMARY:' + escapeIcsText(summary),
        'DESCRIPTION:' + escapeIcsText(desc),
        'TRANSP:TRANSPARENT',
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    return lines.map(foldIcsLine).join('\r\n') + '\r\n';
  }

  return {
    MAX_LEAVE: MAX_LEAVE,
    MAX_LINES: MAX_LINES,
    MAX_LINE_LENGTH: MAX_LINE_LENGTH,
    KIND: KIND,
    WEEKDAY_JA: WEEKDAY_JA,
    periodOf: periodOf,
    parseDateToken: parseDateToken,
    parseRanges: parseRanges,
    buildCalendar: buildCalendar,
    enumerateWindows: enumerateWindows,
    optimizeTotal: optimizeTotal,
    optimizeLongest: optimizeLongest,
    plan: plan,
    formatShort: formatShort,
    formatDayList: formatDayList,
    planToText: planToText,
    escapeIcsText: escapeIcsText,
    foldIcsLine: foldIcsLine,
    toIcs: toIcs
  };
});
