/** Money is kept in fils, as whole numbers, so nothing is lost to rounding. 100 fils = 1 dirham. */
export type Fils = number;
/** Days since 1 January 1970. */
export type Day = number;

export const day = (iso: string): Day => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
export const iso = (d: Day): string => new Date(d * 86_400_000).toISOString().slice(0, 10);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const short = (d: Day): string => `${new Date(d * 86_400_000).getUTCDate()}\u00a0${MONTHS[new Date(d * 86_400_000).getUTCMonth()]}`;
export const long = (d: Day): string => `${short(d)}\u00a0${new Date(d * 86_400_000).getUTCFullYear()}`;

export const aed = (f: Fils): string => `AED\u00a0${(f / 100).toLocaleString("en-US", f % 100 ? { minimumFractionDigits: 2 } : {})}`;
export const vat = (f: Fils): Fils => Math.round((f * 5) / 100);

export interface Terms {
  payDays: number;
  /** Length of the guarantee in weeks, split into three equal steps. */
  weeks: number;
  /** Share of the fee that goes back if the candidate leaves in step 1, 2 or 3. */
  refund: [number, number, number];
  /** A client who paid late cannot ask for a refund. */
  onTimeOnly: boolean;
}
export const TERMS: Terms = { payDays: 14, weeks: 12, refund: [100, 50, 25], onTimeOnly: true };

export interface Payment {
  day: Day;
  amount: Fils;
  /** Taken by the bank on the way. */
  charge: Fils;
  /** The bank line it came from, so the same line is never counted twice. */
  line?: string;
}
export interface Placement { id: string; number: number; role: string; client: string; start: Day; fee: Fils; payments: Payment[]; left?: Day }

/** Where one fee stands on one day, without VAT. */
export interface Standing { safe: Fils; refundable: Fils; giveBack: Fils; due: Fils; overdue: Fils }
export const NOTHING: Standing = { safe: 0, refundable: 0, giveBack: 0, due: 0, overdue: 0 };

export const gross = (p: Placement): Fils => p.fee + vat(p.fee);
export const dueDay = (p: Placement, t: Terms): Day => p.start + t.payDays;
export const guaranteeEnd = (p: Placement, t: Terms): Day => p.start + t.weeks * 7;

/** What the client has settled by this day, VAT included. */
export function settled(p: Placement, on: Day): Fils {
  return Math.min(gross(p), p.payments.reduce((s, x) => s + (x.day <= on ? x.amount + x.charge : 0), 0));
}

/** True when the invoice was paid after its due date, or is unpaid and past it. */
export function isLate(p: Placement, t: Terms, on: Day): boolean {
  let sum = 0;
  for (const x of [...p.payments].sort((a, b) => a.day - b.day)) {
    if (x.day > on) break;
    sum += x.amount + x.charge;
    if (sum >= gross(p)) return x.day > dueDay(p, t);
  }
  return on > dueDay(p, t);
}

/** Share of the fee, in percent, that goes back if the candidate leaves on this day. */
export function refundPercent(p: Placement, t: Terms, on: Day): number {
  const step = Math.floor(((on - p.start) / (t.weeks * 7)) * 3);
  if (step < 0 || step > 2 || (t.onTimeOnly && isLate(p, t, on))) return 0;
  return t.refund[step];
}

/** The part of the fee cancelled because the candidate left. */
export function credit(p: Placement, t: Terms, on: Day): Fils {
  if (p.left === undefined || p.left > on) return 0;
  return Math.round((p.fee * refundPercent(p, t, p.left)) / 100);
}

export function standing(p: Placement, t: Terms, on: Day): Standing {
  if (on < p.start) return NOTHING;
  const paid = Math.round((settled(p, on) * p.fee) / gross(p));
  const keep = p.fee - credit(p, t, on);
  const gone = p.left !== undefined && p.left <= on;
  const refundable = gone ? 0 : Math.round((paid * refundPercent(p, t, on)) / 100);
  const open = Math.max(0, keep - paid);
  const late = on > dueDay(p, t);
  return { safe: Math.min(paid, keep) - refundable, refundable, giveBack: Math.max(0, paid - keep), due: late ? 0 : open, overdue: late ? open : 0 };
}

/** The days on which the standing of a fee can change. */
export function changeDays(p: Placement, t: Terms): Day[] {
  const step = (t.weeks * 7) / 3;
  const days = [p.start, dueDay(p, t) + 1, ...[1, 2, 3].map((n) => p.start + n * step), ...p.payments.map((x) => x.day)];
  if (p.left !== undefined) days.push(p.left);
  return [...new Set(days)].filter((d) => d >= p.start).sort((a, b) => a - b);
}

export function total(ps: Placement[], t: Terms, on: Day): Standing {
  return ps.reduce((sum, p) => add(sum, standing(p, t, on)), NOTHING);
}
export const add = (a: Standing, b: Standing): Standing => ({ safe: a.safe + b.safe, refundable: a.refundable + b.refundable, giveBack: a.giveBack + b.giveBack, due: a.due + b.due, overdue: a.overdue + b.overdue });
export const billed = (s: Standing): Fils => s.safe + s.refundable + s.giveBack + s.due + s.overdue;

export interface Change { day: Day; id: string; kind: "safe" | "late" | "start"; amount: Fils }
/** What happens next if nobody pays, leaves or joins. */
export function comingUp(ps: Placement[], t: Terms, after: Day, count = 3): Change[] {
  return ps
    .flatMap((p) => changeDays(p, t).filter((d) => d > after).flatMap((d): Change[] => {
      const was = standing(p, t, d - 1);
      const now = standing(p, t, d);
      if (d === p.start) return [{ day: d, id: p.id, kind: "start", amount: p.fee }];
      if (now.safe > was.safe) return [{ day: d, id: p.id, kind: "safe", amount: now.safe - was.safe }];
      if (now.overdue > was.overdue) return [{ day: d, id: p.id, kind: "late", amount: now.overdue }];
      return [];
    }))
    .sort((a, b) => a.day - b.day)
    .slice(0, count);
}
