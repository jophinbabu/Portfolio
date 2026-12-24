/* Turns a report into short sentences. */

import { FLATS, KINDS, called } from "./house.ts";
import type { Kind, PersonId, Row } from "./house.ts";
import { windowKey } from "./engine.ts";
import type { Finding, Report } from "./engine.ts";

const aed = (n: unknown) => `AED ${Number(n).toLocaleString("en-US")}`;
const day = (d: unknown) => (d ? new Date(`${String(d)}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const month = (d: unknown) => (d ? new Date(`${String(d)}T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "One month");

export function rowText(table: string, row: Row): string {
  const when = (d: unknown, before = ", ") => (d ? before + day(d) : "");
  switch (table) {
    case "documents": return `${row.title}${when(row.dated)}`;
    case "rent_payments": return `${aed(row.amount)} paid${when(row.paid_on, " on ")}`;
    case "monthly_statement": return `${month(row.month)}: ${aed(row.rent)}`;
    case "repair_jobs": return `${row.title}, ${aed(row.price)}, ${row.status}`;
    case "repair_photos": return `Photo ${row.file_path}`;
    case "messages": return `${row.sender}: ${row.body}`;
    case "tenancies": return `Rent in the contract: ${aed(row.rent_per_month)}`;
    default: return Object.values(row).slice(0, 4).join(", ");
  }
}

const COLUMN: Record<string, string> = {
  price: "the price", flat_id: "the flat number", company_id: "who does the job", opened_on: "the start date", title: "the title",
  rent_per_month: "the rent", tenant_id: "the tenant's name", starts_on: "the start date", ends_on: "the end date",
  file_path: "the photo", taken_on: "the date",
};
export const columnText = (c: string) => COLUMN[c] ?? c;
const RANK = ["price", "rent_per_month", "file_path", "flat_id"];

export const list = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);

/** What one person can do that the house rules forbid. */
export function trouble(report: Report, who: PersonId, short = false): string {
  const mine = report.findings.filter((f) => f.who === who);
  if (!mine.length) return "";
  const parts: string[] = [];
  const count = (f: Finding[]) => new Set(f.flatMap((x) => x.rows.map((r) => x.table + JSON.stringify(r)))).size;
  const read = mine.filter((f) => f.how === "read" && f.wrong === "open");
  const shut = mine.filter((f) => f.wrong === "shut");
  const change = mine.filter((f) => f.how === "change");
  const erase = mine.filter((f) => f.how === "delete");
  if (read.length) {
    const n = count(read);
    parts.push(`reads ${n} ${n === 1 ? "record" : "records"} too many${read.every((f) => f.profile) ? " after a profile edit" : ""}`);
  }
  if (change.length) {
    const columns = [...new Set(change.map((f) => f.column!))].sort((a, b) => (RANK.indexOf(a) + 9) % 9 - (RANK.indexOf(b) + 9) % 9);
    const names = [...new Set(columns.map(columnText))];
    parts.push(`can change ${names.length > 2 ? `${names[0]} and ${names.length - 1} other things` : list(names)}`);
  }
  if (erase.length) parts.push(`can delete ${count(erase)}`);
  if (mine.some((f) => f.how === "add")) parts.push("can add new ones");
  if (shut.length) { const n = count(shut); parts.push(`no longer sees ${n} of their own records`); }
  return short && parts.length > 1 ? `${parts[0]}, and more` : list(parts);
}

/** Newest first. Saved answers have no dates and keep their order. */
const DAYS = ["dated", "paid_on", "month", "opened_on", "taken_on", "sent_on"];
const dayOf = (row: Row) => String(DAYS.map((d) => row[d]).find(Boolean) ?? "");

export type View = {
  open: number; wrong: boolean; seen: number; total: number;
  rows: { text: string; bad: boolean }[]; extra: number; changes: string[]; missing: number;
};

