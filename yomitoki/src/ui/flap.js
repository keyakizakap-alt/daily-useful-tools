// 表示窓の文字送り。判別した型が変わったときだけ、文字が順に止まって確定する。

const GLYPHS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789#/%";
let last = "";

export function flapText(el, text) {
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (text === last || reduce) {
    el.textContent = text;
    last = text;
    return;
  }
  last = text;
  const chars = [...text];
  const start = performance.now();
  const step = 34;
  el.setAttribute("aria-label", text);
  const tick = (t) => {
    const elapsed = t - start;
    let done = true;
    const out = chars.map((c, i) => {
      if (elapsed > 140 + i * step * 2) return c;
      done = false;
      if (/\s/.test(c)) return c;
      return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    });
    el.textContent = out.join("");
    if (!done && el.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** 空の画面に戻ったら、次の判別で必ず文字送りする。 */
export function resetFlap() {
  last = "";
}
