// よみとき（yomitoki/）の判別と読み解きの検査。assert の失敗メッセージには「直し方」を書く。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { analyzeWith, detectAll } from "../yomitoki/src/core/registry.js";
import { buildSamples } from "../yomitoki/src/core/samples.js";
import { describeCron, nextRuns, parseCron, weekHeat } from "../yomitoki/src/core/cron.js";
import { cleanText, scanHygiene } from "../yomitoki/src/core/hygiene.js";
import { contrast, parseColor } from "../yomitoki/src/core/color.js";
import { findMatches, riskyPatterns } from "../yomitoki/src/core/regex.js";
import { jsonErrorPosition, jsonTokens } from "../yomitoki/src/core/json-tokens.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const NOW = new Date("2026-12-07T01:00:00Z"); // 日本時間 10:00（月曜）

const top = (input) => detectAll(input)[0]?.analyzer.id;
const read = (input) => {
  const c = detectAll(input)[0];
  return analyzeWith(c.analyzer, input, { now: NOW });
};
const flat = (result) => JSON.stringify(result);

const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");

test("見本の9種類は、それぞれ想定どおりの読み方が最上位になる", () => {
  for (const s of buildSamples(NOW)) {
    assert.equal(top(s.input), s.id, `見本「${s.label}」が ${top(s.input)} と判別された。直し方: yomitoki/src/analyzers/${s.id}.js の detect の点数か、競合する読み方の点数を見直す`);
  }
});

test("JWT: 期限切れと alg none を警告し、署名を検証していないと明記する", () => {
  const token = `${b64url({ alg: "none", typ: "JWT" })}.${b64url({ sub: "u1", iat: 1765000000, exp: 1765003600 })}.`;
  assert.equal(top(token), "jwt", "署名なし（末尾が空）の JWT を判別できない。直し方: analyzers/jwt.js の split で3つ目の空文字を許す");
  const r = read(token);
  assert.equal(r.status.tone, "danger", `期限切れが danger になっていない（${r.status.text}）。直し方: exp と now の比較を確認する`);
  assert.match(flat(r), /alg: none/, "alg none の警告がない。直し方: analyzers/jwt.js の notes に追加する");
  assert.match(flat(r), /署名は検証していません/, "署名を検証していない旨がない。直し方: analyzers/jwt.js の最後の note を残す");
  assert.equal(top(`Bearer ${token}`), "jwt", "Bearer 付きの JWT を判別できない。直し方: split で Bearer を外す");
});

test("JSON: 整形・パス一覧を出し、壊れた JSON は行と列を示す", () => {
  const r = read('{"a":{"b":[1,2]},"c":null}');
  assert.equal(r.status.tone, "success", "正しい JSON が成功扱いになっていない。直し方: analyzers/json.js の analyze を確認する");
  assert.match(flat(r), /\$\.a\.b\[1\]/, "パス一覧に $.a.b[1] がない。直し方: core/json-tokens.js の jsonPaths を確認する");
  const broken = read('{\n  "a": 1,\n}');
  assert.equal(broken.status.tone, "danger", "壊れた JSON が danger になっていない。直し方: analyzers/json.js の catch 側を確認する");
  assert.match(flat(broken), /3行目/, `壊れた位置（3行目）を示していない: ${broken.blocks[0].text}。直し方: jsonErrorPosition の解析を確認する`);
  assert.deepEqual(jsonErrorPosition("ab", { message: "Unexpected token in JSON at position 1" }), { line: 1, column: 2 }, "position 形式のエラーを行と列に変換できない。直し方: jsonErrorPosition の position 分岐を確認する");
  const kinds = jsonTokens('{"k": "v", "n": 1, "t": true}').map((t) => t.t).filter((t) => !["space", "punct"].includes(t));
  assert.deepEqual(kinds, ["key", "string", "key", "number", "key", "literal"], "JSON の色分けの種類が違う。直し方: core/json-tokens.js の正規表現を確認する");
});

test("Base64: UTF-8 の文字列に戻し、中身が JSON なら読み直しを案内する", () => {
  const input = Buffer.from('{"user":"はまぐち"}').toString("base64");
  assert.equal(top(input), "base64", "Base64 を判別できない。直し方: analyzers/base64.js の detect を確認する");
  const r = read(input);
  assert.match(flat(r), /はまぐち/, "日本語を含む UTF-8 に戻せていない。直し方: core/bytes.js の base64ToBytes と bytesToUtf8 を確認する");
  assert.ok(r.blocks.some((b) => b.type === "action"), "JSON として読み直す案内がない。直し方: analyzers/base64.js の action ブロックを確認する");
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]).toString("base64");
  assert.match(flat(read(png)), /PNG/, "PNG の先頭バイトを推定できない。直し方: core/bytes.js の MAGIC を確認する");
  assert.notEqual(top("hello"), "base64", "ただの英単語を Base64 と判別している。直し方: analyzers/base64.js で短い文字列の点数を下げる");
});

