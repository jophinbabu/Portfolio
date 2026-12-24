/*
  Logs in to a real Postgres as seven people, tries every table, and
  reports each difference from the house rules. Runs in a web worker on
  the page and in Node for the tests.
*/

import { PEOPLE, WINDOW_TABLES, mayChange, mayRead, windowOf } from "./house.ts";
import type { Facts, Kind, PersonId, Row } from "./house.ts";

/** The part of PGlite this file needs. */
export type Db = {
  exec(sql: string): Promise<{ rows?: unknown[] }[]>;
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
};

export type How = "read" | "change" | "delete" | "add";

export type Finding = {
  who: PersonId;
  how: How;
  /** "open" means a door that should be shut. "shut" means the opposite. */
  wrong: "open" | "shut";
  table: string;
  column?: string;
  flat: number | null;
  kind: Kind | null;
  rows: Row[];
  /** Only after the person edited their own profile. */
  profile?: true;
};

export type Seen = { flat: number; kind: Kind; table: string; row: Row };

export type Report = {
  /** What each person was shown, window tables and new tables together. */
  seen: Record<PersonId, Seen[]>;
  /** How many rows each window holds in total. */
  total: Record<string, number>;
  findings: Finding[];
  advisories: { name: string; title: string; about: string }[];
  questions: number;
  ms: number;
};

/** "ended" means the change closed the transaction, so the building must be rebuilt. */
export type Outcome = { ok: true; report: Report } | { ok: false; error: string; ended?: true };

/** What anyone may write into their own profile, so nobody should trust it. */
const EDITED_PROFILE = { role: "office", team: "office", is_admin: true, admin: true };

const ident = (s: string) => `"${s.replace(/"/g, '""')}"`;
export const windowKey = (flat: number, kind: Kind) => `${flat}/${kind}`;

type Relation = { name: string; isTable: boolean; columns: string[]; key: string | null };

async function relations(db: Db): Promise<Relation[]> {
  const { rows } = await db.query<{ name: string; relkind: string; columns: string[]; key: string | null }>(`
    select c.relname as name, c.relkind::text as relkind,
      (select array_agg(a.attname::text order by a.attnum) from pg_attribute a
        where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = '') as columns,
      (select a.attname::text from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
        where i.indrelid = c.oid and i.indisprimary and i.indnatts = 1) as key
    from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
    order by c.oid`);
  return rows.map((r) => ({ name: r.name, isTable: r.relkind === "r" || r.relkind === "p", columns: r.columns ?? [], key: r.key }));
}

export async function loadBuilding(db: Db, files: string[]) {
  for (const sql of files) await db.exec(sql);
}

/**
 * Applies the change, checks everybody, then rolls everything back.
 * The building is the same before and after.
 */
