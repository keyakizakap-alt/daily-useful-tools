"use strict";
const groups = ["プロジェクトの基礎", "予測型アプローチ", "アジャイル", "ビジネス分析"];
const terms = curriculum.flatMap((rows, g) =>
  rows.map(([jp, en, def, question, hint]) => ({ id: g + "/" + en, g, jp, en, def, question, hint })),
);
const byId = new Map(terms.map((t) => [t.id, t]));
const root = document.querySelector("#app");
const key = "capm-kouro:v1";
const fresh = () => ({ days: 7, record: {}, session: null });
let state = fresh(),
  filter = "",
  query = "";
const notice = (msg) => (document.querySelector("#notice").textContent = msg);
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved) {
    if ([3, 7, 14].includes(saved.days)) state.days = saved.days;
    for (const [id, r] of Object.entries(saved.record || {}))
      if (byId.has(id) && typeof r?.pass === "boolean" && typeof r.first === "string") state.record[id] = r;
    const s = saved.session;
    if (
      s &&
      Array.isArray(s.rounds) &&
      s.rounds.length &&
      s.rounds.every(
        (r) =>
          byId.has(r.id) &&
          Array.isArray(r.options) &&
          r.options.includes(r.id) &&
          r.options.every((id) => byId.has(id)) &&
          (r.pick === null || r.options.includes(r.pick)),
      ) &&
      Number.isInteger(s.i) &&
      s.i >= 0 &&
      s.i <= s.rounds.length
    )
      state.session = s;
  }
} catch {
  notice("以前の記録を読み込めませんでした。この画面から学習を始められます。");
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    notice("このブラウザでは記録を保存できません。この画面では学習を続けられます。");
  }
}
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const btn = (label, action, cls = "") =>
  '<button class="' + cls + '" data-action="' + action + '">' + label + "</button>";