test("URL: クエリを復号し、追跡用パラメータを除いたURLを出す", () => {
  const r = read("https://example.jp/a?q=%E6%97%A5%E6%9C%AC&utm_source=x&id=3");
  assert.match(flat(r), /日本/, "クエリの値を復号していない。直し方: analyzers/url.js の searchParams の扱いを確認する");
  const clean = r.blocks.find((b) => /追跡用パラメータ/.test(b.heading ?? ""));
  assert.ok(clean && !clean.text.includes("utm_source") && clean.text.includes("id=3"), "追跡用を除いたURLが正しくない。直し方: TRACKING の正規表現と delete を確認する");
  assert.equal(top("a%20b%E3%81%82"), "url", "%エンコードされた文字列を判別できない。直し方: analyzers/url.js の detect を確認する");
  assert.match(flat(read("a%20b%E3%81%82")), /a bあ/, "%エンコードを復号できていない。直し方: safeDecode を確認する");
});

test("時刻: 秒・ミリ秒の UNIX 時刻と ISO 8601 を日本時間で示す", () => {
  const sec = read("1796605200");
  assert.match(flat(sec), /2026\/12\/07.*10:00:00 JST/, `UNIX 秒を日本時間に直せていない。直し方: core/time.js の formatJst を確認する`);
  assert.match(read("1796605200000").subtitle, /ミリ秒/, "13桁をミリ秒と読めていない。直し方: analyzers/timestamp.js の桁数の判定を確認する");
  assert.equal(top("2026-12-07T10:00:00+09:00"), "timestamp", "ISO 8601 を判別できない。直し方: analyzers/timestamp.js の ISO 正規表現を確認する");
  assert.match(flat(read("2026-12-07T10:00:00+09:00")), /1796605200/, "ISO 8601 を UNIX 秒に直せていない。直し方: analyzers/timestamp.js の『ほかの書き方』を確認する");
});

test("cron: 日本語で説明し、日本時間の次の実行時刻を出す", () => {
  const p = parseCron("*/15 9-18 * * 1-5");
  assert.match(describeCron(p), /月〜金曜日/, `曜日の範囲を説明できていない: ${describeCron(p)}。直し方: core/cron.js の fieldText を確認する`);
  const runs = nextRuns(p, NOW, 3, 540);
  assert.deepEqual(runs.map((d) => d.toISOString()), ["2026-12-07T01:15:00.000Z", "2026-12-07T01:30:00.000Z", "2026-12-07T01:45:00.000Z"], "次の実行時刻が違う。直し方: core/cron.js の nextRuns のオフセット計算を確認する");
  const sat = nextRuns(parseCron("0 9 * * 6"), NOW, 1, 540)[0];
  assert.equal(sat.toISOString(), "2026-12-12T00:00:00.000Z", "土曜 9:00 の次回が違う。直し方: 曜日の判定（getUTCDay）を確認する");
  assert.equal(nextRuns(parseCron("@daily"), NOW, 1, 540)[0].toISOString(), "2026-12-07T15:00:00.000Z", "@daily を展開できていない。直し方: MACROS を確認する");
  assert.throws(() => parseCron("61 * * * *"), /0〜59/, "範囲外の分を拒否していない。直し方: parseField の範囲検査を確認する");
  assert.equal(read("0 9 * * 1").title, "cron", "cron 式を判別できない。直し方: analyzers/cron.js の detect を確認する");
});

test("正規表現: 一致とグループを返し、入れ子の量指定子を警告する", () => {
  const m = findMatches("#([A-Z])-(\\d+)", "g", "#A-1 と #B-22");
  assert.deepEqual(m.map((x) => x.groups), [["A", "1"], ["B", "22"]], "グループを取り出せていない。直し方: core/regex.js の findMatches を確認する");
  assert.equal(findMatches("x*", "", "ab").length, 3, "空一致で無限ループを避けられていない。直し方: lastIndex を進める処理を確認する");
  assert.equal(riskyPatterns("(a+)+$").length > 0, true, "入れ子の量指定子を警告していない。直し方: riskyPatterns の正規表現を確認する");
  assert.equal(top("/^\\d{3}-\\d{4}$/"), "regex", "/…/ 形式の正規表現を判別できない。直し方: splitLiteral を確認する");
  assert.match(read("/(a)(b)?/i").subtitle, /グループ2個/, "グループ数を数えられていない。直し方: analyzers/regex.js の groupCount を確認する");
});

test("UUID: バージョンを読み、v7 の生成時刻を出す", () => {
  const r = read("0193a5b2-7c4e-7d21-9f3a-5e8b1c2d4f60");
  assert.match(r.subtitle, /v7/, "v7 と読めていない。直し方: analyzers/uuid.js の version を確認する");
  assert.match(flat(r), /生成時刻/, "v7 の生成時刻がない。直し方: 先頭48ビットの読み取りを確認する");
  assert.match(read("f47ac10b-58cc-4372-a567-0e02b2c3d479").subtitle, /v4/, "v4 と読めていない。直し方: analyzers/uuid.js を確認する");
});

