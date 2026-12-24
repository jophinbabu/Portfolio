#!/usr/bin/env node
/*
  who-can-see.mjs
  Logs in to your own migrations as every kind of user and writes down what
  each of them can read, change and delete. Commit the result. From then on a
  pull request that changes anybody's view fails until a person has looked.

    npm install --save-dev @electric-sql/pglite
    node who-can-see.mjs --write     write access.lock once and commit it
    node who-can-see.mjs             in CI: compare, exit 1 if anything changed

  It needs people.json next to it. "sub" is the user id in your seed file:

    {
      "not logged in": null,
      "Priya, tenant": { "sub": "00000000-0000-4000-8000-000000000002" },
      "Amira, office": { "sub": "00000000-0000-4000-8000-000000000006",
                         "app_metadata": { "role": "office" } },
      "Daniel, edited profile": { "sub": "00000000-0000-4000-8000-000000000003",
                                  "user_metadata": { "role": "office" } }
    }

  The last one is worth having: users can write their own user_metadata.
  A table without rows in your seed cannot be checked, so it is reported.

  Options: --migrations supabase/migrations  --seed supabase/seed.sql
           --people people.json  --lock access.lock  --schema public

  It uses PGlite, a Postgres that runs inside Node, so it never touches a real
  database. Migrations that need Supabase extensions such as pg_cron or
  pg_net will not load here. It checks reading, changing and deleting. It does
  not check inserts, storage buckets or functions you call by name.

  Made by Jophin Babu, https://jophinbabu.in. MIT License.
*/
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const option = (name, otherwise) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : otherwise;
};
const MIGRATIONS = option("migrations", "supabase/migrations");
const SEED = option("seed", "supabase/seed.sql");
const PEOPLE = option("people", "people.json");
const LOCK = option("lock", "access.lock");
const SCHEMA = option("schema", "public");

/** What a Supabase project has before your first migration. */
const SUPABASE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_app_meta_data jsonb default '{}', raw_user_meta_data jsonb default '{}');
  create function auth.jwt() returns jsonb language sql stable
    as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  grant execute on all functions in schema auth to anon, authenticated, service_role;`;

const fail = (text) => { console.error(text); process.exit(2); };
for (const [path, what] of [[MIGRATIONS, "migrations folder"], [PEOPLE, "list of people"]]) {
  if (!existsSync(path)) fail(`who-can-see: no ${what} at ${path}`);
}

let PGlite;
try {
  const found = createRequire(resolve("package.json")).resolve("@electric-sql/pglite").replace(/index\.cjs$/, "index.js");
  ({ PGlite } = await import(pathToFileURL(found).href));
} catch {
  fail("who-can-see: run  npm install --save-dev @electric-sql/pglite  first");
}

const db = new PGlite();
await db.exec(SUPABASE);
const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort().map((f) => join(MIGRATIONS, f));
if (existsSync(SEED)) files.push(SEED);
for (const file of files) {
  await db.exec(readFileSync(file, "utf8")).catch((e) => fail(`who-can-see: ${file} did not load. Postgres says: ${e.message}`));
}

const id = (s) => `"${s.replaceAll('"', '""')}"`;
const { rows: tables } = await db.query(`
  select c.relname as name, c.relkind in ('r','p') as writable,
    (select a.attname from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
      where i.indrelid = c.oid and i.indisprimary) as key,
    array(select a.attname::text from pg_attribute a where a.attrelid = c.oid and a.attnum > 0
      and not a.attisdropped and a.attgenerated = '' order by a.attnum) as columns
  from pg_class c where c.relnamespace = $1::regnamespace and c.relkind in ('r','p','v','m') order by c.relname`, [SCHEMA]);

/** Runs one statement and takes it back. Null means "not allowed". */
async function attempt(sql) {
  await db.exec("savepoint s");
  try { return (await db.query(sql)).rows; }
  catch (e) { if (/^(42501|22|23|55|0A|P0)/.test(e.code ?? "")) return null; throw e; }
  finally { await db.exec("rollback to savepoint s; release savepoint s"); }
}

const sum = (rows) => createHash("sha256").update(rows.map((r) => r.r).sort().join("\n")).digest("hex").slice(0, 8);
const found = new Map();
for (const t of tables) {
  const { rows } = await db.query(`select 1 from ${id(SCHEMA)}.${id(t.name)} limit 1`);
  if (!rows.length) found.set(`${t.name}\tempty\t-`, "0\t-");
}
for (const [name, login] of Object.entries(JSON.parse(readFileSync(PEOPLE, "utf8")))) {
  await db.exec(`begin; set local role ${login ? "authenticated" : "anon"}`);
  await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: login ? "authenticated" : "anon", ...login })]);
  for (const t of tables) {
    const full = `${id(SCHEMA)}.${id(t.name)}`;
    // Read the row that is identified by its key, so a new column alone is not a change.
    const mark = t.key ? `t.${id(t.key)}::text` : "to_jsonb(t)::text";
    const note = (what, rows) => { if (rows?.length) found.set(`${t.name}\t${what}\t${name}`, `${rows.length}\t${sum(rows)}`); };
    note("read", await attempt(`select ${mark} as r from ${full} t`));
    if (!t.writable) continue;
    for (const c of t.columns) {
      if (c !== t.key) note(`change ${c}`, await attempt(`update ${full} t set ${id(c)} = t.${id(c)} returning ${mark} as r`));
    }
    note("delete", await attempt(`delete from ${full} t returning ${mark} as r`));
  }
  await db.exec("rollback");
}
await db.close();

const head = "# Who can do what. Written by who-can-see.mjs. Columns: table, action, person, rows, checksum.\n";
const lines = [...found].map(([k, v]) => `${k}\t${v}`).sort();
if (process.argv.includes("--write")) {
  writeFileSync(LOCK, `${head}${lines.join("\n")}\n`);
  console.log(`who-can-see: wrote ${LOCK} with ${lines.length} lines. Read it once, then commit it.`);
  process.exit(0);
}
if (!existsSync(LOCK)) fail(`who-can-see: no ${LOCK} yet. Run it once with --write.`);

const before = new Map(readFileSync(LOCK, "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => {
  const [table, what, name, count, check] = l.trim().split("\t");
  return [`${table}\t${what}\t${name}`, `${count}\t${check}`];
}));
const news = [];
for (const k of [...new Set([...before.keys(), ...found.keys()])].sort()) {
  const [was, now] = [before.get(k), found.get(k)];
  if (was === now) continue;
  const [table, what, name] = k.split("\t");
  if (what === "empty") {
    news.push(now ? `UNCHECKED  ${table} has no rows in your seed, so nobody could be checked. Add one.` : `CHECKED  ${table} has rows now`);
    continue;
  }
  const rows = (v) => Number((v ?? "0").split("\t")[0]);
  const verb = what.startsWith("change ") ? `change ${table}.${what.slice(7)}` : `${what} ${table}`;
  news.push(`${rows(now) >= rows(was) ? "OPENED" : "CLOSED"}  ${name} can ${verb}: ${rows(was)} rows before, ${rows(now)} now${rows(was) === rows(now) ? ", but other ones" : ""}`);
}
if (!news.length) { console.log(`who-can-see: nobody's view changed. ${lines.length} lines checked.`); process.exit(0); }
console.error(`who-can-see: ${news.length} ${news.length === 1 ? "thing" : "things"} changed\n\n${news.map((n) => `  ${n}`).join("\n")}\n\nIf this is what you wanted, run it with --write and commit ${LOCK}.`);
process.exit(1);
