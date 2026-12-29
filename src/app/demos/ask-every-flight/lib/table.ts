import { judge, lines } from "./gate.ts";
import type { Answer, Rule } from "./gate.ts";

export type Row = { name: string; worked: number; failed: number; answer: Answer };
export type Read = { rows: Row[]; problem: null } | { rows: null; problem: string };
export const MAX_ROWS = 2000;

/** Reads "flight,worked,failed" lines. Two lines for the same flight are added together. */
export function readTable(text: string, rule: Omit<Rule, "groups">): Read {
  const sums = new Map<string, [number, number]>();
  const all = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const wrong = (i: number, why: string): Read => ({ rows: null, problem: `Line ${i + 1}: ${why}` });
  let first = true;
  for (let i = 0; i < all.length; i++) {
    if (!all[i].trim()) continue;
    const cells = all[i].split(/[,;\t]/).map((c) => c.trim());
    const header = first && cells.length === 3 && !/\d/.test(cells[1] + cells[2]);
    first = false;
    if (header) continue;
    if (cells.length !== 3) return wrong(i, "write a name and two numbers, like A12,40,0.");
    const [name, a, b] = cells;
    if (!name) return wrong(i, "the name is missing.");
    if (!/^\d{1,9}$/.test(a) || !/^\d{1,9}$/.test(b)) return wrong(i, "worked and failed must be whole numbers, 0 or more.");
    const old = sums.get(name) ?? [0, 0];
    sums.set(name, [old[0] + Number(a), old[1] + Number(b)]);
    if (sums.size > MAX_ROWS) return { rows: null, problem: `This page reads up to ${MAX_ROWS} names. The script has no limit.` };
  }
  if (!sums.size) return { rows: null, problem: "Paste at least one line, like A12,40,0." };
  const l = lines({ ...rule, groups: sums.size });
  const rank: Record<Answer, number> = { stop: 0, wait: 1, clear: 2 };
  const rows = [...sums].map(([name, [worked, failed]]) => ({ name, worked, failed, answer: judge(worked, failed, l) }));
  return { rows: rows.sort((x, y) => rank[x.answer] - rank[y.answer]), problem: null };
}
export function verdict(rows: Row[]): Answer {
  return rows.some((r) => r.answer === "stop") ? "stop" : rows.some((r) => r.answer === "wait") ? "wait" : "clear";
}
export const average = (rows: Row[]) => {
  const good = rows.reduce((s, r) => s + r.worked, 0), all = rows.reduce((s, r) => s + r.worked + r.failed, 0);
  return all ? good / all : null;
};
