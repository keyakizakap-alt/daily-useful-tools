// 時刻の表示。日本時間・UTC・端末の時刻と、日本語の相対時間を返す。

const JST = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
  weekday: "short", hour12: false,
});

const LOCAL = new Intl.DateTimeFormat("ja-JP", {
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
  weekday: "short", hour12: false, timeZoneName: "short",
});

export function formatJst(date) {
  return `${JST.format(date)} JST`;
}

export function formatLocal(date) {
  return LOCAL.format(date);
}

export function formatUtc(date) {
  return date.toISOString();
}

const UNITS = [
  ["年", 365 * 86400],
  ["か月", 30 * 86400],
  ["日", 86400],
  ["時間", 3600],
  ["分", 60],
  ["秒", 1],
];

/** 基準時刻 now からの相対時間（例: 「3日後」「2時間前」）。 */
export function relative(date, now = new Date()) {
  const diff = (date.getTime() - now.getTime()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 1) return "いま";
  for (const [label, sec] of UNITS) {
    if (abs >= sec) {
      const n = Math.floor(abs / sec);
      return `${n}${label}${diff > 0 ? "後" : "前"}`;
    }
  }
  return "いま";
}

/** 時刻の3表示と相対時間をまとめた行。 */
export function timeRows(date, now) {
  return [
    ["日本時間", formatJst(date)],
    ["UTC", formatUtc(date)],
    ["この端末", formatLocal(date)],
    ["いまから", relative(date, now)],
  ];
}
