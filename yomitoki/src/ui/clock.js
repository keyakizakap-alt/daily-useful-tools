// 上の帯の時計。日本時間と UNIX 秒を1秒ごとに更新し、押すといまの UNIX 秒を入力に入れる。
import { pad2 } from "./dom.js";

export function initClock(button, onPick) {
  const timeEl = button.querySelector("[data-clock-time]");
  const epochEl = button.querySelector("[data-clock-epoch]");
  const render = () => {
    const now = new Date();
    const jst = new Date(now.getTime() + 9 * 3600000);
    timeEl.textContent = `${pad2(jst.getUTCHours())}:${pad2(jst.getUTCMinutes())}:${pad2(jst.getUTCSeconds())}`;
    epochEl.textContent = String(Math.floor(now.getTime() / 1000));
  };
  render();
  setInterval(render, 1000);
  button.addEventListener("click", () => onPick(String(Math.floor(Date.now() / 1000))));
}
