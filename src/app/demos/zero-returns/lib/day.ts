/** One shop, one day, from 7 AM to 11 PM. Every number here is invented. */
export const OPEN = 7, CLOSE = 23;
export type Shape = "normal" | "ramadan";

/** How many of 100 customers come in each hour, from 7 AM on. */
export const HOURS: Record<Shape, number[]> = {
  normal: [4, 7, 6, 6, 8, 12, 12, 5, 5, 6, 8, 8, 6, 4, 2, 1],
  ramadan: [1, 1, 2, 2, 3, 3, 4, 7, 12, 17, 16, 3, 5, 8, 9, 7],
};

/** The share of the day's customers who have come by this hour (14.5 is 2:30 PM). */
export function shareBy(hour: number, shape: Shape = "normal") {
  const t = Math.min(Math.max(hour, OPEN), CLOSE) - OPEN, whole = Math.floor(t), h = HOURS[shape];
  let sum = 0;
  for (let i = 0; i < whole; i++) sum += h[i];
  return (sum + (h[whole] ?? 0) * (t - whole)) / 100;
}

/** The hour by which this share of the customers has come. */
export function hourOf(share: number, shape: Shape = "normal") {
  let left = Math.min(Math.max(share, 0), 1) * 100;
  const h = HOURS[shape];
  for (let i = 0; i < h.length; i++) {
    if (left <= h[i]) return OPEN + i + left / h[i];
    left -= h[i];
  }
  return CLOSE;
}

export function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** When each customer comes, in order. */
export function customers(count: number, roll: () => number, shape: Shape = "normal") {
  return Array.from({ length: count }, () => hourOf(roll(), shape)).sort((a, b) => a - b);
}

export const SENT = 20, WANTED = 36;
/** The day in the big fridge: spread evenly over the curve, so that the last bottle goes just before 2 PM. */
export const STORY = Array.from({ length: WANTED }, (_, i) => hourOf((i + 0.5 + 0.35 * Math.sin(i * 7.3)) / WANTED));

/** 14.5 becomes 2:30 PM. */
export function clock(hour: number) {
  const all = Math.round(hour * 60), h = Math.floor(all / 60), m = all % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 || h === 24 ? "AM" : "PM"}`;
}
