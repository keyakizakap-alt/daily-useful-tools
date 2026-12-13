/* ============================================================
   やすみつなぎ — 画面
   ------------------------------------------------------------
   入力の読み取りと描画だけを行う。計算は planner.js / holidays.js。
   描画は textContent と createElement のみ（innerHTML を使わない）。
   ============================================================ */
(function () {
  'use strict';

  var H = window.YasumiHolidays;
  var P = window.YasumiPlanner;
  var STORE_KEY = 'yasumi-tsunagi:v1';

  var $ = function (id) { return document.getElementById(id); };
  var form = $('form');
  var lastResult = null;
  var lastTitle = '';

  /* ------------------------------------------------------------
     小さな DOM ヘルパー
     ------------------------------------------------------------ */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    (children || []).forEach(function (c) {
      if (c == null) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  /* ------------------------------------------------------------
     今日（端末の暦の日付）
     ------------------------------------------------------------ */
  var now = new Date();
  var today = { y: now.getFullYear(), m: now.getMonth() + 1 };
  // 春分・秋分の正式な日付は前年2月の官報で公表される
  var officialThrough = today.y + (today.m >= 2 ? 1 : 0);

  /* ------------------------------------------------------------
     入力欄の初期化
     ------------------------------------------------------------ */
  function initYears() {
    var sel = $('year');
    var from = Math.max(H.MIN_YEAR, today.y - 1);
    var to = Math.min(H.MAX_YEAR, today.y + 4);
    for (var y = from; y <= to; y++) sel.appendChild(el('option', { value: String(y), text: y + '年' }));
    var def = today.m >= 10 ? today.y + 1 : today.y;
    sel.value = String(Math.min(Math.max(def, from), to));
  }

  function initWeekdays() {
    var box = $('weekdays');
    P.WEEKDAY_JA.forEach(function (name, idx) {
      var input = el('input', { type: 'checkbox', name: 'weeklyOff', value: String(idx), 'aria-label': name + '曜日を週休日にする' });
      if (idx === 0 || idx === 6) input.checked = true;
      box.appendChild(el('label', null, [input, el('span', { 'aria-hidden': 'true', text: name })]));
    });
  }

  /* ------------------------------------------------------------
     保存（任意・端末内のみ）
     ------------------------------------------------------------ */
  function readState() {
    return {
      year: $('year').value,
      startMonth: form.querySelector('input[name=startMonth]:checked').value,
      leave: $('leave').value,
      mode: form.querySelector('input[name=mode]:checked').value,
      weeklyOff: Array.prototype.map.call(form.querySelectorAll('input[name=weeklyOff]:checked'), function (i) { return i.value; }),
      includeHolidays: $('includeHolidays').checked,
      company: $('company').value,
      blocked: $('blocked').value
    };
  }

  function applyState(s) {
    if (!s || typeof s !== 'object') return;
    if (typeof s.year === 'string' && $('year').querySelector('option[value="' + s.year.replace(/[^0-9]/g, '') + '"]')) $('year').value = s.year;
    ['startMonth', 'mode'].forEach(function (name) {
      var input = form.querySelector('input[name=' + name + '][value="' + String(s[name]).replace(/[^a-z0-9]/g, '') + '"]');
      if (input) input.checked = true;
    });
    if (typeof s.leave === 'string') $('leave').value = s.leave.slice(0, 3);
    if (Array.isArray(s.weeklyOff)) {
      form.querySelectorAll('input[name=weeklyOff]').forEach(function (i) { i.checked = s.weeklyOff.indexOf(i.value) !== -1; });
    }
    if (typeof s.includeHolidays === 'boolean') $('includeHolidays').checked = s.includeHolidays;
    if (typeof s.company === 'string') $('company').value = s.company.slice(0, 5000);
    if (typeof s.blocked === 'string') $('blocked').value = s.blocked.slice(0, 5000);
    if (s.company || s.blocked) $('more').open = true;
  }

  function save() {
    if (!$('remember').checked) return;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(readState())); } catch (e) { /* 保存できない環境でも動作を続ける */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      applyState(JSON.parse(raw));
      $('remember').checked = true;
    } catch (e) { /* 壊れたデータや保存不可の環境は無視する */ }
  }

  function forget() {
    try { localStorage.removeItem(STORE_KEY); } catch (e) { /* noop */ }
  }

  /* ------------------------------------------------------------
     計算と描画
     ------------------------------------------------------------ */
  function readLeave() {
    var raw = String($('leave').value).normalize('NFKC').trim();
    if (!/^\d{1,2}$/.test(raw)) return null;
    var n = parseInt(raw, 10);
    return n >= 1 && n <= P.MAX_LEAVE ? n : null;
  }

  function update() {
    var errorsBox = $('errors');
    clear(errorsBox);
    var year = parseInt($('year').value, 10);
    var startMonth = parseInt(form.querySelector('input[name=startMonth]:checked').value, 10);
    var mode = form.querySelector('input[name=mode]:checked').value;
    var leave = readLeave();
    var period = P.periodOf(year, startMonth);

    if (leave == null) {
      renderMessage('有給の日数は 1〜' + P.MAX_LEAVE + ' の数字で入力してください。');
      return;
    }

    var company = P.parseRanges($('company').value, period);
    var blocked = P.parseRanges($('blocked').value, period);
    company.errors.forEach(function (e) { errorsBox.appendChild(el('li', { text: '会社の休み ' + e.line + '行目「' + e.text + '」: ' + e.reason })); });
    blocked.errors.forEach(function (e) { errorsBox.appendChild(el('li', { text: '取れない時期 ' + e.line + '行目「' + e.text + '」: ' + e.reason })); });
    if (company.errors.length || blocked.errors.length) $('more').open = true;

    var weeklyOff = Array.prototype.map.call(form.querySelectorAll('input[name=weeklyOff]:checked'), function (i) { return parseInt(i.value, 10); });

    var result;
    try {
      result = P.plan({
        period: period,
        weeklyOff: weeklyOff,
        includeHolidays: $('includeHolidays').checked,
        companyRanges: company.ranges,
        blockedRanges: blocked.ranges,
        leaveDays: leave,
        mode: mode
      });
    } catch (e) {
      renderMessage(e && e.message ? e.message : '計算できませんでした。条件を見直してください。');
      return;
    }
    lastResult = result;
    lastTitle = 'やすみつなぎ ' + periodLabel(year, startMonth) + '（有給' + leave + '日・' + (mode === 'longest' ? '最長連休' : '合計最大') + '）';
    renderSummary(result, leave, mode);
    renderBlocks(result);
    renderCalendar(result);
    renderNote(period);
    save();
  }

  function periodLabel(year, startMonth) {
    return startMonth === 1 ? year + '年' : year + '年度';
  }

  function renderMessage(text) {
    lastResult = null;
    var s = $('summary');
    clear(s);
    s.appendChild(el('p', { class: 'empty', text: text }));
    clear($('blocks'));
    setActions(false);
  }

  function setActions(enabled) {
    $('ics').disabled = !enabled;
    $('copy').disabled = !enabled;
    if (!enabled) $('mini-text').textContent = $('summary').textContent;
  }

  /* スマホでは結果が条件の下に来るため、結果が画面外のあいだ下部に要約バーを出す */
  function initMinibar() {
    var bar = $('minibar');
    $('mini-go').addEventListener('click', function () {
      var r = $('result');
      r.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      r.focus({ preventScroll: true });
    });
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      var visible = entries[0].isIntersecting;
      bar.hidden = visible;
      document.body.classList.toggle('has-minibar', !visible);
    });
    io.observe($('result'));
  }

  function renderSummary(result, leave, mode) {
    var s = $('summary');
    clear(s);
    if (!result.blocks.length) {
      s.appendChild(el('p', { class: 'empty', text: '有給を入れられる平日が見つかりませんでした。週休日や「取れない時期」を見直してください。' }));
      setActions(false);
      return;
    }
    var big = el('p', { class: 'big' }, [
      '有給 ', el('em', { text: result.usedLeave + '日' }), ' で ',
      mode === 'longest' ? '最長 ' : '合計 ',
      el('em', { text: result.totalDays + '日' }), mode === 'longest' ? ' の連休' : ' の休み'
    ]);
    s.appendChild(big);
    $('mini-text').textContent = big.textContent;
    var sub = mode === 'longest'
      ? '有給' + leave + '日以内で、いちばん長くつながる1回の連休です。'
      : result.blocks.length + '回の連休に分けて取ると、休みの合計が最も多くなります。' +
        (result.usedLeave < leave ? '（残りの' + (leave - result.usedLeave) + '日は、どこに入れても休みが増えないため使っていません）' : '');
    s.appendChild(el('p', { class: 'sub', text: sub }));
    setActions(true);
  }

  function renderBlocks(result) {
    var list = $('blocks');
    clear(list);
    result.blocks.forEach(function (b) {
      var hols = b.holidays.map(function (h) { return h.name; });
      var uniq = hols.filter(function (n, i) { return hols.indexOf(n) === i; });
      list.appendChild(el('li', { class: 'block' }, [
        el('div', { class: 'head' }, [
          el('span', { class: 'len', text: b.length + '連休' }),
          el('span', { class: 'range', text: P.formatShort(b.start, result.period) + '〜' + P.formatShort(b.end, result.period) }),
          el('span', { class: 'eff', text: '有給1日あたり ' + (Math.round(b.efficiency * 10) / 10) + '日休める' })
        ]),
        el('p', { class: 'leave' }, ['有給を取る日（' + b.leaveDays.length + '日）: ', el('strong', { text: P.formatDayList(b.leaveDays) })]),
        uniq.length ? el('p', { class: 'hols', text: 'つながる祝日: ' + uniq.join('・') }) : null
      ]));
    });
  }

  var KIND_LABEL = { work: '平日', weekend: '週休日', holiday: '祝日', company: '会社の休み' };

  function renderCalendar(result) {
    var box = $('calendar');
    clear(box);
    var cal = result.calendar;
    var leaveSet = new Set();
    var blockSet = new Set();
    result.blocks.forEach(function (b) {
      b.leaveDays.forEach(function (d) { leaveSet.add(d); });
      for (var d = b.start; d <= b.end; d++) blockSet.add(d);
    });
    var info = new Map();
    cal.days.forEach(function (d) { info.set(d.day, d); });

    var start = H.fromDay(result.period.start);
    for (var i = 0; i < 12; i++) {
      var m = ((start.m - 1 + i) % 12) + 1;
      var y = start.y + Math.floor((start.m - 1 + i) / 12);
      var first = H.toDay(y, m, 1);
      var nextFirst = m === 12 ? H.toDay(y + 1, 1, 1) : H.toDay(y, m + 1, 1);
      var table = el('table', null, [
        el('thead', null, [el('tr', null, P.WEEKDAY_JA.map(function (w) { return el('th', { scope: 'col', text: w }); }))])
      ]);
      var tbody = el('tbody');
      var tr = el('tr');
      for (var pad = 0; pad < H.weekday(first); pad++) tr.appendChild(el('td'));
      for (var day = first; day < nextFirst; day++) {
        if (H.weekday(day) === 0 && tr.childNodes.length) { tbody.appendChild(tr); tr = el('tr'); }
        tr.appendChild(el('td', null, [dayCell(day, info.get(day), leaveSet.has(day), blockSet.has(day))]));
      }
      tbody.appendChild(tr);
      table.appendChild(tbody);
      box.appendChild(el('div', { class: 'month' }, [el('h3', { text: y + '年' + m + '月' }), table]));
    }
  }

  function dayCell(day, d, isLeave, inBlock) {
    var p = H.fromDay(day);
    var classes = ['d'];
    var mark = '';
    var desc = [];
    if (isLeave) { classes.push('leave'); mark = '有'; desc.push('有給'); }
    else if (d.kind !== 'work') classes.push(d.kind);
    if (!isLeave && d.kind === 'holiday') mark = '祝';
    if (!isLeave && d.kind === 'company') mark = '社';
    if (d.blocked && !isLeave) { classes.push('blocked'); mark = mark || '×'; desc.push('有給を取れない時期'); }
    if (inBlock) classes.push('inblock');
    if (!isLeave) desc.push(KIND_LABEL[d.kind]);
    if (d.holiday) desc.push(d.holiday.name + (d.holiday.estimated && p.y > officialThrough ? '（推定）' : ''));
    if (inBlock) desc.push('連休中');
    var label = p.m + '月' + p.d + '日 ' + P.WEEKDAY_JA[H.weekday(day)] + '曜 ' + desc.join('・');
    var node = el('span', { class: classes.join(' '), title: label, 'aria-label': label, role: 'img' }, [String(p.d)]);
    if (mark) node.appendChild(el('span', { class: 'mk', 'aria-hidden': 'true', text: mark }));
    return node;
  }

  function renderNote(period) {
    var y0 = H.fromDay(period.start).y;
    var y1 = H.fromDay(period.end).y;
    var est = [];
    for (var y = y0; y <= y1; y++) if (y > officialThrough) est.push(y + '年');
    $('note').textContent = est.length
      ? est.join('・') + 'の春分の日・秋分の日はまだ正式に公表されていないため、計算による推定です。'
      : '';
  }

  /* ------------------------------------------------------------
     出力
     ------------------------------------------------------------ */
  function toast(text) {
    var t = $('toast');
    t.textContent = text;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { t.textContent = ''; }, 3000);
  }

  function downloadIcs() {
    if (!lastResult || !lastResult.blocks.length) return;
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    var blob = new Blob([P.toIcs(lastResult, stamp)], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = el('a', { href: url, download: 'yasumi-' + H.formatISO(lastResult.period.start).slice(0, 7) + '.ics' });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('.ics ファイルを保存しました。カレンダーアプリで開くと予定に追加できます。');
  }

  function copyText() {
    if (!lastResult || !lastResult.blocks.length) return;
    var text = P.planToText(lastResult, lastTitle);
    var done = function () { toast('結果をコピーしました。'); };
    var fallback = function () {
      var ta = el('textarea', { 'aria-hidden': 'true' });
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? '結果をコピーしました。' : 'コピーできませんでした。結果を長押しして選択してください。');
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  /* ------------------------------------------------------------
     イベント
     ------------------------------------------------------------ */
  var timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(update, 150);
  }

  function init() {
    initYears();
    initWeekdays();
    initMinibar();
    load();
    form.addEventListener('input', schedule);
    form.addEventListener('change', schedule);
    form.addEventListener('submit', function (e) { e.preventDefault(); update(); });
    form.querySelectorAll('.step').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cur = readLeave() || 1;
        var next = Math.min(P.MAX_LEAVE, Math.max(1, cur + parseInt(btn.getAttribute('data-step'), 10)));
        $('leave').value = String(next);
        update();
      });
    });
    $('leave').addEventListener('blur', function () {
      var n = readLeave();
      if (n != null) $('leave').value = String(n);
    });
    $('remember').addEventListener('change', function () {
      if ($('remember').checked) { save(); toast('この端末に条件を保存しました。'); }
      else { forget(); toast('保存をやめ、保存した条件を消しました。'); }
    });
    $('clear').addEventListener('click', function () {
      forget();
      $('remember').checked = false;
      toast('保存した条件を消しました。');
    });
    $('ics').addEventListener('click', downloadIcs);
    $('copy').addEventListener('click', copyText);
    update();
  }

  init();
})();