function mix(items) {
  let a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function today() {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");
}
const weak = () => terms.filter((t) => state.record[t.id]?.pass === false);
function progress(n, total) {
  return '<div class="meter" aria-hidden="true"><i style="width:' + (100 * n) / total + '%"></i></div>';
}
const mapArt =
  '<svg class="route" viewBox="0 0 380 168" aria-hidden="true"><g fill="none" stroke="#54766d" stroke-width="1"><path d="M-15 39Q18 -8 70 4T153 0M-14 48Q18 1 69 13T153 8M-14 57Q18 10 68 22T153 16M220 172Q201 131 254 108T311 67Q325 36 393 40M228 174Q210 136 258 116T319 72Q336 47 393 48M237 178Q218 142 262 124T326 78Q344 56 392 57M246 180Q228 146 266 132T334 84Q351 65 391 66"/></g><path d="M30 117C78 117 49 55 113 61S173 138 216 90S251 17 343 27" fill="none" stroke="#dafa85" stroke-width="2.6" stroke-dasharray="5 4"/><g fill="#dafa85" stroke="#193e41" stroke-width="3"><circle cx="30" cy="117" r="7"/><circle cx="113" cy="61" r="7"/><circle cx="216" cy="90" r="7"/><circle cx="343" cy="27" r="7"/></g><g fill="#fff" font-size="13" font-family="sans-serif"><text x="14" y="144">基礎</text><text x="95" y="46">予測型</text><text x="192" y="119">アジャイル</text><text x="281" y="14">ビジネス分析</text></g></svg>';
function home() {
  const records = Object.values(state.record),
    seen = records.length,
    now = records.filter((r) => r.first === today()).length;
  const goal = Math.ceil(terms.length / state.days),
    active = state.session && state.session.i < state.session.rounds.length;
  root.innerHTML =
    '<section class="hero"><div><small>CAPM® 短期集中コース</small><h1>用語をめぐるケース演習</h1><p>4領域・' +
    terms.length +
    '語。仕事の場面を読んで、当てはまる用語を選びます。</p><div class="actions">' +
    btn(active ? "中断した演習を再開" : "まずは5問解く", active ? "resume" : "start", "primary") +
    "</div></div>" +
    mapArt +
    '</section><div class="columns"><section class="block"><div class="top"><h2>領域から学ぶ</h2>' +
    btn("用語帳を開く", "dict", "link") +
    "</div>" +
    groups
      .map((n, i) => {
        const list = terms.filter((t) => t.g === i);
        return (
          '<button class="domain" data-action="domain-' +
          i +
          '"><span class="num">' +
          (i + 1) +
          "</span><b>" +
          n +
          "</b><small>" +
          list.filter((t) => state.record[t.id]).length +
          " / " +
          list.length +
          "語</small></button>"
        );
      })
      .join("") +
    '</section><section class="block"><div class="top"><h2>一巡するまでの目標</h2><div class="seg">' +
    [3, 7, 14]
      .map(
        (d) =>
          '<button aria-pressed="' +
          (state.days === d) +
          '" class="' +
          (state.days === d ? "on" : "") +
          '" data-action="days-' +
          d +
          '">' +
          d +
          "日</button>",
      )
      .join("") +
    '</div></div><p class="stats">' +
    now +
    " <small>/ " +
    goal +
    " 語</small></p><p>今日初めて解いた用語</p>" +
    progress(Math.min(now, goal), goal) +
    '<p class="meta">全体で ' +
    seen +
    " / " +
    terms.length +
    ' 語に挑戦済み</p><div class="minor">' +
    btn("苦手を復習（" + weak().length + "語）", "review") +
    "</div></section></div>";
}
function makeRounds(list) {
  return list.map((t) => {
    const labels = new Set([t.jp]);
    const choices = mix(terms.filter((x) => x.g === t.g))
      .filter((x) => {
        if (labels.has(x.jp)) return false;
        labels.add(x.jp);
        return true;
      })
      .slice(0, 3);
    return { id: t.id, options: mix([t.id, ...choices.map((x) => x.id)]), pick: null };
  });
}
function start(mode) {
  let pool =
    mode === "review" ? weak() : terms.filter((t) => !mode.startsWith("domain-") || t.g === Number(mode.slice(7)));
  if (!pool.length) {
    go("review");
    return;
  }
  if (
    state.session &&
    state.session.i < state.session.rounds.length &&
    !confirm("進行中のセットを終了して、新しい演習を始めますか？ 回答済みの記録は残ります。")
  )
    return;
  const shuffled = mix(pool);
  const rank = (t) => (!state.record[t.id] ? 0 : state.record[t.id].pass ? 2 : 1);
  shuffled.sort((a, b) => rank(a) - rank(b));
  state.session = { rounds: makeRounds(shuffled.slice(0, 5)), i: 0, mode };
  save();
  go("quiz");
}
function quiz() {
  const s = state.session;
  if (!s) {
    home();
    return;
  }
  if (s.i === s.rounds.length) {
    result();
    return;
  }
  const r = s.rounds[s.i],
    t = byId.get(r.id),
    answered = r.pick !== null;
  root.innerHTML =
    '<section class="quiz"><div class="toolbar">' +
    btn("ホームに戻る", "home", "link") +
    '</div><div class="row"><b>' +
    groups[t.g] +
    "</b><span>第 " +
    (s.i + 1) +
    " 問 / " +
    s.rounds.length +
    " 問</span></div>" +
    progress(s.i + (answered ? 1 : 0), s.rounds.length) +
    '<section class="panel"><small>ケースを読んで用語を選択</small><h1 class="question">' +
    esc(t.question) +
    '</h1><div class="choices">' +
    r.options
      .map(
        (id, i) =>
          '<button class="choice ' +
          (answered ? (id === t.id ? "correct" : id === r.pick ? "wrong" : "") : "") +
          '" ' +
          (answered ? "disabled" : "") +
          ' data-action="pick-' +
          i +
          '"><span>' +
          String.fromCharCode(65 + i) +
          "</span>" +
          esc(byId.get(id).jp) +
          "</button>",
      )
      .join("") +
    "</div>" +
    (answered
      ? '<div class="feedback" role="status"><b>' +
        (r.pick === t.id ? "正解！" : "正解は「" + esc(t.jp) + "」") +
        "</b><p>" +
        esc(t.jp) +
        " <small>" +
        esc(t.en) +
        "</small></p><p>" +
        esc(t.def) +
        "</p><p><strong>見分け方</strong>　" +
        esc(t.hint) +
        '</p></div><div class="actions">' +
        btn(s.i + 1 === s.rounds.length ? "結果を見る" : "次のケースへ", "next", "primary") +
        "</div>"
      : "") +
    "</section></section>";
}
function result() {
  const s = state.session,
    n = s.rounds.filter((r) => r.pick === r.id).length;
  root.innerHTML =
    '<section class="quiz"><small>セット完了</small><h1 class="title">' +
    (n === s.rounds.length ? "全問正解！" : "おつかれさまでした。") +
    '</h1><p class="result">' +
    n +
    " <small>/ " +
    s.rounds.length +
    '問正解</small></p><h2>今回出会った用語</h2><ul class="reviewlist">' +
    s.rounds
      .map(
        (r) => "<li>" + esc(byId.get(r.id).jp) + "　<small>" + (r.pick === r.id ? "正解" : "要復習") + "</small></li>",
      )
      .join("") +
    '</ul><div class="actions">' +
    btn("次のセットへ", s.mode === "review" ? (weak().length ? "retry" : "start") : s.mode, "primary") +
    btn("ホームに戻る", "home") +
    "</div></section>";
}
function dictionary(review = false) {
  const pool = review ? weak() : terms;
  root.innerHTML =
    '<div class="toolbar">' +
    btn("ホームに戻る", "home", "link") +
    '</div><h1 class="title">' +
    (review ? "苦手の復習" : "用語帳") +
    "</h1>" +
    (review
      ? '<p class="detail">直近の回答で間違えた用語を集めています。</p><div class="actions">' +
        (pool.length ? btn("苦手を解き直す", "retry", "primary") : "まだ復習対象の用語はありません。") +
        "</div>"
      : '<div class="filters"><label>用語を検索<input type="search" id="query" placeholder="日本語・英語・略語" value="' +
        esc(query) +
        '"></label><label>領域<select id="filter"><option value="">すべての領域</option>' +
        groups
          .map(
            (n, i) => '<option value="' + i + '" ' + (filter === String(i) ? "selected" : "") + ">" + n + "</option>",
          )
          .join("") +
        "</select></label></div>") +
    '<div id="entries"></div>';
  entries(review);
}
function entries(review) {
  const norm = (s) => s.normalize("NFKC").toLowerCase();
  const list = review
    ? weak()
    : terms.filter(
        (t) =>
          (filter === "" || t.g === Number(filter)) &&
          norm(t.jp + " " + t.en + " " + t.def).includes(norm(query.trim())),
      );
  document.querySelector("#entries").innerHTML =
    '<p class="meta">' +
    list.length +
    "語</p>" +
    list
      .map(
        (t) =>
          '<details class="entry"><summary>' +
          esc(t.jp) +
          "<small>" +
          esc(t.en) +
          " · " +
          groups[t.g] +
          "</small></summary><p>" +
          esc(t.def) +
          '</p><p class="tip"><b>見分け方</b>　' +
          esc(t.hint) +
          "</p></details>",
      )
      .join("") +
    (!list.length && !review ? "<p>一致する用語がありません。</p>" + btn("検索条件をクリア", "clear") : "");
}
function render() {
  let page = location.hash.slice(1);
  if (page === "quiz") quiz();
  else if (page === "dict" || page === "review") dictionary(page === "review");
  else home();
}
function go(page) {
  if (location.hash === "#" + page) render();
  else location.hash = page;
  window.scrollTo(0, 0);
}
root.addEventListener("input", (e) => {
  if (e.target.id === "query") {
    query = e.target.value;
    entries(false);
  }
});
root.addEventListener("change", (e) => {
  if (e.target.id === "filter") {
    filter = e.target.value;
    entries(false);
  }
});
root.addEventListener("click", (e) => {
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const a = b.dataset.action;
  if (a.startsWith("days-")) {
    state.days = Number(a.slice(5));
    save();
    home();
  } else if (a === "resume") go("quiz");
  else if (a === "start" || a.startsWith("domain-") || a === "retry") start(a === "retry" ? "review" : a);
  else if (a.startsWith("pick-")) {
    const s = state.session,
      r = s.rounds[s.i];
    if (r.pick !== null) return;
    r.pick = r.options[Number(a.slice(5))];
    state.record[r.id] = { pass: r.id === r.pick, first: state.record[r.id]?.first || today() };
    save();
    quiz();
    root.querySelector('[data-action="next"]').focus({ preventScroll: true });
    root.querySelector(".feedback").scrollIntoView({ block: "nearest" });
  } else if (a === "next") {
    state.session.i++;
    save();
    quiz();
    window.scrollTo(0, 0);
  } else if (a === "clear") {
    filter = "";
    query = "";
    dictionary();
  } else go(a);
});
window.addEventListener("hashchange", render);
render();
