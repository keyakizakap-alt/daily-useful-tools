"use strict";
const $ = (id) => document.getElementById(id),
  urls = [
    "https://openai.com/index/introducing-gpt-6-2-astra-sol/",
    "https://openai.com/index/introducing-gpt-6-3-astra/",
    "https://www.anthropic.com/claude-opus-5-5",
    "https://www.anthropic.com/claude-sonnet-5-5",
    "https://developers.google.com/machine-learning/crash-course/llm/transformers",
  ].concat([
    "https://courses.cs.umbc.edu/undergraduate/CMSC471/papers/weizenbaum.eliza.1966.pdf",
    "https://developers.google.com/machine-learning/crash-course/neural-networks/backpropagation",
    "https://arxiv.org/abs/1706.03762",
  ]);
const data = [
  [
    "OpenAI",
    "GPT-6.2 Sol",
    "要点を整理して進める",
    "文章作成から複数の手順を伴う作業まで、幅広い日常業務を効率よくこなす汎用モデル。",
  ],
  [
    "OpenAI",
    "GPT-6.3 Astra",
    "仮説を試し、結果を検証する",
    "難しい推論や開発に向くモデル。CodexやResponses APIの持続モードでは、長時間の試行錯誤も可能です。",
  ],
  [
    "Anthropic",
    "Claude Opus 5.5",
    "条件を見比べて判断する",
    "複雑な設計や慎重な判断を要する仕事が得意。重要な情報を先に伝える傾向も報告されています。",
  ],
  [
    "Anthropic",
    "Claude Sonnet 5.5",
    "決まった要件を形にする",
    "範囲の明確なバグ修正や、文書・スライドの仕上げが得意。Opus 5.5より速く、低コストな選択肢です。",
  ],
];
const tasks = [
  [
    "スマホで予約ボタンがときどき反応しません。どう直しますか？",
    "まず端末と発生手順を確認します。タップが届いているか、予約の通信が始まるかの順で切り分けます。",
    "スクロール直後と通常時でタップ先を記録します。重なった要素が原因なら、一時的に外して再現率が変わるか試します。",
    "最初に二重予約を防ぎます。処理済みで表示だけ遅い場合もあるので、予約履歴を照合してから再送の可否を決めます。",
    "透明な装飾がタップを遮っている場合は、その要素に pointer-events: none を指定します。修正後は実機で1回のタップで予約が1件入るか確認します。",
  ],
  [
    "福岡空港を17時に出発。最終日は太宰府と天神のどちらがいい？",
    "短時間で食事と買い物を楽しむなら天神です。午前に散策、昼食後に荷物を受け取って空港へ向かいましょう。",
    "まず搭乗手続きの締切から逆算します。両ルートの時刻表を確認し、乗り継ぎが1本遅れても間に合うか比べます。",
    "乗り遅れのリスクを抑えるなら天神を勧めます。参拝が旅の主目的で、朝早く出られる場合は太宰府を優先します。",
    "天神案でしおりを作ります。午前は買い物、昼は駅近くで食事。空港へ出る時刻は国内線か国際線かを確認して入れます。",
  ],
  [
    "島の空き家を活用する事業を、コンテストでどう伝える？",
    "「空き家を、島で働ける宿に」。持ち主の悩み、滞在者の使い方、収益の流れを順に紹介しましょう。",
    "空き家の維持費を宿泊収入で賄えるかを検証します。閑散期の稼働率と改修費を変えて、成立条件を図にします。",
    "地域に残る利益を主題にします。宿泊収入と住民の管理負担を並べ、誰が運営を担えるかまで示すと説得力が出ます。",
    "冒頭の1枚には空き家の写真と「空き家に、働く旅人を。」の一行を。次の1枚で所有者・運営者・宿泊者の関係を図解します。",
  ],
];
const link = (i, t) => '<a target="_blank" rel="noopener noreferrer" href="' + urls[i] + '">' + t + " ↗</a>";
$("links").innerHTML = [
  ...data.map((x) => x[1]),
  "Google｜大規模言語モデル",
  "ELIZA 原論文（1966）",
  "Google｜誤差逆伝播",
  "Transformer 原論文（2017）",
]
  .map((v, i) => link(i, v))
  .join("");
