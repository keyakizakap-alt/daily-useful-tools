import { findMatches } from "../core/regex.js";
import { h } from "./dom.js";

/** 試し打ち欄。文字列を書き換えると一致がすぐ更新される。 */
export function regexTester({ pattern, flags, sample }) {
  const id = `rx-${Math.random().toString(36).slice(2, 8)}`;
  const area = h("textarea", { class: "field field--sample", id, rows: 4, spellcheck: "false" });
  area.value = sample;
  const preview = h("pre", { class: "code rx-preview is-wrap", "aria-label": "一致した箇所" });
  const summary = h("p", { class: "rx-summary" });
  const tableWrap = h("div", { class: "table-wrap" });

  const update = () => {
    const text = area.value;
    let matches;
    try {
      matches = findMatches(pattern, flags, text);
    } catch (e) {
      summary.textContent = e.message;
      return;
    }
    preview.replaceChildren();
    let last = 0;
    for (const m of matches) {
      preview.append(text.slice(last, m.index), h("mark", { text: m.value || "∅" }));
      last = m.index + m.value.length;
    }
    preview.append(text.slice(last));
    summary.textContent = matches.length ? `${matches.length}件一致${flags.includes("g") ? "" : "（g がないため、実際のコードでは最初の1件だけ）"}` : "一致なし";
    const groupNames = matches[0]?.named ? Object.keys(matches[0].named) : [];
    const cols = ["#", "位置", "一致", ...(matches[0]?.groups.map((_, i) => groupNames[i] ? `${i + 1}: ${groupNames[i]}` : `グループ${i + 1}`) ?? [])];
    tableWrap.replaceChildren(matches.length ? h("table", { class: "table is-mono" },
      h("thead", {}, h("tr", {}, cols.map((c) => h("th", { scope: "col", text: c })))),
      h("tbody", {}, matches.slice(0, 50).map((m, i) => h("tr", {},
        h("td", { text: String(i + 1) }), h("td", { text: String(m.index) }), h("td", { text: m.value }),
        m.groups.map((g) => h("td", { text: g ?? "—" })))))) : "");
  };
  area.addEventListener("input", update);
  update();
  return h("div", { class: "rx" },
    h("label", { class: "label", for: id, text: "試す文字列（自由に書き換えられます）" }),
    area, summary, preview, tableWrap);
}
