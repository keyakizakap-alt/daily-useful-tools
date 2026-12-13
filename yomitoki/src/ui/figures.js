// 読み解きを図で見せる部品: 分解図（parts）、週間グリッド（heat）、期間バー（span）。
import { formatJst, relative } from "../core/time.js";
import { h } from "./dom.js";

const DAYS = ["月", "火", "水", "木", "金", "土", "日"];

/** 文字列を区切って、各部分の下に名前を付けた図。触れた部分以外を薄くする。 */
export function partsView(block) {
  const root = h("div", { class: "parts" });
  const segs = block.parts.map((p, i) => {
    if (p.sep) return h("span", { class: "parts__sep", "aria-hidden": "true", text: p.text });
    const seg = h("span", { class: `parts__seg tone-${p.tone ?? "literal"}`, tabindex: "0", dataset: { i: String(i) } },
      h("span", { class: "parts__text", text: p.text }),
      h("span", { class: "parts__label", text: p.label }));
    const on = () => { root.dataset.focus = String(i); seg.dataset.on = "true"; };
    const off = () => { delete root.dataset.focus; delete seg.dataset.on; };
    seg.addEventListener("pointerenter", on);
    seg.addEventListener("pointerleave", off);
    seg.addEventListener("focus", on);
    seg.addEventListener("blur", off);
    return seg;
  });
  root.append(...segs);
  return root;
}

/** 曜日×時の実行回数。濃さは5段階。 */
export function heatView(block) {
  const max = Math.max(1, ...block.grid.flat());
  const level = (n) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
  const table = h("div", { class: "heat", role: "img", "aria-label": `これから7日間の実行回数。最多は1時間に${max}回` });
  table.append(h("span", { class: "heat__corner" }));
  for (let hr = 0; hr < 24; hr++) table.append(h("span", { class: "heat__hour", text: hr % 6 === 0 ? String(hr) : "" }));
  block.grid.forEach((row, d) => {
    table.append(h("span", { class: "heat__day", text: DAYS[d] }));
    row.forEach((n, hr) => table.append(h("span", {
      class: "heat__cell", dataset: { level: String(level(n)) }, title: `${DAYS[d]}曜 ${hr}時台: ${n}回`,
      style: `--d:${(d * 24 + hr) * 4}ms`,
    })));
  });
  return h("div", { class: "heat-wrap" }, table,
    h("p", { class: "heat__legend" }, h("span", { text: "少" }), [1, 2, 3, 4].map((l) => h("span", { class: "heat__cell", dataset: { level: String(l) } })), h("span", { text: `多（最多 ${max}回/時）` })));
}

/** 開始から終了までのバーと、いまの位置。 */
export function spanView(block) {
  const total = block.end - block.start;
  const ratio = Math.max(0, Math.min(1, (block.now - block.start) / total));
  const expired = block.now > block.end;
  const notYet = block.now < block.start;
  return h("div", { class: `span${expired ? " is-expired" : ""}`, style: `--r:${ratio}` },
    h("div", { class: "span__track" },
      h("div", { class: "span__fill" }),
      h("div", { class: "span__now" }, h("span", { text: expired ? "いま（期限後）" : notYet ? "いま（開始前）" : `いま ${Math.round(ratio * 100)}%` }))),
    h("div", { class: "span__ends" },
      h("span", {}, h("b", { text: block.startLabel }), formatJst(new Date(block.start))),
      h("span", {}, h("b", { text: block.endLabel }), `${formatJst(new Date(block.end))}（${relative(new Date(block.end), new Date(block.now))}）`)));
}
