/*
 * つつみ帖 — 画面の組み立て。描画は textContent / createElement のみ（innerHTML は使わない）。
 */
(function () {
  "use strict";
  var T = window.Tsutsumi;
  var SVG_NS = "http://www.w3.org/2000/svg";

  var state = { eventId: null, relationId: null, religionId: "unknown" };

  var els = {
    events: document.getElementById("events"),
    relation: document.getElementById("relation"),
    religion: document.getElementById("religion"),
    religionField: document.getElementById("religion-field"),
    resultBody: document.getElementById("result-body"),
    amount: document.getElementById("amount"),
    name: document.getElementById("name"),
    amountResult: document.getElementById("amount-result"),
    commonNote: document.getElementById("common-note"),
  };

  function el(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function svg(tag, attrs) {
    var e = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach(function (k) { e.setAttribute(k, String(attrs[k])); });
    return e;
  }

  var NAME_MAX = 10;

  var BAND_COLORS = {
    gold: ["#c9c9c9", "#c8a43a"],
    red: ["#d9d4cc", "#c8364a"],
    black: ["#d9d4cc", "#2b2b2b"],
  };

  // 縦書きの文字列を1文字ずつ置く（CSP で style 属性を使えないため）
  function verticalText(parent, text, x, yStart, size, maxChars) {
    var chars = Array.from(text).slice(0, maxChars);
    chars.forEach(function (ch, i) {
      var t = svg("text", { x: x, y: yStart + i * (size + 2), "font-size": size, "text-anchor": "middle", "dominant-baseline": "hanging", fill: "#1d1a17", "font-family": "serif" });
      t.textContent = ch === " " || ch === "　" ? "" : ch;
      parent.appendChild(t);
    });
  }

  function drawEnvelope(guide, name) {
    var root = svg("svg", { viewBox: "0 0 150 230", role: "img", "aria-label": "袋の図: " + guide.mizuhiki.color + "の" + guide.mizuhiki.knot + "、表書き「" + guide.omote[0] + "」" });
    root.appendChild(svg("rect", { x: 3, y: 3, width: 144, height: 224, rx: 4, fill: "#fbf8f2", stroke: "#cfc6b8", "stroke-width": 2 }));
    var m = guide.mizuhiki;
    if (m.knotKey !== "none") {
      var c = BAND_COLORS[m.colorKey];
      for (var i = 0; i < 5; i++) {
        var y = 104 + i * 3;
        root.appendChild(svg("line", { x1: 3, y1: y, x2: 75, y2: y, stroke: c[0], "stroke-width": 2 }));
        root.appendChild(svg("line", { x1: 75, y1: y, x2: 147, y2: y, stroke: c[1], "stroke-width": 2 }));
      }
      if (m.knotKey === "chou") {
        root.appendChild(svg("ellipse", { cx: 58, cy: 110, rx: 17, ry: 10, fill: "none", stroke: c[0], "stroke-width": 4 }));
        root.appendChild(svg("ellipse", { cx: 92, cy: 110, rx: 17, ry: 10, fill: "none", stroke: c[1], "stroke-width": 4 }));
        root.appendChild(svg("path", { d: "M70 116 L56 146 M80 116 L94 146", stroke: c[1], "stroke-width": 4, fill: "none" }));
      } else {
        // 結び切り（あわじ結び）: 輪の小さい結び目と、左右へ流れる端。蝶結びの大きな輪と見分けられるようにする
        root.appendChild(svg("circle", { cx: 70, cy: 110, r: 6, fill: "none", stroke: c[0], "stroke-width": 3 }));
        root.appendChild(svg("circle", { cx: 80, cy: 110, r: 6, fill: "none", stroke: c[1], "stroke-width": 3 }));
        root.appendChild(svg("circle", { cx: 75, cy: 102, r: 6, fill: "none", stroke: c[1], "stroke-width": 3 }));
      }
    } else {
      root.appendChild(svg("path", { d: "M75 112 v24 M66 120 h18", stroke: "#8a8070", "stroke-width": 2, fill: "none" }));
    }
    verticalText(root, guide.omote[0], 75, 18, 17, 5);
    var nameChars = Array.from(name || "").length;
    // 帯の下（y=150〜224）に収まるよう、文字数に応じて大きさを変える
    var nameSize = nameChars > 0 ? Math.min(12, Math.floor(74 / nameChars) - 2) : 12;
    verticalText(root, name || "", 75, 150, nameSize, NAME_MAX);
    var wrap = el("figure", "envelope");
    wrap.appendChild(root);
    wrap.appendChild(el("figcaption", "env-caption", "袋のイメージ（簡略図）"));
    return wrap;
  }

  function addSpec(dl, term, value, sub) {
    dl.appendChild(el("dt", null, term));
    var dd = el("dd");
    if (Array.isArray(value)) {
      value.forEach(function (v) { dd.appendChild(el("span", "omote", v)); });
    } else {
      dd.appendChild(document.createTextNode(value));
    }
    if (sub) dd.appendChild(el("span", "sub", sub));
    dl.appendChild(dd);
  }

  function currentGuide() {
    return T.getGuide(state.eventId, state.relationId, state.religionId);
  }

  // 名前の入力では袋の図だけを差し替える（読み上げ領域全体を作り直さない）
  function renderEnvelopeOnly() {
    var g = currentGuide();
    var old = els.resultBody.querySelector("figure.envelope");
    if (!g || !old) return;
    old.parentNode.replaceChild(drawEnvelope(g, els.name.value.trim()), old);
  }

  function renderResult() {
    clear(els.resultBody);
    var g = currentGuide();
    if (!g) {
      els.resultBody.appendChild(el("p", "empty", state.eventId ? "相手との関係を選ぶと、ここに包み方が表示されます。" : "場面と相手を選ぶと、ここに包み方が表示されます。"));
      return;
    }
    var summary = el("div", "summary");
    summary.appendChild(drawEnvelope(g, els.name.value.trim()));
    var body = el("div");
    var big = el("p", "amount-big", "包む金額の目安");
    big.appendChild(el("strong", null, T.formatYen(g.amount.typical)));
    body.appendChild(big);
    body.appendChild(el("p", "amount-range", "よくある範囲: " + T.formatYen(g.amount.min) + "〜" + T.formatYen(g.amount.max) + "（" + g.relationLabel + "）"));
    var dl = el("dl", "spec");
    addSpec(dl, "水引", g.mizuhiki.color + "・" + g.mizuhiki.knot, g.mizuhiki.reason);
    addSpec(dl, "表書き", g.omote, "左から順に、よく使われるもの。下段の中央に名前を書く。");
    addSpec(dl, "お札", g.bills.label, g.bills.detail + " " + g.bills.direction);
    addSpec(dl, "墨", g.ink);
    addSpec(dl, "袱紗", g.fukusa);
    addSpec(dl, "中袋", g.nakabukuro);
    body.appendChild(dl);
    summary.appendChild(body);
    els.resultBody.appendChild(summary);
    var ul = el("ul", "notes");
    g.notes.forEach(function (n) { ul.appendChild(el("li", null, n)); });
    els.resultBody.appendChild(ul);
  }

  // 色だけに頼らず、先頭に種類を文字で示す
  var LEVEL_LABEL = { error: "入力エラー", warn: "注意", info: "目安", ok: "確認OK" };
  function msg(level, text) {
    var p = el("p", "msg " + level);
    p.appendChild(el("strong", null, LEVEL_LABEL[level] + ": "));
    p.appendChild(document.createTextNode(text));
    return p;
  }

  function renderAmount() {
    clear(els.amountResult);
    els.amount.removeAttribute("aria-invalid");
    var raw = els.amount.value;
    if (raw.trim() === "") return;
    var parsed = T.parseAmount(raw);
    if (!parsed.ok) {
      els.amountResult.appendChild(msg("error", parsed.error));
      els.amount.setAttribute("aria-invalid", "true");
      return;
    }
    if (!state.eventId) {
      els.amountResult.appendChild(msg("info", "場面を選ぶと、その場面に合わせて金額を点検します。"));
    }
    T.checkAmount(parsed.value, state.eventId, state.relationId).forEach(function (w) {
      els.amountResult.appendChild(msg(w.level, w.message));
    });
    var box = el("div", "daiji");
    var a = el("div");
    a.appendChild(el("span", "sub", "中袋に書く金額（大字）"));
    a.appendChild(el("b", null, T.toDaiji(parsed.value)));
    var b = el("div");
    b.appendChild(el("span", "sub", "漢数字で書く場合"));
    b.appendChild(el("b", null, T.toKansuji(parsed.value)));
    box.appendChild(a);
    box.appendChild(b);
    els.amountResult.appendChild(box);
  }

  function fillSelect(select, items, selectedId) {
    clear(select);
    items.forEach(function (it) {
      var o = el("option", null, it.label);
      o.value = it.id;
      if (it.id === selectedId) o.selected = true;
      select.appendChild(o);
    });
  }

  function selectEvent(id) {
    state.eventId = id;
    // 相手は自動で決めない（選ばないまま友人向けの金額を見て誤解するのを防ぐ）
    state.relationId = null;
    fillSelect(els.relation, [{ id: "", label: "選んでください" }].concat(T.listRelations(id)), "");
    els.religionField.hidden = !T.needsReligion(id);
    renderResult();
    renderAmount();
  }

  function buildEvents() {
    T.listEvents().forEach(function (ev) {
      var label = el("label", "event");
      label.setAttribute("data-kind", ev.kind);
      var input = el("input");
      input.type = "radio";
      input.name = "event";
      input.value = ev.id;
      input.addEventListener("change", function () { if (input.checked) selectEvent(ev.id); });
      label.appendChild(input);
      label.appendChild(el("span", null, ev.label));
      els.events.appendChild(label);
    });
  }

  // 結果が画面外（スマホで下にある）ときだけ、結果の位置までスクロールする。フォーカスは動かさない
  function revealResult() {
    if (!state.relationId) return;
    var box = document.getElementById("result").getBoundingClientRect();
    if (box.top < window.innerHeight * 0.75) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("result").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  function init() {
    els.commonNote.textContent = T.COMMON_NOTE;
    buildEvents();
    fillSelect(els.relation, [{ id: "", label: "先に場面を選んでください" }], "");
    fillSelect(els.religion, T.listReligions(), state.religionId);
    els.relation.addEventListener("change", function () {
      state.relationId = els.relation.value || null;
      renderResult();
      renderAmount();
      revealResult();
    });
    els.religion.addEventListener("change", function () { state.religionId = els.religion.value; renderResult(); });
    els.amount.addEventListener("input", renderAmount);
    els.name.addEventListener("input", renderEnvelopeOnly);
    renderResult();
  }

  init();
})();
