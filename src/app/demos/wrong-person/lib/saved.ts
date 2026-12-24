/* Packs the reports small: every row is written once and then pointed at. */

import { PEOPLE, windowOf } from "./house.ts";
import type { Kind, PersonId, Row } from "./house.ts";
import type { Finding, How, Report } from "./engine.ts";

type PackedFinding = [who: PersonId, how: How, wrong: "open" | "shut", table: string, column: string, flat: number | null, kind: Kind | null, profile: 0 | 1, rows: number[]];
export type Packed = {
  rows: [string, Row][];
  total: Record<string, number>;
  reports: Record<string, { seen: Record<string, number[]>; findings: PackedFinding[]; advisories: Report["advisories"]; questions: number }>;
};

/** Dates move every day, so they are left out. */
const DATES = ["dated", "paid_on", "month", "opened_on", "taken_on", "sent_on", "starts_on", "ends_on"];
export const withoutDates = (row: Row): Row => Object.fromEntries(Object.entries(row).filter(([k]) => !DATES.includes(k)));

export function pack(reports: Record<string, Report>): Packed {
  const rows: [string, Row][] = [];
  const index = new Map<string, number>();
  const point = (table: string, row: Row) => {
    // The day keeps two payments of the same amount apart while packing.
    const key = JSON.stringify([table, row]);
    if (!index.has(key)) { index.set(key, rows.length); rows.push([table, { ...withoutDates(row), ...(row.id === undefined ? { line: rows.length } : {}) }]); }
    return index.get(key)!;
  };
  const out: Packed = { rows, total: reports.none.total, reports: {} };
  for (const [name, r] of Object.entries(reports)) {
    out.reports[name] = {
      seen: Object.fromEntries(PEOPLE.map((p) => [p.id, r.seen[p.id].map((s) => point(s.table, s.row))])),
      findings: r.findings.map((f) => [f.who, f.how, f.wrong, f.table, f.column ?? "", f.flat, f.kind, f.profile ? 1 : 0, f.rows.map((x) => point(f.table, x))]),
      advisories: r.advisories,
      questions: r.questions,
    };
  }
  return out;
}

export function unpack(p: Packed, name: string): Report {
  const r = p.reports[name];
  const seen = {} as Report["seen"];
  for (const person of PEOPLE) {
    seen[person.id] = r.seen[person.id].map((i) => {
      const [table, row] = p.rows[i];
      return { ...windowOf(table, row)!, table, row };
    });
  }
  const findings: Finding[] = r.findings.map(([who, how, wrong, table, column, flat, kind, profile, rows]) => ({
    who, how, wrong, table, flat, kind, rows: rows.map((i) => p.rows[i][1]),
    ...(column ? { column } : {}), ...(profile ? { profile: true as const } : {}),
  }));
  return { seen, total: p.total, findings, advisories: r.advisories, questions: r.questions, ms: 0 };
}
