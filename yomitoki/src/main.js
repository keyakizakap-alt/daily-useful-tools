import { analyzeWith, detectAll } from "./core/registry.js";
import { buildSamples } from "./core/samples.js";
import { renderIntakeStatus } from "./ui/intake.js";
import { renderIndex, renderResult } from "./ui/readout.js";
import { initClock } from "./ui/clock.js";
import { cyclePlaceholder } from "./ui/placeholder.js";
import { initTheme } from "./ui/theme.js";

const $ = (sel) => document.querySelector(sel);
const input = $("#input");
const readout = $("#readout");
const metricsEl = $("#input-metrics");
const hygieneEl = $("#hygiene");

let pinned = null; // 利用者が選んだ読み方。入力が変わったら外す
let timer;
let shownKey = ""; // 直前に表示した「読み方」。変わったときだけ立ち上がりの動きを付ける

function setInput(value) {
  input.value = value;
  pinned = null;
  run();
  input.focus();
}

function markFresh(key) {
  if (key === shownKey) delete readout.dataset.fresh;
  else readout.dataset.fresh = "true";
  shownKey = key;
}

function run() {
  const value = input.value;
  renderIntakeStatus({ metricsEl, hygieneEl, input: value, onReplace: setInput });
  const candidates = detectAll(value);
  if (!candidates.length) {
    markFresh("index");
    renderIndex(readout, buildSamples(), (s) => setInput(s.input));
    return;
  }
  const active = candidates.find((c) => c.analyzer.id === pinned) ?? candidates[0];
  const result = analyzeWith(active.analyzer, value, { now: new Date() });
  markFresh(`${active.analyzer.id}:${result.title}:${result.subtitle}`);
  renderResult(readout, {
    result,
    candidates,
    activeId: active.analyzer.id,
    onPick: (id) => { pinned = id; run(); },
    onAction: setInput,
  });
}

input.addEventListener("input", () => {
  pinned = null;
  clearTimeout(timer);
  timer = setTimeout(run, 120);
});

$("#clear").addEventListener("click", () => setInput(""));

$("#paste").addEventListener("click", async () => {
  try {
    setInput(await navigator.clipboard.readText());
  } catch {
    input.focus();
  }
});

// 「/」で入力欄へ（入力中は除く）
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? "")) {
    e.preventDefault();
    input.focus();
    input.select();
  }
});

initTheme($("#theme"));
initClock($("#clock"), setInput);
cyclePlaceholder(input, buildSamples().map((s) => s.input.length > 60 ? `${s.input.slice(0, 58)}…` : s.input));
run();