test("色: check_contrast.py と同じ式でコントラスト比を出す", () => {
  assert.equal(contrast([0, 0, 0], [255, 255, 255]).toFixed(2), "21.00", "黒と白が 21:1 にならない。直し方: core/color.js の luminance を確認する");
  // check_contrast.py は DTCG の components（小数4桁に丸めた値）で計算するため、±0.01 の差は許す
  const r = contrast(parseColor("#B23C08").rgb, parseColor("#F2F3F1").rgb);
  assert.ok(Math.abs(r - 5.32) <= 0.01, `計器トークンの accent.fill on bg.canvas（check_contrast.py で 5.32）と ${r.toFixed(3)} が一致しない。直し方: luminance の式を check_contrast.py に合わせる`);
  assert.equal(parseColor("#abc").hex, "#AABBCC", "3桁の色コードを展開できない。直し方: parseColor を確認する");
  assert.equal(top("rgb(10, 20, 30)"), "color", "rgb() を判別できない。直し方: analyzers/color.js の detect を確認する");
});

test("混入物: 見えない文字と全角文字を数え、取り除いた文字列を返す", () => {
  const text = "ab​c　d﻿ ＡＢ１  \n“q”";
  const ids = scanHygiene(text).found.map((f) => f.id).sort();
  assert.deepEqual(ids, ["bom", "fwalnum", "ideo", "quote", "trail", "zw"].sort(), `検出した種類が違う: ${ids}。直し方: core/hygiene.js の RULES を確認する`);
  assert.equal(cleanText(text), 'abc d AB1\n"q"', "取り除いた結果が違う。直し方: cleanText の置換を確認する");
});

test("画面: CSP で通信を止め、色はトークン経由で指定している", () => {
  const html = readFileSync(join(root, "yomitoki/index.html"), "utf8");
  assert.match(html, /connect-src 'none'/, "CSP に connect-src 'none' がない。直し方: yomitoki/index.html の meta CSP に追加する");
  assert.doesNotMatch(html, /'unsafe-inline'|'unsafe-eval'/, "CSP に unsafe-inline / unsafe-eval がある。直し方: インラインの style・script をやめて外部ファイルにする");
  const css = readFileSync(join(root, "yomitoki/styles/app.css"), "utf8");
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,6}\b/, "app.css に色コードの直書きがある。直し方: tokens.json に色を足し、var(--color-*) で参照する");
  const src = ["ui/dom.js", "ui/readout.js", "ui/intake.js", "ui/regex-tester.js", "ui/code.js"].map((f) => readFileSync(join(root, "yomitoki/src", f), "utf8")).join("\n");
  assert.doesNotMatch(src, /\.innerHTML\s*=|insertAdjacentHTML\(|document\.write\(/, "利用者の入力を HTML として差し込む書き方がある。直し方: textContent か h() を使う");
  const tokens = readFileSync(join(root, "yomitoki/styles/tokens.css"), "utf8");
  assert.match(tokens, /build_tokens\.py が生成/, "tokens.css が build_tokens.py の出力ではない。直し方: yomitoki/tokens の JSON から build_tokens.py で再生成する");
});

test("図: JWT・URL・UUID・cron は分解図を持ち、つなげると元の文字列に戻る", () => {
  const cases = {
    jwt: buildSamples(NOW).find((s) => s.id === "jwt").input,
    url: "https://example.jp/a/b?x=1#top",
    uuid: "0193a5b2-7c4e-7d21-9f3a-5e8b1c2d4f60",
    cron: "*/15 9-18 * * 1-5",
  };
  for (const [id, input] of Object.entries(cases)) {
    const parts = read(input).blocks.find((b) => b.type === "parts");
    assert.ok(parts, `${id} に分解図がない。直し方: analyzers/${id}.js に type: "parts" のブロックを足す`);
    assert.equal(parts.parts.map((p) => p.text).join(""), input, `${id} の分解図をつなげても元に戻らない。直し方: parts の text と区切り（sep）を見直す`);
  }
});

test("図: cron の週間グリッドは7日間の実行回数と一致し、JWT は有効期間バーを持つ", () => {
  const heat = weekHeat(parseCron("*/15 9-18 * * 1-5"), NOW, 540);
  assert.equal(heat.total, 200, `平日5日×10時間×4回=200回にならない（${heat.total}）。直し方: core/cron.js の weekHeat の期間を確認する`);
  assert.equal(heat.grid[0][9], 4, "月曜9時台が4回にならない。直し方: weekHeat の曜日の並び（月曜始まり）を確認する");
  assert.equal(heat.grid[5].reduce((a, b) => a + b, 0), 0, "土曜に実行が入っている。直し方: 曜日の判定を確認する");
  const jwt = read(buildSamples(NOW).find((s) => s.id === "jwt").input);
  const span = jwt.blocks.find((b) => b.type === "span");
  assert.ok(span && span.start < span.now && span.now < span.end, "JWT の有効期間バーがないか、いまが期間の外になっている。直し方: analyzers/jwt.js の span ブロックを確認する");
});
