import { jsonTokens } from "../core/json-tokens.js";
import { h } from "./dom.js";

const MAX_HIGHLIGHT = 200_000;

/** コード表示。JSON は色分けする（大きすぎるときは色分けを省く）。 */
export function codeView(text, { lang, wrap } = {}) {
  const code = h("code");
  if (lang === "json" && text.length <= MAX_HIGHLIGHT) {
    const frag = document.createDocumentFragment();
    for (const tok of jsonTokens(text)) {
      if (tok.t === "space" || tok.t === "other") frag.append(tok.v);
      else frag.append(h("span", { class: `tk-${tok.t}`, text: tok.v }));
    }
    code.append(frag);
  } else {
    code.textContent = text;
  }
  return h("pre", { class: `code${wrap ? " is-wrap" : ""}`, tabindex: "0" }, code);
}
