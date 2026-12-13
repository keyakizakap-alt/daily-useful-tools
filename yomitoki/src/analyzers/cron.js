import { describeCron, nextRuns, parseCron, weekHeat } from "../core/cron.js";
import { formatJst, relative } from "../core/time.js";

const SHAPE = /^(@[a-z]+|(\S+\s+){4}\S+)$/i;

export const cron = {
  id: "cron",
  label: "cron",
  name: "cron 式",
  detect(input) {
    const s = input.trim();
    if (!SHAPE.test(s) || s.includes("\n")) return 0;
    try {
      parseCron(s);
      return 0.92;
    } catch {
      return /^[\d*/,\-A-Za-z]+(\s+[\d*/,\-A-Za-z?]+){4,5}$/.test(s) ? 0.5 : 0;
    }
  },
  analyze(input, { now = new Date() } = {}) {
    let parsed;
    try {
      parsed = parseCron(input);
    } catch (e) {
      return { title: "cron", subtitle: "式の誤り", status: { tone: "danger", text: "読めない" }, blocks: [{ type: "note", tone: "danger", text: e.message }, { type: "kv", heading: "書式", rows: [["分", "0〜59"], ["時", "0〜23"], ["日", "1〜31"], ["月", "1〜12 または JAN〜DEC"], ["曜日", "0〜7（0と7が日曜）または SUN〜SAT"]] }] };
    }
    const runs = nextRuns(parsed, now, 5, 540);
    const notes = [];
    if (!parsed.domStar && !parsed.dowStar) notes.push({ tone: "neutral", text: "日と曜日の両方を指定すると、どちらかに当てはまれば動きます（AND ではなく OR）。" });
    const heat = weekHeat(parsed, now, 540);
    const labels = ["分", "時", "日", "月", "曜日"];
    const tones = ["number", "number", "string", "string", "key"];
    const parts = parsed.macro ? [{ text: parsed.macro, label: parsed.exprs.join(" "), tone: "key" }]
      : parsed.exprs.flatMap((e, i) => [...(i ? [{ text: " ", sep: true }] : []), { text: e, label: labels[i], tone: tones[i] }]);
    return {
      title: "cron",
      subtitle: describeCron(parsed),
      metrics: [["7日間の実行", heat.total >= 7 * 1440 ? "毎分" : heat.total]],
      status: { tone: "neutral", text: runs[0] ? `次は${relative(runs[0], now)}` : "5年以内に実行なし" },
      notes,
      blocks: [
        { type: "parts", heading: "分解", parts },
        { type: "heat", heading: "これから7日間（日本時間、1マス1時間）", grid: heat.grid, start: now.getTime() },
        { type: "table", heading: "次の5回（日本時間で動かした場合）", columns: ["回", "日本時間", "いまから"], rows: runs.map((d, i) => [String(i + 1), formatJst(d), relative(d, now)]), mono: [1] },
        { type: "note", tone: "neutral", text: "サーバーやクラウドのスケジューラが UTC で動く場合、日本時間では9時間後ろにずれます（UTC の 00:00 は日本時間の 09:00）。" },
      ],
    };
  },
};