/** All 48 windows as one person sees them, row by row from the top. */
export function windowsFor(report: Report, who: PersonId): View[] {
  const seen = new Map<string, Report["seen"][PersonId]>();
  for (const s of report.seen[who]) { const k = windowKey(s.flat, s.kind); seen.set(k, [...(seen.get(k) ?? []), s]); }
  const mine = new Map<string, Finding[]>();
  for (const f of report.findings) if (f.who === who && f.flat && f.kind) { const k = windowKey(f.flat, f.kind); mine.set(k, [...(mine.get(k) ?? []), f]); }

  return FLATS.flatMap((flat) => KINDS.map(({ id: kind }) => {
    const key = windowKey(flat, kind);
    const got = seen.get(key) ?? [];
    const found = mine.get(key) ?? [];
    const read = found.filter((f) => f.how === "read" && f.wrong === "open");
    const bad = new Set(read.flatMap((f) => f.rows.map((r) => f.table + JSON.stringify(r))));
    const rows = got.map((s) => ({ text: rowText(s.table, s.row), bad: bad.has(s.table + JSON.stringify(s.row)), day: dayOf(s.row) }));
    // Rows that appear only after the profile was edited, or in a table without a window.
    const known = new Set(got.map((s) => s.table + JSON.stringify(s.row)));
    for (const f of read) for (const r of f.rows) {
      const k = f.table + JSON.stringify(r);
      if (!known.has(k)) { known.add(k); rows.push({ text: rowText(f.table, r), bad: true, day: dayOf(r) }); }
    }
    rows.sort((a, b) => Number(b.bad) - Number(a.bad) || b.day.localeCompare(a.day));
    const total = Math.max(report.total[key] ?? 0, 1);
    const changes = [...new Set(found.filter((f) => f.how === "change").map((f) => f.column!))].sort((a, b) => (RANK.indexOf(a) + 9) % 9 - (RANK.indexOf(b) + 9) % 9);
    return {
      open: Math.min(1, rows.length / total),
      wrong: found.some((f) => f.wrong === "open"),
      seen: rows.length, total, rows, extra: rows.filter((r) => r.bad).length,
      changes, missing: found.filter((f) => f.wrong === "shut").reduce((n, f) => n + f.rows.length, 0),
    };
  }));
}

/** The caption under the building. */
export function windowText(who: PersonId, flat: number, kind: Kind, v: View): string {
  const name = called(who, true);
  const thing = KINDS.find((k) => k.id === kind)!.name.toLowerCase();
  if (v.changes.length) return `${name} can change ${v.changes.length > 2 ? `${v.changes.slice(0, 2).map(columnText).join(", ")} and more` : list(v.changes.map(columnText))}. The rules say no.`;
  if (!v.seen) return `The blind stays shut. Postgres sends ${called(who)} no ${thing} for flat ${flat}.`;
  if (v.extra === v.seen) return `${name} can read ${v.seen === 1 ? "this" : `these ${v.seen}`}. The rules say ${v.seen === 1 ? "it" : "they"} should stay hidden.`;
  if (v.extra) return `${name} can read ${v.seen}. The rules allow ${v.seen - v.extra}.`;
  return v.seen === v.total ? `${name} may read ${v.total === 1 ? "this" : `all ${v.total}`}.` : `${name} may read ${v.seen} of ${v.total}.`;
}

export type Line = { text: string; mark: "" | "old" | "new" };

/** The change and its fix, line by line. */
export function compare(before: string, after: string): Line[] {
  const a = before.trimEnd().split("\n"), b = after.trimEnd().split("\n");
  const n = a.length, m = b.length;
  const len = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const out: Line[] = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { out.push({ text: a[i], mark: "" }); i++; j++; }
    else if (i < n && (j >= m || len[i + 1][j] >= len[i][j + 1])) out.push({ text: a[i++], mark: "old" });
    else out.push({ text: b[j++], mark: "new" });
  }
  return out;
}
