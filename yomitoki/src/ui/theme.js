// 表示の明暗。保存するのはこの設定だけ（入力は保存しない）。

const KEY = "yomitoki.theme";
const ORDER = ["auto", "light", "dark"];
const LABEL = { auto: "自動", light: "明", dark: "暗" };

export function initTheme(button) {
  let mode = "auto";
  try { mode = localStorage.getItem(KEY) || "auto"; } catch { /* 保存できない環境では自動のまま */ }
  const apply = () => {
    if (mode === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", mode);
    button.querySelector("[data-theme-label]").textContent = LABEL[mode];
    button.setAttribute("aria-label", `表示の明暗: ${LABEL[mode]}（押すと切り替え）`);
  };
  button.addEventListener("click", () => {
    mode = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
    try { localStorage.setItem(KEY, mode); } catch { /* 無視 */ }
    apply();
  });
  apply();
}
