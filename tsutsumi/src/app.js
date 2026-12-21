// つつみかた — 画面の描画とイベント処理。判定は engine.js に任せる。
// DOM は createElement + textContent だけで組み立てる（innerHTML は使わない）。
import {
  AGE_BANDS,
  RELIGIONS,
  listScenes,
  getScene,
  listTargets,
  recommend,
  checkAmount,
  toDaiji,
  formatYen,
  formatRange,
  parseAmount,
  buildSummary,
} from "./engine.js";

const $ = (id) => document.getElementById(id);
const SVG_NS = "http://www.w3.org/2000/svg";

const state = { scene: null, relation: null, age: null, religion: "unknown" };
let current = null;

function el(tag, props = {}, text) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") node.className = v;
    else node.setAttribute(k, v);
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== undefined) node.textContent = text;
  return node;
}

// 選択肢は key（場面など）が変わったときだけ作り直す。それ以外は aria-pressed だけを更新し、
// 押したボタンのフォーカスを保つ。
function renderChoices(container, items, selectedId, onPick, key) {
  if (container.dataset.key === key) {
    for (const btn of container.children) btn.setAttribute("aria-pressed", String(btn.dataset.id === selectedId));
    return;
  }
  container.dataset.key = key;
  container.replaceChildren();
  for (const item of items) {
    const btn = el("button", { type: "button", class: "chip", "aria-pressed": String(item.id === selectedId), "data-id": item.id });
    btn.append(el("span", { class: "chip-label" }, item.label));
    if (item.hint) btn.append(el("span", { class: "chip-hint" }, item.hint));
    btn.addEventListener("click", () => onPick(item.id));
    container.append(btn);
  }
}

function renderScenes() {
  const box = $("scenes");
  renderChoices(box, listScenes(), state.scene, (id) => {
    if (id === state.scene) return;
    state.scene = id;
    state.relation = null;
    state.religion = "unknown";
    $("amount-input").value = ""; // 前の場面の金額を新しい場面で判定しない
    update({ focus: "step-target" });
  }, "scenes");
  for (const btn of box.children) btn.classList.add("scene");
}

function update({ focus } = {}) {
  renderScenes();
  const scene = getScene(state.scene);

  $("step-target").hidden = !scene;
  $("step-age").hidden = !scene || !!scene.kids;
  $("step-religion").hidden = !scene || !scene.religion;

  if (scene) {
    $("h-target-text").textContent = scene.kids ? "お子さんの年齢は" : "相手との関係は";
    $("religion-num").textContent = scene.kids ? "3" : "4";
    renderChoices($("targets"), listTargets(scene.id), state.relation, (id) => {
      state.relation = id;
      update({ focus: scene.kids || state.age ? null : "step-age" });
    }, scene.id);
    if (!scene.kids) {
      renderChoices($("ages"), AGE_BANDS, state.age, (id) => {
        state.age = id;
        update();
      }, "ages");
    }
    if (scene.religion) {
      renderChoices($("religions"), RELIGIONS, state.religion, (id) => {
        state.religion = id;
        update();
      }, "religions");
    }
  }

  const res = scene ? recommend(state) : { ok: false };
  const prevKey = current ? resultKey(current) : "";
  current = res.ok ? res : null;
  $("copy-status").textContent = "";
  if (current && resultKey(current) !== prevKey) {
    announce(`${current.sceneLabel}、${current.relationLabel}。金額の目安は${formatYen(current.amount.suggested)}です。結果は下に表示しています。`);
  }
  $("result").hidden = !current;
  $("step-check").hidden = !current;
  $("actions").hidden = !current;
  if (current) {
    renderResult(current);
    renderCheck();
  }

  if (focus) {
    const target = $(focus);
    if (target && !target.hidden) target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  }
}

function resultKey(r) {
  return [r.sceneId, r.relationLabel, r.religionLabel, r.amount.suggested].join("|");
}

