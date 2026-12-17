import type { Crowd } from "@/generated/prisma/enums";

export const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type MonthInfo = {
  month: number;
  highC: number | null;
  lowC: number | null;
  rainMm: number | null;
  crowd: Crowd | null;
  note: string | null;
};

export type Rating = "great" | "good" | "wet" | "cold";

/**
 * The rain a "great" month may have: the city's median month, kept between 110 and 150 mm, so wet-all-year
 * places (Tokyo, Singapore) still get their least rainy months and dry ones aren't let off for a soggy month.
 */
export function rainCap(months: MonthInfo[]) {
  const rain = months.map((m) => m.rainMm ?? 0).sort((a, b) => a - b);
  if (!rain.length) return 110;
  const mid = rain.length % 2 ? rain[(rain.length - 1) / 2] : (rain[rain.length / 2 - 1] + rain[rain.length / 2]) / 2;
  return Math.min(Math.max(mid, 110), 150);
}

/**
 * Weather decides: mild (15–34°C highs) and no wetter than the city's rain cap is "great"; under 200 mm is "good";
 * heavier rain is "wet"; highs under 10°C are "cold". Crowds don't mark a month down (the busy months are busy because the weather is best);
 * they show beside it instead. A freezing month can't be "great" however dry it is (Seoul in January).
 */
export function rateMonth(m: MonthInfo, cap = 110): Rating {
  const rain = m.rainMm ?? 0;
  const mild = m.highC === null || (m.highC >= 15 && m.highC <= 34);
  if (mild && rain <= cap) return "great";
  if (m.highC !== null && m.highC < 10) return "cold";
  if (rain < 200) return "good";
  return "wet";
}

export const ratingLabel: Record<Rating, string> = { great: "Best time", good: "Good", wet: "Rainy", cold: "Cold" };

export const crowdLabel: Record<Crowd, string> = { LOW: "Quiet", MEDIUM: "Moderate", HIGH: "Busy" };

/** "Apr–May, Sep–Oct": runs of great months, wrapping round the year end. */
export function bestMonths(months: MonthInfo[]) {
  const cap = rainCap(months);
  const great = new Set(months.filter((m) => rateMonth(m, cap) === "great").map((m) => m.month));
  if (great.size === 0 || great.size === 12) return null;
  // Start the scan just after a month that isn't great so a Dec–Jan run stays in one piece.
  const start = [...Array(12)].map((_, i) => i + 1).find((m) => !great.has(m))!;
  const runs: number[][] = [];
  for (let i = 1; i <= 12; i++) {
    const m = ((start + i - 1) % 12) + 1;
    if (!great.has(m)) continue;
    const last = runs.at(-1);
    if (last && (last.at(-1)! % 12) + 1 === m) last.push(m);
    else runs.push([m]);
  }
  return runs
    .map((r) => (r.length === 1 ? monthNames[r[0] - 1] : `${monthNames[r[0] - 1]}–${monthNames[r.at(-1)! - 1]}`))
    .join(", ");
}
