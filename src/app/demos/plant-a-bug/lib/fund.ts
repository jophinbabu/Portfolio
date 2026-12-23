/** Rules of a small "buy a fund" screen. Money is in fils, units in ten-thousandths, so no decimals are lost. */
export type BugId = "risk" | "vat" | "units" | "fee-cash" | "last-fils" | "twice" | "cutoff" | "weekend" | "decimals" | "smallest";
export type Bug = BugId | null;

export interface Client { id: string; name: string; maxRisk: number; cash: number }
export interface Fund { id: string; name: string; risk: number; price: number }
export const CLIENTS: Client[] = [
  { id: "huda", name: "Huda, careful", maxRisk: 3, cash: 80_000_00 },
  { id: "rashid", name: "Rashid, balanced", maxRisk: 5, cash: 10_157_50 },
  { id: "mei", name: "Mei, adventurous", maxRisk: 7, cash: 250_000_00 },
];
export const FUNDS: Fund[] = [
  { id: "sukuk", name: "Gulf Sukuk", risk: 2, price: 12_84 },
  { id: "mixed", name: "World Mixed", risk: 4, price: 25_00 },
  { id: "tech", name: "New Tech", risk: 6, price: 52_30 },
];

export interface Order { client: string; total: number }
export interface State { client: string; fund: string; amount: string; orders: Order[]; sent: string | null; message: { ok: boolean; text: string } | null }
export const START: State = { client: "mei", fund: "sukuk", amount: "", orders: [], sent: null, message: null };

export const aed = (fils: number): string => `AED ${(fils / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
export function toFils(text: string): number {
  const m = /^\s*(\d{1,9})(?:\.(\d{1,2}))?\s*$/.exec(text.replaceAll(",", ""));
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : 0;
}

/** Minutes since 1 January 1970, written and read as the bank's local time. */
export const clock = (iso: string): number => Date.parse(`${iso}:00Z`) / 60_000;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayName = (now: number): string => { const d = new Date(now * 60_000); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
export const timeName = (now: number): string => new Date(now * 60_000).toISOString().slice(11, 16);

/** Orders before 14:00 get the price of the day. Later ones, and weekends, get the next working day. */
export function priceDay(now: number, bug: Bug): string {
  const DAY = 24 * 60;
  const minute = now % DAY;
  const weekend = bug === "weekend" ? [5, 6] : [6, 0];
  let day = now - minute;
  if (bug === "cutoff" ? minute > 14 * 60 : minute >= 14 * 60) day += DAY;
  while (weekend.includes(new Date(day * 60_000).getUTCDay())) day += DAY;
  return dayName(day);
}

export function quote(s: State, now: number, bug: Bug) {
  const client = CLIENTS.find((c) => c.id === s.client)!;
  const fund = FUNDS.find((f) => f.id === s.fund)!;
  const amount = toFils(s.amount);
  const fee = bug === "decimals" ? Math.round(Number(((amount / 100) * 0.015).toFixed(2)) * 100) : Math.round((amount * 15) / 1000);
  const vat = Math.round(((bug === "vat" ? amount : fee) * 5) / 100);
  const total = amount + fee + vat;
  const parts = (amount * 10_000) / fund.price;
  const units = (bug === "units" ? Math.round(parts) : Math.floor(parts)) / 10_000;
  const cash = client.cash - s.orders.filter((o) => o.client === client.id).reduce((sum, o) => sum + o.total, 0);

  let problem: string | null = null;
  if (bug === "smallest" ? amount <= 1000_00 : amount < 1000_00) problem = "The smallest order is AED 1,000.00";
  else if (fund.risk > client.maxRisk + (bug === "risk" ? 1 : 0)) problem = "This fund is too risky for this client";
  else if (bug === "last-fils" ? total >= cash : (bug === "fee-cash" ? amount : total) > cash) problem = "Not enough cash";
  return { client, fund, amount, fee, vat, total, units, cash, problem, day: priceDay(now, bug) };
}

export type Action = { do: "client" | "fund" | "amount"; value: string } | { do: "buy"; now: number; bug: Bug };
export function reduce(s: State, a: Action): State {
  if (a.do !== "buy") return { ...s, [a.do]: a.value, sent: null, message: null };
  const q = quote(s, a.now, a.bug);
  const key = `${s.client}/${s.fund}/${s.amount}`;
  if (s.sent === key && a.bug !== "twice") return s;
  if (q.problem) return { ...s, message: { ok: false, text: q.problem } };
  return { ...s, sent: key, orders: [...s.orders, { client: s.client, total: q.total }], message: { ok: true, text: "Order placed" } };
}

/** What the screen shows, by its label. */
export function rows(s: State, now: number, bug: Bug): Record<string, string> {
  const q = quote(s, now, bug);
  return { Fee: aed(q.fee), "VAT on the fee": aed(q.vat), Total: aed(q.total), Units: q.units.toFixed(4), "Price of": q.day, Orders: String(s.orders.length) };
}
