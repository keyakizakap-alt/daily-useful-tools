import { base64 } from "../analyzers/base64.js";
import { color } from "../analyzers/color.js";
import { cron } from "../analyzers/cron.js";
import { json } from "../analyzers/json.js";
import { jwt } from "../analyzers/jwt.js";
import { regex } from "../analyzers/regex.js";
import { text } from "../analyzers/text.js";
import { timestamp } from "../analyzers/timestamp.js";
import { url } from "../analyzers/url.js";
import { uuid } from "../analyzers/uuid.js";

export const ANALYZERS = [jwt, json, url, timestamp, cron, regex, uuid, color, base64, text];

export const MAX_INPUT = 2_000_000;

/** 当てはまる読み方を確からしい順に返す。 */
export function detectAll(input) {
  if (!input || !input.trim()) return [];
  if (input.length > MAX_INPUT) return [{ analyzer: text, score: 1 }];
  return ANALYZERS.map((analyzer) => {
    let score = 0;
    try {
      score = analyzer.detect(input);
    } catch {
      score = 0;
    }
    return { analyzer, score };
  })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score);
}

/** 確からしさを日本語の3段階にする。 */
export function confidenceLabel(score) {
  return score >= 0.85 ? "高" : score >= 0.5 ? "中" : "低";
}

export function analyzeWith(analyzer, input, ctx = {}) {
  try {
    return analyzer.analyze(input, ctx);
  } catch (e) {
    return { title: analyzer.label, subtitle: "読み解きに失敗しました", status: { tone: "danger", text: "失敗" }, blocks: [{ type: "note", tone: "danger", text: `この読み方では処理できませんでした（${e.message}）。ほかの読み方を選んでください。` }] };
  }
}
