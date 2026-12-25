import { SELLERS } from "./types.ts";
import type { Line, Money, Result, Run, Seller, Why } from "./types.ts";

export const aed = (fils: number) =>
  `AED ${(Math.abs(fils) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const plain = (fils: number) =>
  `${fils < 0 ? "−" : ""}${(Math.abs(fils) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const RUNS = ["First run", "Second run", "Third run", "Fourth run", "Fifth run"];

/** What the board above the jars says. */
export function boardText(run: Run, index: number, total: number, ended = true): string {
  const lead = total > 1 ? `${RUNS[index] ?? "Next run"}: ` : "";
  if (!ended) return `${lead}Working`;
  const text =
    run.end === "cut" ? `The power went out after ${run.sent.length === 1 ? "1 payment" : `${run.sent.length} payments`}.`
    : run.end === "crashed" ? `Crashed, because ${run.said.replace(/^\w+: /, "")}.`
    : run.said;
  return lead + text;
}

/** What each seller has at this moment of the story. */
export function paidAt(story: Run[], at: { run: number; sent: number }): Money {
  const paid = Object.fromEntries(SELLERS.map((s) => [s, 0])) as Money;
  story.slice(0, at.run + 1).forEach((run, i) => {
    for (const [seller, amount] of i === at.run ? run.sent.slice(0, at.sent) : run.sent) paid[seller] += amount;
  });
  return paid;
}

export type Verdict = { over: number; under: number };

export function verdict(paid: Money, wanted: Money): Verdict {
  let over = 0, under = 0;
  for (const seller of SELLERS) {
    const gap = paid[seller] - wanted[seller];
    if (gap > 0) over += gap; else under -= gap;
  }
  return { over, under };
}

export function verdictText({ over, under }: Verdict): string {
  if (over && under) return `${aed(over)} too much, ${aed(under)} missing`;
  if (over) return `${aed(over)} sent by mistake`;
  if (under) return `${aed(under)} never arrived`;
  return "Every seller got the right amount";
}

export function heldText(result: Result, seller: Seller): string | null {
  const mine = result.careful.held.filter((row) => row[2] === seller);
  return mine.length ? `Order ${mine[0][0]} is on hold` : null;
}

const name = (line: Line) => line[2].toLowerCase();

/** The answer that support can send. Every number comes from the saved lines. */
export function reply(seller: Seller, why: Why): string {
  const sales = why.lines.filter((l) => l[1] === "sale");
  const returns = why.lines.filter((l) => l[1] === "return");
  const sum = (lines: Line[], at: number) => lines.reduce((total, line) => total + (line[at] as number), 0);
  const parts = [
    `Hello ${seller}, your payout this week is ${aed(sum(why.lines, 7))}.`,
    `You sold ${sales.length} ${sales.length === 1 ? "item" : "items"} for ${aed(sum(sales, 3))}. ` +
      `From that we took ${aed(sum(sales, 4))} marketplace fee, ${aed(sum(sales, 5))} delivery and ${aed(sum(sales, 6))} VAT on both.`,
  ];
  for (const line of returns) {
    parts.push(`Order ${line[0]} (${name(line)}) was paid in an earlier week and then came back, so ${aed(line[7])} was taken from this payout. You got the marketplace fee back. The delivery fee stays, because the delivery was done.`);
  }
  for (const [order, reason] of why.held) {
    parts.push(`Order ${order} is not in this payout, because ${reason}. A person is checking it. It will be in the next payout once it is fixed.`);
  }
  return parts.join("\n\n");
}