// 読み上げは status 領域1か所だけで行う（結果カード全体を読み上げさせない）。
let announceTimer = 0;
function announce(text, delay = 0) {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    $("live").textContent = text;
  }, delay);
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function renderResult(r) {
  $("r-context").textContent = [r.sceneLabel, r.relationLabel, r.religionLabel].filter(Boolean).join(" ・ ");
  $("r-amount").textContent = formatYen(r.amount.suggested);
  $("r-range").textContent = r.amount.min === r.amount.max ? "多くの場合この金額" : `目安の幅 ${formatRange(r.amount)}`;

  const facts = $("r-facts");
  facts.replaceChildren();
  const rows = [
    ["袋", r.envelope.name],
    ...(r.envelope.knot === "—" ? [] : [["水引", `${r.envelope.mizuhiki}／${r.envelope.knot}／${r.envelope.count}`]]),
    ["表書き", r.inscription.join("　または　")],
    ["墨", r.ink],
    ["お札", r.bills],
  ];
  for (const [k, v] of rows) {
    const row = el("div", { class: "fact" });
    row.append(el("dt", {}, k), el("dd", {}, v));
    facts.append(row);
  }

  fillList($("r-naming"), r.naming);
  $("r-naming-wrap").hidden = r.naming.length === 0;
  fillList($("r-notes"), r.notes);
  drawEnvelope(r);
}

function fillList(ul, items) {
  ul.replaceChildren(...items.map((t) => el("li", {}, t)));
}

function drawEnvelope(r) {
  const root = $("r-envelope");
  const title = $("r-envelope-title");
  title.textContent = `袋のイメージ: ${r.envelope.name}、表書き「${r.inscription[0]}」`;
  root.replaceChildren(title);
  const isPochi = r.sceneId === "otoshidama";
  const [c1, c2] = r.envelope.colors;

  if (isPochi) {
    root.append(svg("rect", { x: 30, y: 40, width: 100, height: 160, rx: 8, class: "env-paper" }));
    root.append(svg("rect", { x: 30, y: 40, width: 100, height: 36, rx: 8, fill: c1 }));
    root.append(svg("circle", { cx: 80, cy: 58, r: 9, fill: c2 }));
  } else {
    root.append(svg("rect", { x: 24, y: 12, width: 112, height: 216, rx: 3, class: "env-paper" }));
    const bandY = 132;
    const strands = 5;
    for (let i = 0; i < strands; i++) {
      root.append(svg("rect", { x: 24, y: bandY + i * 3, width: 112, height: 3, fill: i % 2 === 0 ? c1 : c2, class: "env-strand" }));
    }
    const knotLoop = r.envelope.knot.startsWith("蝶");
    if (knotLoop) {
      root.append(svg("ellipse", { cx: 62, cy: bandY + 7, rx: 16, ry: 9, fill: "none", stroke: c1, "stroke-width": 3 }));
      root.append(svg("ellipse", { cx: 98, cy: bandY + 7, rx: 16, ry: 9, fill: "none", stroke: c1, "stroke-width": 3 }));
    } else {
      root.append(svg("circle", { cx: 80, cy: bandY + 7, r: 11, fill: "none", stroke: c1, "stroke-width": 3 }));
    }
    root.append(svg("line", { x1: 72, y1: bandY + 14, x2: 60, y2: bandY + 44, stroke: c1, "stroke-width": 3 }));
    root.append(svg("line", { x1: 88, y1: bandY + 14, x2: 100, y2: bandY + 44, stroke: c1, "stroke-width": 3 }));
    if (r.envelope.noshi) {
      root.append(svg("path", { d: "M116 20 l12 6 l-6 22 z", class: "env-noshi" }));
    }
  }
  const label = r.inscription[0];
  const startY = isPochi ? 98 : 30;
  const step = isPochi ? 18 : Math.min(22, 92 / Math.max(label.length, 1));
  [...label].forEach((ch, i) => {
    root.append(svg("text", { x: 80, y: startY + step * i + step * 0.8, "font-size": step * 0.9, class: "env-ink", "text-anchor": "middle" }, ch));
  });
}