function route(i) {
  let words = [
    [
      ["状況を聞く", "原因を整理", "対策を提示"],
      ["再現する", "仮説を試す", "再検証"],
      ["重複の危険", "履歴の照合", "再送判断"],
      ["対象を特定", "修正する", "実機確認"],
    ],
    [
      ["要望を整理", "行程にする", "提案する"],
      ["時刻を確認", "遅延を想定", "再計算"],
      ["余裕を優先", "目的を優先", "行先決定"],
      ["予定を区切る", "時刻を記入", "しおり"],
    ],
    [
      ["課題を整理", "価値を抽出", "一言にする"],
      ["費用を仮定", "条件を変える", "再試算"],
      ["地域の利益", "運営の負担", "事業判断"],
      ["写真を選ぶ", "見出し作成", "図解する"],
    ],
  ][$("topic").selectedIndex][i];
  let p = (x, y, t) => rect(x - 49, y - 17, 98, 34, "#33342b", 6) + txt(x, y + 5, t, 14, "white");
  let r =
    i === 2
      ? wire("M56 36V65H124V98M192 36V65H124", mint) +
        p(56, 24, words[0]) +
        p(192, 24, words[1]) +
        p(124, 104, words[2])
      : wire("M58 28H188V100H130") + p(56, 28, words[0]) + p(190, 28, words[1]) + p(126, 100, words[2]);
  if (i === 1) r += wire("M77 100H56V45", mint, 2) + line("M51 55L56 46L61 55", mint, 2);
  r +=
    i === 2 ? line("M118 75L124 84L130 75", mint, 2) : line("M128 23L137 28L128 33 M184 94L176 100L184 106", amber, 2);
  return (
    '<svg viewBox="0 0 248 130" role="img" aria-label="進め方の例 ' +
    words.join(i === 2 ? "、" : "から") +
    '">' +
    r +
    "</svg>"
  );
}
function compare() {
  let t = tasks[$("topic").selectedIndex];
  $("question").textContent = t[0];
  $("cards").innerHTML = data
    .map(([a, b, c, d], i) => {
      return (
        '<article class="model"><small>' +
        a +
        "</small><h3>" +
        b +
        "</h3>" +
        route(i) +
        "<strong>" +
        c +
        "</strong><p>" +
        d +
        '</p><div class="sample"><b>回答の作例</b><div>' +
        t[i + 1] +
        "</div></div>" +
        link(i, "公式発表") +
        "</article>"
      );
    })
    .join("");
  animate("cards");
}
function animate(id) {
  if (!paused)
    $(id).animate(
      [
        { opacity: 0.45, transform: "translateY(5px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 230 },
    );
}
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let mode = 2,
  food = false;
const buttons = [...$("tabs").children];
function show() {
  buttons.forEach((b, i) => b.setAttribute("aria-pressed", mode === i));
  $("next").textContent = mode === 3 ? "最初に戻る ↺" : "次の方式 →";
  let noun = food ? "ごはん" : "川",
    verb = food ? "食べる" : "渡る",
    ans = food ? "箸" : "橋",
    other = food ? "橋" : "箸";
  $("phrase").textContent = "「" + noun + "を" + verb + "ときに使う、はし」";
  let g = "",
    a = "#efb458";
  function path(d, w = 2, active = true) {
    g += '<path d="' + d + '" stroke="' + (active ? a : "#5b5b50") + '" stroke-width="' + w + '" fill="none"/>';
    if (active) g += '<path d="' + d + '" stroke="white" stroke-width="1.7" class="trace" fill="none"/>';
  }
  function box(x, y, s, w = 84, on = false) {
    g +=
      '<rect x="' +
      (x - w / 2) +
      '" y="' +
      (y - 20) +
      '" width="' +
      w +
      '" height="40" rx="8" stroke="' +
      (on ? a : "#6a6a5d") +
      '" fill="' +
      (on ? a : "#262720") +
      '"/><text x="' +
      x +
      '" y="' +
      (y + 5) +
      '" fill="' +
      (on ? "#17180f" : "white") +
      '">' +
      s +
      "</text>";
  }
  if (mode === 0) {
    path("M60 90H372");
    box(58, 90, noun);
    box(212, 90, "「" + noun + "」を検出", 146);
    box(370, 90, ans, 74, true);
  }
  if (mode === 1) {
    for (let j = 0; j < 4; j++) {
      let y = 26 + j * 42;
      for (let k = 0; k < 2; k++) {
        let z = 48 + k * 84;
        path("M92 " + z + "L210 " + y, 1, j % 2 === k);
        path("M210 " + y + "L335 " + z, k === 0 ? 2 : 1, k === 0);
      }
      g += '<circle cx="210" cy="' + y + '" r="9" fill="#efb458"/>';
    }
    box(54, 48, noun);
    box(54, 132, verb);
    box(370, 48, ans, 72, true);
    box(370, 132, other, 72);
  }
  if (mode === 2) {
    [46, 146, 254].forEach((x, i) =>
      path(
        "M" + x + " 124 Q" + (x + 370) / 2 + " " + [-68, 2, 54][i] + " 370 124",
        (food ? [3, 5, 1] : [5, 3, 1])[i],
        i < 2,
      ),
    );
    box(46, 130, noun);
    box(146, 130, verb);
    box(254, 130, "使う");
    box(370, 130, "はし", 78, true);
  }
  if (mode === 3) {
    path("M90 90H330");
    box(52, 90, "文脈");
    box(195, 90, "次の候補", 110);
    box(332, 90, ans, 52, true);
    g += '<g class="token">';
    box(392, 90, "です", 48);
    g += "</g>";
  }
  let [title, body, read, exp] = [
    [
      "ルール型｜人が条件を書く",
      "1966年の対話プログラムELIZAは、キーワードと文のパターンを使って応答を組み立てました。ここでは簡単な判定ルールに置き換えます。",
      "条件が一致したら「" + ans + "」",
      "「川」なら橋、「ごはん」なら箸。用意した規則にない「お弁当」では、この例のプログラムは判定できません。",
    ],
    [
      "ニューラルネットワーク｜例から学ぶ",
      "ここでは単純な分類器を使います。学習時に予測と正解のずれを測り、ずれが小さくなるように接続の強さ（重み）を調整します。",
      "入力から層を通って「" + ans + "」へ",
      "左の語を数値に変え、中央の層で特徴を組み合わせます。右で橋と箸を採点し、高い方を選びます。この例では語順を入力していません。",
    ],
    [
      "Transformer｜語と語を結びつける",
      "自己注意（Self-Attention）は、ある語とほかの語の関連度を計算し、重みづけして情報を集める仕組みです。位置の情報も使い、層を重ねて文脈を反映します。",
      "「" + noun + "」「" + verb + "」が手がかり",
      "右端の「はし」に情報が集まる様子です。太い線ほど強い関連を表します。この文なら「" +
        ans +
        "」が自然です。実際には複数の注意機構が並行して働きます。",
    ],
    [
      "生成AI｜続きを一つずつ選ぶ",
      "代表的な文章生成モデルは、Transformerで文脈を処理し、次に続くトークン（文字や単語の断片）の確率を計算します。",
      "「" + ans + "」から「" + ans + "です」へ",
      "選んだトークンを文末に加え、更新した文脈からまた次を予測します。自然な続きでも、事実として正しいとは限りません。",
    ],
  ][mode];
  $("scene").innerHTML =
    '<svg class="viz" viewBox="0 0 424 180" text-anchor="middle" font-size="16" role="img" aria-label="' +
    read +
    '">' +
    g +
    '</svg><div class="split"><div><strong>' +
    title +
    "</strong><p>" +
    body +
    "</p></div><div><strong>" +
    read +
    "</strong><p>" +
    exp +
    "</p></div></div>";
  animate("scene");
}
buttons.forEach(
  (b, i) =>
    (b.onclick = () => {
      mode = i;
      show();
    }),
);
$("swap").onclick = () => {
  food = !food;
  show();
};
$("next").onclick = () => {
  mode = (mode + 1) % 4;
  show();
};
show();
for (let i = 0; i < 7; i++)
  $("logo").innerHTML +=
    '<ellipse cx="20" cy="20" rx="18" ry="6" transform="rotate(' +
    i * 25.71 +
    ' 20 20)" stroke="#efb458" stroke-width="1.4" fill="none"/>';
const amber = "#efb458",
  mint = "#93cfc2",
  gray = "#77766c";
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const line = (d, col = gray, w = 1, cls = "") =>
  '<path class="' + cls + '" d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '"/>';
const circle = (x, y, r = 4, c = amber) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
const txt = (x, y, s, size = 16, c = "white", align = "middle", cls = "") =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-size="' +
  size +
  '" class="' +
  cls +
  '" fill="' +
  c +
  '" text-anchor="' +
  align +
  '">' +
  s +
  "</text>";
const rect = (x, y, w, h, c, r = 5, o = 1) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" rx="' +
  r +
  '" fill="' +
  c +
  '" opacity="' +
  o +
  '"/>';
const wire = (d, c = amber, w = 1) => line(d, c, w) + line(d, "white", 2, "signal");
function tower() {
  let g = "";
  const layers = ["トークン", "埋め込み", "自己注意", "特徴変換", "次の候補"];
  for (let k = 4; k >= 0; k--) {
    let y = 71 + k * 98;
    g += '<g transform="translate(240 ' + y + ')">';
    if (k < 4)
      g += seq(11, (i) => {
        let x = (i - 5) * 29,
          t = 23 - Math.abs(i - 5) * 4;
        return (
          line("M" + x + " " + t + "v98", "#77766c", 0.8) +
          line("M" + x + " " + t + "v98", i % 3 ? amber : mint, 2, "signal")
        );
      });
    g +=
      '<path d="M-198 0L-26 -58 198 0 26 58Z" fill="#23251f" stroke="#a9925f"/><path d="M-198 0v7L26 65 198 7V0L26 58Z" fill="#3a3527" stroke="#a9925f"/>';
    g += '<g class="lit" style="animation-delay:-' + (6 - k) + 's" transform="matrix(1 .259 -.9 .304 -12 -47)">';
    if (k === 0)
      g += seq(
        4,
        (i) =>
          rect(7 + i * 50, 43, 45, 80, "#f3d9a6", 6) +
          txt(29 + i * 50, 95, ["川", "を", "渡る", "はし"][i], 19, "#17180f"),
      );
    if (k === 1)
      g += seq(12, (i) =>
        seq(9, (j) =>
          rect(
            6 + i * 17,
            10 + j * 17,
            14,
            14,
            (i + j) % 4 ? amber : mint,
            2,
            0.23 + 0.76 * Math.abs(Math.sin(i * 3 + j * 4)),
          ),
        ),
      );
    if (k === 2)
      g += seq(
        7,
        (i) =>
          seq(i + 1, (j) =>
            line(
              "M" + (17 + i * 29) + " 16L" + (17 + j * 29) + " 143",
              (i + j) % 4 ? amber : mint,
              (i + j) % 4 ? 1 : 3,
            ),
          ) +
          circle(17 + i * 29, 16, 6, "white") +
          circle(17 + i * 29, 143, 6, mint),
      );
    if (k === 3)
      g +=
        seq(
          6,
          (i) =>
            seq(9, (j) =>
              line("M" + (14 + i * 36) + " 18L" + (10 + j * 24) + " 83 " + (14 + i * 36) + " 146", "#a08a5c", 0.9),
            ) +
            circle(14 + i * 36, 18, 6) +
            circle(14 + i * 36, 146, 6),
        ) + seq(9, (j) => circle(10 + j * 24, 83, 6, mint));
    if (k === 4)
      g += seq(10, (i) =>
        rect(
          10 + i * 20,
          144 - [118, 80, 63, 52, 40, 28, 18, 15, 10, 8][i],
          14,
          [118, 80, 63, 52, 40, 28, 18, 15, 10, 8][i],
          i ? amber : mint,
          2,
        ),
      );
    g +=
      "</g>" +
      line("M146 -13L186 -35H225", "#8d8a7c") +
      circle(146, -13, 3, "white") +
      txt(235, -30, layers[k], 16, "white", "start") +
      "</g>";
  }
  $("stack").innerHTML = g;
}
tower();
let step = 0,
  meal = false,
  timer = null;
const stages = ["分割", "数値化", "自己注意", "特徴変換", "予測"];
$("steps").innerHTML = stages.map((s, i) => "<button><b>" + (i + 1) + "</b>" + s + "</button>").join("");
function stage() {
  const n = meal ? "ごはん" : "川",
    v = meal ? "食べる" : "渡る",
    a = meal ? "箸" : "橋",
    b = meal ? "橋" : "箸",
    words = [n, "を", v, "ときの", "はし"];
  const token = (i, y) =>
    rect(6 + i * 83, y, 76, 40, i === 4 ? amber : "#33342b") +
    txt(44 + i * 83, y + 26, words[i], 17, i === 4 ? "#17180f" : "white");
  const vec = (x, y, i, h = 8) =>
    seq(h, (j) =>
      rect(
        x,
        y + j * 14,
        58,
        11,
        (i * 2 + j) % 3 ? amber : mint,
        2,
        0.22 + 0.77 * Math.abs(Math.sin((i + 1) * 3 + j * 7 + (meal && (i === 0 || i === 2) ? 5 : 0))),
      ),
    );
  let s = "";
  if (step === 0)
    s =
      txt(210, 45, words.join(""), 22) +
      seq(
        5,
        (i) =>
          wire("M210 63Q210 116 " + (44 + i * 83) + " 148") +
          token(i, 150) +
          txt(44 + 83 * i, 223, "位置 " + (i + 1), 15, amber),
      );
  if (step === 1)
    s =
      seq(5, (i) => token(i, 14) + wire("M" + (44 + i * 83) + " 54v43") + vec(15 + i * 83, 98, i)) +
      txt(210, 248, "色の違いはベクトルの値を表します", 16, amber);
  if (step === 2)
    s =
      seq(5, (i) => {
        let x = 44 + i * 83,
          w = (meal ? [4, 1, 8, 1, 2] : [8, 1, 4, 1, 2])[i];
        return (
          line("M" + x + " 60Q" + x + " 150 350 195", w > 2 ? mint : gray, w) +
          line("M" + x + " 60Q" + x + " 150 350 195", "white", 1.8, "trace") +
          token(i, 16)
        );
      }) +
      rect(288, 180, 125, 52, amber) +
      txt(350, 212, "はし", 20, "#17180f") +
      txt(10, 216, "強い手がかり", 16, mint, "start") +
      txt(10, 242, n + "・" + v, 19, "white", "start");
  if (step === 3)
    s =
      seq(6, (i) =>
        seq(11, (j) =>
          line(
            "M56 " + (35 + i * 35) + "L210 " + (22 + j * 20) + "L364 " + (35 + i * 35),
            (j + i) % 4 ? "#45443a" : "#b39a63",
            1,
          ),
        ),
      ) +
      seq(4, (i) => wire("M56 " + (35 + i * 35) + "L210 " + (22 + i * 60) + "L364 " + (210 - i * 35), mint, 2)) +
      seq(6, (i) => circle(56, 35 + i * 35, 7) + circle(364, 35 + i * 35, 7, mint)) +
      seq(11, (i) => circle(210, 22 + i * 20, 6)) +
      txt(56, 256, "文脈込み", 16) +
      txt(210, 256, "非線形変換", 16) +
      txt(364, 256, "新しい特徴", 16);
  if (step === 4)
    s =
      txt(10, 28, "次のトークンの確率（架空の例）", 16, amber, "start") +
      [a, b, "端", "他"]
        .map((t, i) => {
          let y = 52 + i * 40,
            p = [78, 12, 6, 4][i];
          return (
            txt(24, y + 16, t, 18) +
            rect(54, y, 284, 19, "#33342b", 3) +
            rect(54, y, p * 2.84, 19, i ? amber : mint, 3) +
            txt(408, y + 16, p + "%", 17, "white", "end")
          );
        })
        .join("") +
      txt(210, 251, "この例では「" + a + "」を選び、次へ", 18, mint);
  const notes = [
    [
      "文を小さな単位に分ける",
      "トークナイザーが文字列をトークンに区切り、それぞれを辞書の番号に変えます。実際は一つの単語が複数に分かれることもあります。",
      "どちらの文も末尾は「はし」。この段階では、まだ漢字を選びません。",
    ],
    [
      "番号から数値の列を取り出す",
      "埋め込み表を引いて、トークンの番号に対応するベクトルを取り出します。語順も扱えるよう、モデルは位置の情報を使います。",
      "例文を変えても、同じ「はし」の初期埋め込みは同じです。",
    ],
    [
      "「はし」に文脈を集める",
      "「はし」のQuery（検索条件）と各語のKey（照合先）を比べ、関連度に応じてValue（取り込む情報）を混ぜます。複数のヘッドがこの計算を並行して行います。",
      "この図では「" + (meal ? v : n) + "」からの線が最も太く、「" + a + "」の解釈につながります。",
    ],
    [
      "各位置の特徴を変換する",
      "フィードフォワード層では、各位置に同じ変換を個別に適用します。線形変換と非線形な演算を組み合わせ、特徴の組み合わせに応じて出力が変わります。",
      "自己注意で位置をまたいで集め、ここでは位置ごとに変換。この組を何層も通ります。",
    ],
    [
      "候補を比べ、続きを選ぶ",
      "最後の位置のベクトルを語彙ごとの点数に変換し、Softmaxで合計が1になる確率に直します。最大値を選ぶ方法や、確率に従って抽選する方法があります。",
      "「" + a + "」を末尾に追加し、次は終了を示すトークンなどを予測します。数値は正解の保証ではありません。",
    ],
  ][step];
  $("river").setAttribute("aria-pressed", !meal);
  $("meal").setAttribute("aria-pressed", meal);
  Array.from($("steps").children).forEach((el, i) => el.setAttribute("aria-pressed", i === step));
  $("slice").innerHTML = s;
  $("slice").setAttribute("aria-label", notes[0] + "。" + notes[2]);
  $("title").textContent = notes[0];
  $("detail").textContent = notes[1];
  $("take").textContent = notes[2];
  $("count").textContent = step + 1 + " / 5";
  $("prev").disabled = !step;
  $("advance").textContent = step === 4 ? "最初へ ↺" : "次へ →";
  $("auto").textContent = timer ? "Ⅱ 一時停止" : "▷ 自動再生";
  animate("slice");
}
function go(i) {
  clearInterval(timer);
  timer = null;
  step = i;
  stage();
}
Array.from($("steps").children).forEach((el, i) => (el.onclick = () => go(i)));
$("prev").onclick = () => go(Math.max(0, step - 1));
$("advance").onclick = () => go((step + 1) % 5);
$("river").onclick = () => {
  meal = false;
  go(step);
};
$("meal").onclick = () => {
  meal = true;
  go(step);
};
$("auto").onclick = () => {
  if (timer) return go(step);
  if (step === 4) step = 0;
  timer = setInterval(() => {
    if (step === 3) go(4);
    else {
      step++;
      stage();
    }
  }, 5500);
  stage();
};
stage();
function motion() {
  document.documentElement.classList.toggle("still", paused);
  $("motion").textContent = paused ? "▶" : "Ⅱ";
  $("motion").title = paused ? "動きを再開" : "動きを止める";
  $("motion").setAttribute("aria-label", $("motion").title);
}
$("motion").onclick = () => {
  paused = !paused;
  motion();
};
motion();
$("motion").addEventListener("click", () => {
  if (paused) go(step);
});
$("topic").onchange = compare;
compare();
