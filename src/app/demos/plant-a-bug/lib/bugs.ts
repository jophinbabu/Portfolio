import type { BugId } from "./fund.ts";

/** Each bug is one changed line, the kind that passes a quick look. */
export const BUGS: { id: BugId; name: string; was: string; now: string }[] = [
  { id: "risk", name: "Risk check lets one level more through", was: "fund.risk > client.maxRisk", now: "fund.risk > client.maxRisk + 1" },
  { id: "vat", name: "VAT on the whole amount, not the fee", was: "vat = percent(fee, 5)", now: "vat = percent(amount, 5)" },
  { id: "units", name: "Units rounded up", was: "units = Math.floor(parts)", now: "units = Math.round(parts)" },
  { id: "fee-cash", name: "Cash check forgets the fee", was: "total > cash", now: "amount > cash" },
  { id: "last-fils", name: "Can't spend the last fils", was: "total > cash", now: "total >= cash" },
  { id: "twice", name: "A double click buys twice", was: "if (alreadySent) return", now: "// if (alreadySent) return" },
  { id: "cutoff", name: "14:00 still counts as before 14:00", was: "minute >= 14 * 60", now: "minute > 14 * 60" },
  { id: "weekend", name: "The old Friday and Saturday weekend", was: "weekend = [SAT, SUN]", now: "weekend = [FRI, SAT]" },
  { id: "decimals", name: "Money in decimals", was: "fee = round(fils * 15 / 1000)", now: "fee = (aed * 0.015).toFixed(2)" },
  { id: "smallest", name: "The smallest order is refused", was: "amount < 1000_00", now: "amount <= 1000_00" },
];