function renderCheck() {
  const input = $("amount-input");
  const out = $("check-out");
  const naka = $("nakabukuro");
  out.replaceChildren();
  const raw = input.value;
  if (!current || raw.trim() === "") {
    naka.hidden = true;
    out.className = "check-out";
    return;
  }
  const res = checkAmount(current.sceneId, raw, current.amount);
  out.className = `check-out level-${res.level}`;
  const heading = {
    error: "入力を確認してください",
    warn: "気をつけたい点があります",
    info: "目安と違う点があります",
    ok: "避けたほうがよいとされる点は見つかりませんでした",
  }[res.level];
  out.append(el("p", { class: "check-head" }, heading));
  const ul = el("ul");
  for (const m of res.messages) ul.append(el("li", {}, m));
  out.append(ul);

  if (res.ok) {
    const n = parseAmount(raw);
    const daiji = toDaiji(n);
    $("naka-daiji").textContent = daiji;
    // writing-mode は縦書きの字形情報がないフォントで文字が重なるため、1文字ずつ縦に並べる
    $("naka-vertical").replaceChildren(...[...daiji].map((ch) => el("span", {}, ch)));
    $("naka-yoko").textContent = `金 ${n.toLocaleString("ja-JP")} 円`;
    naka.hidden = false;
  } else {
    naka.hidden = true;
  }
  return res;
}

async function copySummary() {
  const status = $("copy-status");
  const text = buildSummary(current, $("amount-input").value);
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = "コピーしました。メモやメッセージに貼り付けられます。";
  } catch {
    status.textContent = "コピーできませんでした。お使いのブラウザの設定を確認してください。";
  }
}

function reset() {
  state.scene = null;
  state.relation = null;
  state.age = null;
  state.religion = "unknown";
  $("amount-input").value = "";
  $("copy-status").textContent = "";
  update();
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  $("title").focus({ preventScroll: true });
  announce("最初からやり直します。場面を選んでください。");
}

function init() {
  $("amount-input").addEventListener("input", () => {
    $("copy-status").textContent = "";
    const res = renderCheck();
    // 1文字ごとではなく、入力が止まってから判定の見出しだけを読み上げる
    if (res) announce(`金額チェック: ${$("check-out").querySelector(".check-head").textContent}`, 800);
  });
  $("use-suggested").addEventListener("click", () => {
    if (!current) return;
    $("amount-input").value = String(current.amount.suggested);
    renderCheck();
  });
  $("copy").addEventListener("click", copySummary);
  $("reset").addEventListener("click", reset);
  update();
  setupApp();
}

// ---- スマホアプリ（PWA）としての動作 ----
// オフラインで開けるよう Service Worker を登録し、対応ブラウザではインストールのボタンを出す。
function setupApp() {
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
  if (standalone) $("install-box").hidden = true; // すでにアプリとして開いている

  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {
      /* 登録できなくても通常のWebページとして動く */
    });
  }

  let deferred = null;
  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault();
    deferred = ev;
    $("install").hidden = false;
  });
  $("install").addEventListener("click", async () => {
    if (!deferred) return;
    deferred.prompt();
    const choice = await deferred.userChoice.catch(() => null);
    deferred = null;
    $("install").hidden = true;
    $("h-install").focus(); // 消えたボタンにフォーカスを残さない
    if (choice?.outcome === "dismissed") announce("追加をやめました。あとからブラウザのメニューでも追加できます。");
  });
  window.addEventListener("appinstalled", () => {
    if ($("install-box").contains(document.activeElement)) $("title").focus();
    $("install-box").hidden = true;
    announce("ホーム画面に追加しました。");
  });
}

init();
