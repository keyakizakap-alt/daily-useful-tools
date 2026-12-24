/* ============================================================
   きじつナビ — 画面の処理
   計算は engine.js（グローバル Kijitsu）に任せ、ここでは入力の
   読み取りと結果の表示だけを行う。利用者の入力を innerHTML に
   入れない（すべて textContent で描画する）。
   ============================================================ */
(function () {
  'use strict';
  var K = window.Kijitsu;
  var STORE_KEY = 'kijitsu-navi:v1';

  /* ---------- 小さな道具 ---------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  /** 日本時間の今日（YYYY-MM-DD） */
  function todayJST() {
    var t = new Date(Date.now() + 9 * 3600000);
    return t.toISOString().slice(0, 10);
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
  }
  function save(patch) {
    try {
      var cur = load();
      Object.keys(patch).forEach(function (k) { cur[k] = patch[k]; });
      localStorage.setItem(STORE_KEY, JSON.stringify(cur));
    } catch (e) { /* 保存できない環境（プライベートモード等）では何もしない */ }
  }

  /** 結果の要点だけを読み上げる（カード全体は読み上げない） */
  function announce(msg) { var s = $('status'); s.textContent = ''; s.textContent = msg; }

  function showError(id, msg) {
    var p = $(id);
    p.textContent = msg || '';
    p.hidden = !msg;
  }

  function dayOfMonthValue(v) { return v === 'end' ? K.END : parseInt(v, 10); }

  function dayLabel(v) { return v === 'end' || v === K.END ? '月末' : v + '日'; }

  function fillDaySelect(select, def) {
    var o = el('option', null, '月末'); o.value = 'end'; select.appendChild(o);
    for (var d = 1; d <= 30; d++) {
      var opt = el('option', null, d + '日'); opt.value = String(d); select.appendChild(opt);
    }
    select.value = def;
  }

  /** 結果の1行（見出し・値・補足） */
  function stat(label, value, note, strong) {
    var row = el('div', 'stat' + (strong ? ' strong' : ''));
    row.appendChild(el('span', 'stat-label', label));
    row.appendChild(el('span', 'stat-value', value));
    if (note) row.appendChild(el('span', 'stat-note', note));
    return row;
  }

  /* ---------- タブ ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
    save({ tab: tab.id });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectTab(t, false); });
    t.addEventListener('keydown', function (e) {
      var j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = tabs.length - 1;
      if (j !== null) { e.preventDefault(); selectTab(tabs[j], true); }
    });
  });

  /* ---------- 支払期日 ---------- */
  var st = load();
  var dueForm = $('due-form');
  fillDaySelect($('due-closing'), 'end');
  fillDaySelect($('due-payday'), 'end');
  /** 保存値が選択肢にあるときだけ反映する（壊れた値・書き換えられた値は既定値のまま） */
  function restoreSelect(id, v) {
    var sel = $(id), want = String(v);
    if (v === undefined || v === null) return;
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === want) { sel.value = want; return; }
  }
  restoreSelect('due-closing', st.closing);
  restoreSelect('due-payday', st.payday);
  restoreSelect('due-offset', st.offset);
  restoreSelect('due-adjust', st.adjust);
  $('due-receipt').value = todayJST();

  Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b) {
    b.addEventListener('click', function () {
      var p = b.getAttribute('data-preset').split(',');
      $('due-closing').value = p[0];
      $('due-offset').value = p[1];
      $('due-payday').value = p[2];
      runDue();
    });
  });

  function conditionText(closing, offset, payday) {
    var months = ['当月', '翌月', '翌々月', '3か月後'];
    return dayLabel(closing) + '締め・' + months[offset] + dayLabel(payday) + '払い';
  }

  function runDue() {
    showError('due-error', '');
    var out = $('due-result');
    clear(out);
    var receipt = K.parseDate($('due-receipt').value);
    if (receipt === null) {
      showError('due-error', '受領日を ' + K.MIN_YEAR + '〜' + K.MAX_YEAR + ' 年の日付で入力してください。');
      return;
    }
    var closingV = $('due-closing').value, payV = $('due-payday').value;
    var offset = parseInt($('due-offset').value, 10), adjust = $('due-adjust').value;
    save({ closing: closingV, payday: payV, offset: offset, adjust: adjust });
    var cond = {
      closingDay: dayOfMonthValue(closingV), payMonthOffset: offset,
      payDay: dayOfMonthValue(payV), adjust: adjust, opts: { calendar: 'bank' }
    };
    var r;
    try {
      r = K.computeDueDate({
        receipt: receipt, closingDay: cond.closingDay, payMonthOffset: offset,
        payDay: cond.payDay, adjust: adjust, opts: cond.opts
      });
    } catch (e) {
      showError('due-error', e.message);
      return;
    }

    var card = el('div', 'card');
    card.appendChild(el('p', 'cond', conditionText(closingV, offset, payV)));
    announce('支払期日は ' + K.formatJa(r.due) + '。受領日から ' + r.elapsedDays + ' 日目です。');
    var head = el('div', 'hero');
    head.appendChild(el('span', 'hero-label', '支払期日'));
    head.appendChild(el('span', 'hero-value', K.formatJa(r.due)));
    card.appendChild(head);

    var steps = el('div', 'stats');
    steps.appendChild(stat('受領日', K.formatJa(r.receipt)));
    steps.appendChild(stat('締め日', K.formatJa(r.closing)));
    steps.appendChild(stat('約定の支払日', K.formatJa(r.nominal),
      r.adjustedReason ? r.adjustedReason + 'のため、' + (r.due < r.nominal ? '前の営業日' : '次の営業日') + 'にずらしました' :
        (K.isBusinessDay(r.nominal, cond.opts) ? '銀行の営業日です' : '休業日ですが、ずらさない設定です')));
    card.appendChild(steps);

    if (r.beforeReceipt) {
      var odd = el('div', 'limit warn');
      odd.appendChild(el('p', 'limit-title', '前倒しした支払日が受領日より前になりました'));
      odd.appendChild(el('p', null, '約定の支払日が休業日で、前の営業日が受領日より前です。「次の営業日に払う」に切り替えるか、取引先と支払日を確認してください。'));
      card.appendChild(odd);
    } else {
      card.appendChild(limitBox(r));
    }

    // この条件の1年間の最悪ケース
    try {
      var y = K.fromDay(r.receipt).y;
      var w = K.worstCaseOfYear(y, cond);
      var line = y + '年のどの日に受領しても、この条件の支払いは最長 ' + w.worstElapsed + ' 日目です（' +
        K.formatJa(w.worstReceipt) + ' に受領した場合）。';
      if (w.exceedCount === 0) line += '1年を通して60日以内に収まります。';
      else if (w.overTwoMonthsCount === 0) line += '60日を超える受領日が ' + w.exceedCount + ' 日ありますが、すべて受領後2か月以内です。';
      else line += '60日を超える受領日が ' + w.exceedCount + ' 日、そのうち受領後2か月も超える日が ' + w.overTwoMonthsCount + ' 日あります。';
      card.appendChild(el('p', 'note', line));
    } catch (e) { /* 年の終わりが計算範囲外のときは省略 */ }

    var dl = el('button', 'ghost', '支払期日をカレンダーに登録（.ics）');
    dl.type = 'button';
    dl.addEventListener('click', function () {
      var now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
      var uid = 'kijitsu-' + K.formatISO(r.due) + '-' + Math.random().toString(36).slice(2) + '@kijitsu-navi';
      var ics = K.buildIcs(r.due, '支払期日', conditionText(closingV, offset, payV) + ' / 受領日 ' + K.formatJa(r.receipt), now, uid);
      download('shiharai-' + K.formatISO(r.due) + '.ics', ics, 'text/calendar');
    });
    card.appendChild(dl);
    out.appendChild(card);
  }

  /** 60日の目安の表示（受領日を1日目として数える） */
  function limitBox(r) {
    var cls = { ok: 'ok', monthly: 'caution', over: 'warn' }[r.limitLevel];
    var box = el('div', 'limit ' + cls);
    var title = {
      ok: '受領日から ' + r.elapsedDays + ' 日目の支払いです（60日以内）',
      monthly: '受領日から ' + r.elapsedDays + ' 日目の支払いです（60日は超えるが、受領後2か月以内）',
      over: '受領日から ' + r.elapsedDays + ' 日目の支払いです（60日も2か月も超えています）'
    }[r.limitLevel];
    box.appendChild(el('p', 'limit-title', title));
    box.appendChild(el('p', null, '60日目は ' + K.formatJa(r.limitDay) + '、受領後2か月の満了日は ' + K.formatJa(r.twoMonthDay) + ' です。' +
      (r.limitLevel === 'ok' && r.limitIsClosed ? '60日目は銀行の休業日なので、振込は前の営業日までに手配してください。' : '')));
    if (r.limitLevel === 'monthly') {
      box.appendChild(el('p', null, '毎月の締め日でまとめて払う場合、フリーランス法の「60日以内」は「受領後2か月以内」として運用されると公正取引委員会の説明会で示されたと報じられています。自社の取引が当てはまるかは、公正取引委員会のQ&Aで確認してください。'));
    } else if (r.limitLevel === 'over') {
      box.appendChild(el('p', null, 'フリーランス法では、支払期日を受領日から60日以内（締め制度では2か月以内として運用）のできる限り短い期間に定めます。条件を短くできないか取引先と確認してください。'));
    }
    box.appendChild(el('p', 'fine', 'この表示は日付の計算結果で、法的な判断ではありません。'));
    return box;
  }

  function download(name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    var a = el('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  dueForm.addEventListener('submit', function (e) { e.preventDefault(); runDue(); });

  /* ---------- 営業日 ---------- */
  var bizForm = $('biz-form');
  $('biz-start').value = todayJST();
  if (st.cal) {
    var radio = bizForm.querySelector('input[name="biz-cal"][value="' + (st.cal === 'company' ? 'company' : 'bank') + '"]');
    if (radio) radio.checked = true;
  }
  $('biz-yearend').checked = !!st.yearEnd;
  if (typeof st.extra === 'string') $('biz-extra').value = st.extra.slice(0, 20000);

  function bizMode() { return bizForm.querySelector('input[name="biz-mode"]:checked').value; }
  function syncMode() {
    var m = bizMode();
    Array.prototype.forEach.call(bizForm.querySelectorAll('[data-mode]'), function (f) {
      f.hidden = f.getAttribute('data-mode') !== m;
    });
    clear($('biz-result'));
    showError('biz-error', '');
  }
  Array.prototype.forEach.call(bizForm.querySelectorAll('input[name="biz-mode"]'), function (r) {
    r.addEventListener('change', syncMode);
  });

  function runBiz() {
    showError('biz-error', '');
    var out = $('biz-result');
    clear(out);
    var cal = bizForm.querySelector('input[name="biz-cal"]:checked').value;
    var extraText = $('biz-extra').value;
    var parsed = K.parseExtraHolidays(extraText);
    var opts = { calendar: cal, yearEndHoliday: $('biz-yearend').checked, extraHolidays: parsed.holidays };
    save({ cal: cal, yearEnd: opts.yearEndHoliday, extra: extraText.slice(0, 20000) });
    if (parsed.errors.length) {
      showError('biz-error', '会社の休業日の ' + parsed.errors.slice(0, 5).join('・') + ' 行目が読み取れません。「2026-12-28」の形で、' +
        K.MIN_YEAR + '〜' + K.MAX_YEAR + ' 年の日付を書いてください。');
      return;
    }
    var start = K.parseDate($('biz-start').value);
    if (start === null) { showError('biz-error', '基準日を ' + K.MIN_YEAR + '〜' + K.MAX_YEAR + ' 年の日付で入力してください。'); return; }

    var card = el('div', 'card');
    try {
      if (bizMode() === 'add') {
        var nStr = $('biz-n').value.trim();
        if (!/^-?\d{1,3}$/.test(nStr)) throw new RangeError('営業日数は -999〜999 の整数で入力してください。');
        var n = parseInt(nStr, 10);
        var res = K.addBusinessDays(start, n, opts);
        var head = el('div', 'hero');
        head.appendChild(el('span', 'hero-label', K.formatJa(start) + ' の ' + Math.abs(n) + ' 営業日' + (n < 0 ? '前' : '後')));
        head.appendChild(el('span', 'hero-value', K.formatJa(res)));
        card.appendChild(head);
        announce(Math.abs(n) + ' 営業日' + (n < 0 ? '前' : '後') + 'は ' + K.formatJa(res) + ' です。');
        var span = n < 0 ? K.countBetween(res, start, opts) : K.countBetween(start, res, opts);
        var stats = el('div', 'stats');
        stats.appendChild(stat('暦の日数', span.calendarDays + ' 日'));
        stats.appendChild(stat('そのうち休業日', span.closedDays + ' 日'));
        card.appendChild(stats);
        if (n === 0) card.appendChild(el('p', 'note', '0営業日は基準日そのものです。'));
        if (!K.isBusinessDay(start, opts)) card.appendChild(el('p', 'note', '基準日は休業日（' + K.closedReason(start, opts) + '）です。基準日そのものは数えず、翌日から数えています。'));
        card.appendChild(closedList(n < 0 ? res : start, n < 0 ? start : res, opts));
      } else {
        var end = K.parseDate($('biz-end').value);
        if (end === null) throw new RangeError('終了日を ' + K.MIN_YEAR + '〜' + K.MAX_YEAR + ' 年の日付で入力してください。');
        var c = K.countBetween(start, end, opts);
        var h2 = el('div', 'hero');
        h2.appendChild(el('span', 'hero-label', K.formatJa(start) + ' の翌日から ' + K.formatJa(end) + ' まで'));
        h2.appendChild(el('span', 'hero-value', c.businessDays + ' 営業日'));
        card.appendChild(h2);
        announce('期間内の営業日は ' + c.businessDays + ' 日です。');
        var s2 = el('div', 'stats');
        s2.appendChild(stat('暦の日数', c.calendarDays + ' 日'));
        s2.appendChild(stat('そのうち休業日', c.closedDays + ' 日'));
        card.appendChild(s2);
        card.appendChild(closedList(start, end, opts));
      }
    } catch (e) {
      showError('biz-error', e.message);
      return;
    }
    out.appendChild(card);
  }

  /** 期間内の休業日（土日以外）の一覧。土日は件数だけ表示する */
  function closedList(from, to, opts) {
    var wrap = el('details', 'closed');
    var items = [], weekend = 0;
    for (var d = from + 1; d <= to; d++) {
      var why = K.closedReason(d, opts);
      if (!why) continue;
      if (why === '土曜日' || why === '日曜日') { weekend++; continue; }
      items.push(K.formatJa(d) + '　' + why);
    }
    wrap.appendChild(el('summary', null, '期間内の休業日（土日 ' + weekend + ' 日・それ以外 ' + items.length + ' 日）'));
    if (items.length) {
      var ul = el('ul');
      items.slice(0, 200).forEach(function (t) { ul.appendChild(el('li', null, t)); });
      wrap.appendChild(ul);
    } else {
      wrap.appendChild(el('p', 'note', '土日以外の休業日はありません。'));
    }
    return wrap;
  }

  bizForm.addEventListener('submit', function (e) { e.preventDefault(); runBiz(); });

  /* ---------- 祝日一覧 ---------- */
  var yearInput = $('hol-year');
  yearInput.value = todayJST().slice(0, 4);

  function runHol() {
    showError('hol-error', '');
    var out = $('hol-result');
    clear(out);
    var y = Number(yearInput.value);
    var list = /^\d{4}$/.test(yearInput.value) ? K.listHolidays(y) : null;
    if (!list) { showError('hol-error', K.MIN_YEAR + '〜' + K.MAX_YEAR + ' の年を入力してください。'); return; }
    var card = el('div', 'card');
    card.appendChild(el('p', 'cond', y + '年の祝日・休日（' + list.length + ' 日）'));
    var ul = el('ul', 'hol-list');
    list.forEach(function (h) {
      var li = el('li', h.name === '振替休日' || h.name === '国民の休日' ? 'sub' : null);
      li.appendChild(el('span', 'hol-date', h.label));
      li.appendChild(el('span', 'hol-name', h.name));
      ul.appendChild(li);
    });
    card.appendChild(ul);
    var y0 = Number(todayJST().slice(0, 4));
    if (y > y0 + 1) card.appendChild(el('p', 'note', '春分の日・秋分の日は計算上の予測です（正式には前年2月の官報で決まります）。'));
    out.appendChild(card);
  }
  yearInput.addEventListener('change', runHol);
  $('hol-prev').addEventListener('click', function () {
    var v = Number(yearInput.value) || K.MIN_YEAR + 1; yearInput.value = String(Math.max(K.MIN_YEAR, v - 1)); runHol();
  });
  $('hol-next').addEventListener('click', function () {
    var v = Number(yearInput.value) || K.MIN_YEAR - 1; yearInput.value = String(Math.min(K.MAX_YEAR, v + 1)); runHol();
  });

  /* ---------- 初期表示 ---------- */
  runDue();
  runHol();
  var saved = st.tab && $(st.tab);
  if (saved && saved.getAttribute('role') === 'tab') selectTab(saved, false);
})();
