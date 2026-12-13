import { confidenceLabel } from "../core/registry.js";
import { codeView } from "./code.js";
import { heatView, partsView, spanView } from "./figures.js";
import { flapText, resetFlap } from "./flap.js";
import { h, pad2 } from "./dom.js";
import { regexTester } from "./regex-tester.js";
import { copyText } from "./toast.js";

const TONE = { success: "ok", danger: "ng", neutral: "info" };

function copyButton(text, what) {
  const btn = h("button", { type: "button", class: "btn-text copy" }, "コピー");
  btn.addEventListener("click", async () => {
    await copyText(text, `${what}をコピーしました`);
    btn.textContent = "コピー済み";
    btn.dataset.done = "true";
    setTimeout(() => { btn.textContent = "コピー"; delete btn.dataset.done; }, 1400);
  });
  return btn;
}

function section(no, heading, body, copy) {
  return h("section", { class: "block" },
    h("header", { class: "block__head" },
      h("span", { class: "block__no", "aria-hidden": "true", text: pad2(no) }),
      h("h3", { class: "block__title", text: heading }),
      copy ? copyButton(copy, heading) : null),
    body);
}

function kvView(block) {
  return h("dl", { class: `kv${block.mono ? " is-mono" : ""}` },
    block.rows.map(([k, v]) => h("div", { class: "kv__row" }, h("dt", { text: k }), h("dd", {}, h("span", { text: v }),
      block.copy ? copyButton(v, k) : null))));
}

function tableView(block) {
  const monoCols = block.mono === true ? block.columns.map((_, i) => i) : Array.isArray(block.mono) ? block.mono : [];
  return h("div", { class: "table-wrap", tabindex: "0" }, h("table", { class: "table" },
    h("thead", {}, h("tr", {}, block.columns.map((c) => h("th", { scope: "col", text: c })))),
    h("tbody", {}, block.rows.map((r) => h("tr", {}, r.map((cell, i) => h("td", { class: monoCols.includes(i) ? "is-mono" : null, text: cell })))))));
}

function swatchView(block) {
  return h("div", { class: "swatch" },
    h("div", { class: "swatch__chip", style: `background:${block.hex}` }),
    h("div", { class: "swatch__samples" },
      h("p", { class: "swatch__on-light", style: `color:${block.hex}`, text: "本文の見本 Aa 0123" }),
      h("p", { class: "swatch__on-dark", style: `color:${block.hex}`, text: "本文の見本 Aa 0123" })));
}

function noteView(note) {
  return h("p", { class: `note note--${TONE[note.tone] ?? "info"}`, text: note.text });
}

/** 読み解きの結果を描く。onAction は「別の読み方で読み直す」ボタン用。 */
export function renderResult(root, { result, candidates, activeId, onPick, onAction }) {
  root.replaceChildren();
  const head = h("header", { class: "verdict" },
    h("p", { class: "eyebrow", text: "判別" }),
    h("div", { class: "window" }, h("h2", { class: "verdict__type" })),
    h("p", { class: "verdict__sub", text: result.subtitle }),
    result.status ? h("p", { class: `verdict__status is-${TONE[result.status.tone] ?? "info"}` }, h("span", { class: "dot", "aria-hidden": "true" }), result.status.text) : null);
  root.append(head);
  flapText(head.querySelector(".verdict__type"), result.title);

  if (candidates.length > 1) {
    root.append(h("nav", { class: "alts", "aria-label": "ほかの読み方" },
      h("span", { class: "alts__label", text: "読み方" }),
      h("div", { class: "alts__list", role: "tablist" }, candidates.map((c) => h("button", {
        type: "button", role: "tab", class: "alt", "aria-selected": String(c.analyzer.id === activeId),
        onclick: () => onPick(c.analyzer.id),
      }, h("span", { class: "alt__name", text: c.analyzer.label }),
        h("span", { class: "alt__meter", "aria-hidden": "true", style: `--s:${c.score}` }),
        h("span", { class: "alt__conf", text: confidenceLabel(c.score) }))))));
  }

  if (result.metrics?.length) {
    root.append(h("dl", { class: "metrics" }, result.metrics.map(([k, v]) => h("div", { class: "metric" }, h("dt", { text: k }), h("dd", { text: String(v) })))));
  }

  (result.notes ?? []).forEach((n) => root.append(noteView(n)));

  let no = 1;
  for (const b of result.blocks) {
    if (b.type === "note") { root.append(noteView(b)); continue; }
    if (b.type === "action") {
      root.append(h("p", { class: "action" }, h("button", { type: "button", class: "btn", onclick: () => onAction(b.input) }, b.label)));
      continue;
    }
    if (b.type === "swatch") { root.append(swatchView(b)); continue; }
    const body = b.type === "code" ? codeView(b.text, b)
      : b.type === "kv" ? kvView(b)
        : b.type === "table" ? tableView(b)
          : b.type === "regex" ? regexTester(b)
            : b.type === "parts" ? partsView(b)
              : b.type === "heat" ? heatView(b)
                : b.type === "span" ? spanView(b)
                  : null;
    if (body) root.append(section(no++, b.heading, body, b.type === "code" && b.copy ? b.text : null));
  }
}

/** 入力が空のときの「読めるもの」の索引。行を押すと見本が入る。 */
export function renderIndex(root, samples, onPick) {
  resetFlap();
  root.replaceChildren(
    h("header", { class: "verdict verdict--empty" },
      h("p", { class: "eyebrow", text: "まだ何も貼られていません" }),
      h("h2", { class: "verdict__lead" }, h("span", { text: "何の文字列か分からなくても、" }), h("span", { text: "そのまま貼ってください。" })),
      h("p", { class: "verdict__sub", text: "下の9種類から確からしい順に判別して、日本語で読み解きます。行を押すと見本が入ります。" })),
    h("ol", { class: "index" }, samples.map((s, i) => h("li", {},
      h("button", { type: "button", class: "index__row", onclick: () => onPick(s) },
        h("span", { class: "index__no", "aria-hidden": "true", text: pad2(i + 1) }),
        h("span", { class: "index__label", text: s.label }),
        h("span", { class: "index__example", text: s.example }),
        h("span", { class: "index__gives", text: s.gives }))))));
}
