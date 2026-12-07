import { cleanText, scanHygiene, textMetrics } from "../core/hygiene.js";
import { h } from "./dom.js";
import { copyText } from "./toast.js";

const HYGIENE_LIMIT = 300_000;

/** 入力欄の下に、文字数と混入物を表示する。 */
export function renderIntakeStatus({ metricsEl, hygieneEl, input, onReplace }) {
  const m = textMetrics(input);
  metricsEl.textContent = input ? `${m.chars.toLocaleString()} 文字 ・ ${m.bytes.toLocaleString()} バイト ・ ${m.lines} 行` : "";
  hygieneEl.replaceChildren();
  if (!input) return;
  if (input.length > HYGIENE_LIMIT) {
    hygieneEl.append(h("p", { class: "hygiene__none", text: "入力が大きいため、混入物の検査を省きました。" }));
    return;
  }
  const { found } = scanHygiene(input);
  hygieneEl.append(h("h2", { class: "label", text: "混入物" }));
  if (!found.length) {
    hygieneEl.append(h("p", { class: "hygiene__none", text: "見えない文字・全角スペース・全角英数字・行末の空白はありません。" }));
    return;
  }
  hygieneEl.append(h("ul", { class: "hygiene__list" }, found.map((f) => h("li", { class: "hygiene__row" },
    h("span", { class: "hygiene__count", text: String(f.count) }),
    h("span", { class: "hygiene__label", text: f.label }),
    h("span", { class: "hygiene__lines", text: f.lines.length ? `${f.lines.join("・")}行目${f.count > f.lines.length ? "ほか" : ""}` : "" })))));
  const cleaned = cleanText(input);
  hygieneEl.append(h("div", { class: "hygiene__actions" },
    h("button", { type: "button", class: "btn", onclick: () => copyText(cleaned, "取り除いた文字列をコピーしました") }, "取り除いてコピー"),
    h("button", { type: "button", class: "btn-text", onclick: () => onReplace(cleaned) }, "入力を置き換える")));
}
