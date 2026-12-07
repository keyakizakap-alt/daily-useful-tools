import { h } from "./dom.js";

let region;
let timer;

/** 画面下に短い知らせを出す。読み上げにも伝える。 */
export function toast(message) {
  if (!region) {
    region = h("div", { class: "toast", role: "status", "aria-live": "polite" });
    document.body.append(region);
  }
  region.textContent = message;
  region.dataset.show = "true";
  clearTimeout(timer);
  timer = setTimeout(() => { region.dataset.show = "false"; }, 2200);
}

export async function copyText(text, label = "コピーしました") {
  try {
    await navigator.clipboard.writeText(text);
    toast(label);
  } catch {
    toast("コピーできませんでした。範囲を選んで手動でコピーしてください");
  }
}
