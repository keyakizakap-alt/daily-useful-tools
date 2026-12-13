// 入力が空のあいだ、入力欄の見本を1文字ずつ打ち替える。動きを減らす設定では止める。

export function cyclePlaceholder(textarea, examples) {
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const base = textarea.getAttribute("placeholder");
  if (reduce || !examples.length) return;
  let k = 0;
  let i = 0;
  let timer;
  const tick = () => {
    if (textarea.value || document.activeElement === textarea) {
      textarea.setAttribute("placeholder", base);
      timer = setTimeout(tick, 600);
      return;
    }
    const ex = examples[k % examples.length];
    i++;
    textarea.setAttribute("placeholder", `${ex.slice(0, i)}▍`);
    if (i >= ex.length) {
      i = 0;
      k++;
      timer = setTimeout(tick, 1800);
    } else {
      timer = setTimeout(tick, 28);
    }
  };
  timer = setTimeout(tick, 900);
  return () => clearTimeout(timer);
}
