import { aed, credit, gross, settled, vat, day as toDay, type Day, type Fils, type Payment, type Placement, type Terms } from "./fee.ts";

export interface Line { day: Day; text: string; amount: Fils }
export interface Part { id: string; payment: Payment }
/** clear: safe to record. check: a person must say yes. The rest record nothing. */
export type Verdict = "clear" | "check" | "seen" | "out" | "none";
export interface Match { line: Line; verdict: Verdict; reason: string; parts: Part[] }

/** Reads "21/12/2026  Marsa Pay INV211  100,800.00", one payment per line. Lines it can't read are returned, not dropped. */
export function readStatement(text: string): { lines: Line[]; unread: string[] } {
  const lines: Line[] = [];
  const unread: string[] = [];
  for (const raw of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})[\s,;]+(.+?)[\s,;]+([-+]?)\s*(?:AED\s*)?(\d[\d,]*(?:\.\d{1,2})?)$/i.exec(raw);
    const d = m ? toDay(`${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`) : NaN;
    if (!m || Number.isNaN(d)) { unread.push(raw); continue; }
    const [whole, part = ""] = m[6].replaceAll(",", "").split(".");
    lines.push({ day: d, text: m[4].trim(), amount: (Number(whole) * 100 + Number(part.padEnd(2, "0"))) * (m[5] === "-" ? -1 : 1) });
  }
  return { lines, unread };
}

export const lineKey = (l: Line) => `${l.day}|${l.text}|${l.amount}`;

const BANK_FEE_LIMIT = 100_00;
const inv = (ps: Placement[]) => ps.map((p) => `INV-${p.number}`).join(" and ");
const firstWord = (client: string) => client.toLowerCase().split(/\s+/)[0];
const openOn = (p: Placement, t: Terms): Fils => {
  const c = credit(p, t, Infinity);
  return Math.max(0, gross(p) - c - vat(c) - settled(p, Infinity));
};

function subsets(ps: Placement[]): Placement[][] {
  return ps.slice(0, 8).reduce<Placement[][]>((all, p) => [...all, ...all.map((s) => [...s, p])], [[]]).slice(1).sort((a, b) => a.length - b.length);
}

function matchLine(line: Line, ps: Placement[], t: Terms): Match {
  const say = (verdict: Verdict, reason: string, parts: Part[] = []): Match => ({ line, verdict, reason, parts });
  const pay = (list: Placement[], charge = 0): Part[] => list.map((p, i) => {
    const c = i === list.length - 1 ? charge : 0;
    return { id: p.id, payment: { day: line.day, amount: openOn(p, t) - c, charge: c, line: lineKey(line) } };
  });
  if (line.amount <= 0) return say("out", "Money out, so not a client payment.");

  const text = line.text.toLowerCase();
  const byNumber = ps.filter((p) => new RegExp(`(?<!\\d)${p.number}(?!\\d)`).test(text));
  const named = byNumber.length ? byNumber : ps.filter((p) => new RegExp(`\\b${firstWord(p.client).replace(/[^\p{L}\d]/gu, ".")}`, "u").test(text));
  const before = ps.filter((p) => p.payments.some((x) => x.line === lineKey(line) || (named.includes(p) && x.day === line.day && x.amount === line.amount)));
  if (before.length) return say("seen", `Recorded for ${inv(before)}. It will not be counted twice.`);

  const open = named.filter((p) => openOn(p, t) > 0 && p.start <= line.day);
  if (named.length && !open.length) return say("none", `${inv(named)} has nothing left to pay on this date.`);
  const sum = (list: Placement[]) => list.reduce((s, p) => s + openOn(p, t), 0);
  const how = byNumber.length ? "The invoice number and the amount agree" : "The client name and the amount agree";
  const exact = subsets(open).filter((s) => sum(s) === line.amount);
  if (exact.length === 1) return say("clear", `${exact[0].length > 1 ? `One payment for ${inv(exact[0])}. ` : `Pays ${inv(exact[0])}. `}${how}.`, pay(exact[0]));
  if (exact.length > 1) return say("check", `Fits ${inv(exact[0])}, but other invoices fit too.`, pay(exact[0]));
  const near = subsets(open).filter((s) => sum(s) > line.amount && sum(s) - line.amount <= BANK_FEE_LIMIT);
  if (near.length) return say("check", `${aed(sum(near[0]) - line.amount)} less than ${inv(near[0])}. A bank transfer charge?`, pay(near[0], sum(near[0]) - line.amount));
  if (open.length === 1 && line.amount < sum(open)) return say("check", `Part of ${inv(open)}. ${aed(sum(open) - line.amount)} would still be open.`, [{ id: open[0].id, payment: { day: line.day, amount: line.amount, charge: 0, line: lineKey(line) } }]);
  if (open.length) return say("none", `The amount does not fit ${inv(open)}.`);

  const byAmount = ps.filter((p) => p.start <= line.day && openOn(p, t) === line.amount);
  if (byAmount.length === 1) return say("check", `Only the amount fits, for ${inv(byAmount)} at ${byAmount[0].client}.`, pay(byAmount));
  return say("none", "No invoice fits this.");
}

export const apply = (ps: Placement[], parts: Part[]): Placement[] =>
  ps.map((p) => ({ ...p, payments: [...p.payments, ...parts.filter((x) => x.id === p.id).map((x) => x.payment)] }));

/** Lines are read in order. A line sees the invoices as they are after the lines before it, so nothing is paid twice. */
export function matchAll(lines: Line[], ps: Placement[], t: Terms): Match[] {
  let now = ps;
  return lines.map((l) => {
    const m = matchLine(l, now, t);
    now = apply(now, m.parts);
    return m;
  });
}
