/*
  One coin is ten dirhams. The falls were made once with a physics engine and
  saved, so every visitor sees the same coins and the page needs no physics.
  A file with k coins is always the first k falls, so any amount looks right.
*/
import shape from "./coins.json" with { type: "json" };

export const COIN = shape.coin;
export const JARS = shape.jars.map(({ r, h, x, n }) => ({ r, h, x, n }));
export const KEYS_PER_SECOND = 30;

export type Fall = { from: number; keys: number; moved: { coin: number; at: number }[] };
export type Falls = { data: Int16Array; falls: Fall[] };

export const coinsFor = (fils: number, jar: number) => Math.min(JARS[jar].n, Math.max(0, Math.round(fils / 1000)));

/** How high the pile is with k coins. */
export const pileTop = (jar: number, coins: number) => {
  const tops = shape.jars[jar].tops;
  let top = 0;
  for (let k = 0; k <= Math.min(coins, tops.length - 1); k++) top = Math.max(top, tops[k]);
  return Math.min(top, JARS[jar].h - 0.05);
};

export function readFalls(file: ArrayBuffer): Falls[] {
  const all = new Int16Array(file);
  let start = 0;
  return shape.jars.map(({ n, length }) => {
    const data = all.subarray(start, start + length);
    start += length;
    const falls: Fall[] = [];
    let at = 0;
    for (let i = 0; i < n; i++) {
      const keys = data[at], count = data[at + 1];
      at += 2;
      const fall: Fall = { from: at, keys, moved: [] };
      at += keys * 7;
      for (let m = 0; m < count; m++, at += 8) fall.moved.push({ coin: data[at], at: at + 1 });
      falls.push(fall);
    }
    return { data, falls };
  });
}