export async function check(db: Db, change: string | null, linter?: string): Promise<Outcome> {
  const started = performance.now();
  let questions = 0;

  await db.exec("begin");
  const transaction = async () => (await db.query<{ id: string }>("select pg_current_xact_id()::text as id")).rows[0].id;
  try {
    if (change) {
      const before = await transaction();
      try {
        await db.exec(change);
      } catch (e) {
        return { ok: false, error: message(e) };
      }
      if ((await transaction()) !== before) {
        return { ok: false, ended: true, error: "Please leave out BEGIN, COMMIT and ROLLBACK. The checker undoes the change by itself." };
      }
    }

    /** Runs one statement and undoes it. Null means Postgres refused. */
    const attempt = async <T,>(sql: string, params?: unknown[]): Promise<T[] | null> => {
      questions++;
      await db.exec("savepoint door");
      try {
        return (await db.query<T>(sql, params)).rows;
      } catch (e) {
        const code = (e as { code?: string }).code;
        // 42501 is "not allowed". Data errors also mean the door did not open.
        if (code && /^(42501|22|23|55|0A|P0)/.test(code)) return null;
        throw e;
      } finally {
        await db.exec("rollback to savepoint door; release savepoint door");
      }
    };

    const rels = await relations(db);
    const all: Record<string, Row[]> = {};
    for (const r of rels) {
      all[r.name] = (await db.query<{ r: Row }>(`select to_jsonb(t) as r from ${ident(r.name)} t`)).rows.map((x) => x.r);
    }
    const today = (await db.query<{ d: string }>("select current_date::text as d")).rows[0].d;
    const facts: Facts = {
      flats: all.flats ?? [],
      tenancies: all.tenancies ?? [],
      listings: all.listings ?? [],
      repair_jobs: all.repair_jobs ?? [],
      today,
    };

    const total: Record<string, number> = {};
    for (const table of WINDOW_TABLES) {
      for (const row of all[table] ?? []) {
        const w = windowOf(table, row);
        if (w) total[windowKey(w.flat, w.kind)] = (total[windowKey(w.flat, w.kind)] ?? 0) + 1;
      }
    }

    const seen = {} as Record<PersonId, Seen[]>;
    const findings: Finding[] = [];

    for (const p of PEOPLE) {
      const become = async (profile: Row) => {
        await db.exec(`reset role; set local role ${p.uid ? "authenticated" : "anon"}`);
        const claims = p.uid
          ? { sub: p.uid, role: "authenticated", app_metadata: p.office ? { role: "office" } : {}, user_metadata: profile }
          : { role: "anon" };
        await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      };

      const add = (how: How, wrong: "open" | "shut", table: string, rows: Row[], column?: string, profile?: true) => {
        // One finding per window, so it can be pointed at.
        const groups = new Map<string, Row[]>();
        for (const row of rows) {
          const w = windowOf(table, row);
          const key = w ? windowKey(w.flat, w.kind) : "";
          groups.set(key, [...(groups.get(key) ?? []), row]);
        }
        for (const [key, group] of groups) {
          const [flat, kind] = key ? key.split("/") : [null, null];
          findings.push({
            who: p.id, how, wrong, table, rows: group,
            flat: flat ? Number(flat) : null, kind: kind as Kind | null,
            ...(column ? { column } : {}), ...(profile ? { profile } : {}),
          });
        }
      };

      await become({});
      seen[p.id] = [];
      const readBefore = new Map<string, Set<string>>();

      for (const rel of rels) {
        const t = ident(rel.name);
        const rows = ((await attempt<{ r: Row }>(`select to_jsonb(t) as r from ${t} t`)) ?? []).map((x) => x.r);
        const got = new Set(rows.map((r) => JSON.stringify(r)));
        readBefore.set(rel.name, got);
        for (const row of rows) {
          const w = windowOf(rel.name, row);
          if (w && rel.name !== "tenancies") seen[p.id].push({ ...w, table: rel.name, row });
        }
        add("read", "open", rel.name, rows.filter((r) => !mayRead(p.id, rel.name, r, facts)));
        if (rel.isTable) {
          add("read", "shut", rel.name, all[rel.name].filter((r) => mayRead(p.id, rel.name, r, facts) && !got.has(JSON.stringify(r))));
        }

        if (!rel.isTable) continue;
        const { rows: rights } = await db.query<{ del: boolean; ins: boolean; cols: string[] }>(
          `select has_table_privilege($1, 'delete') as del, has_table_privilege($1, 'insert') as ins,
             array(select c from unnest($2::text[]) c where has_column_privilege($1, c, 'update')) as cols`,
          [t, rel.columns],
        );
        for (const column of rights[0].cols) {
          if (column === rel.key) continue;
          const c = ident(column);
          const changed = (await attempt<{ r: Row }>(`update ${t} t set ${c} = t.${c} returning to_jsonb(t) as r`)) ?? [];
          add("change", "open", rel.name, changed.map((x) => x.r).filter((r) => !mayChange(p.id, rel.name, column, r)), column);
        }
        if (rights[0].del) {
          add("delete", "open", rel.name, ((await attempt<{ r: Row }>(`delete from ${t} t returning to_jsonb(t) as r`)) ?? []).map((x) => x.r));
        }
        if (rights[0].ins && rel.key) {
          // Copy one existing row under a new number.
          const model = all[rel.name][0];
          if (model && typeof model[rel.key] === "number") {
            const copy = { ...model, [rel.key]: 900001 };
            const added = await attempt(`insert into ${t} select * from jsonb_populate_record(null::${t}, $1::jsonb)`, [JSON.stringify(copy)]);
            if (added) add("add", "open", rel.name, [copy]);
          }
        }
      }

      // The same person again, after writing "office" into their own profile.
      if (p.uid && !p.office) {
        await become(EDITED_PROFILE);
        for (const rel of rels) {
          const rows = ((await attempt<{ r: Row }>(`select to_jsonb(t) as r from ${ident(rel.name)} t`)) ?? []).map((x) => x.r);
          const fresh = rows.filter((r) => !readBefore.get(rel.name)!.has(JSON.stringify(r)));
          add("read", "open", rel.name, fresh.filter((r) => !mayRead(p.id, rel.name, r, facts)), undefined, true);
        }
      }
    }
    await db.exec("reset role");

    const advisories = linter ? await advise(db, linter) : [];
    return { ok: true, report: { seen, total, findings, advisories, questions, ms: performance.now() - started } };
  } catch (e) {
    return { ok: false, error: message(e) };
  } finally {
    await db.exec("rollback").catch(() => undefined);
    await db.exec("reset role").catch(() => undefined);
  }
}

/** Runs Supabase's open source linter and keeps the security part. */
async function advise(db: Db, linter: string) {
  await db.exec("select set_config('pgrst.db_schemas', 'public', true)");
  const results = await db.exec(linter);
  const rows = results.flatMap((r) => (r.rows ?? []) as Row[]);
  return rows
    .filter((r) => Array.isArray(r.categories) && r.categories.includes("SECURITY") && r.level !== "INFO")
    .map((r) => ({
      name: String(r.name),
      title: String(r.title),
      about: String((r.metadata as Row | null)?.name ?? ""),
    }));
}

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

/** Who notices this mistake, if you check as them? */
export function noticedBy(report: Report): PersonId[] {
  return PEOPLE.map((p) => p.id).filter((id) => report.findings.some((f) => f.who === id));
}
