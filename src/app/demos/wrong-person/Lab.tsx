"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { FLATS, KINDS, PEOPLE, called, person } from "./lib/house.ts";
import type { PersonId } from "./lib/house.ts";
import { noticedBy } from "./lib/engine.ts";
import { CHANGES, TWELVE, bestPairs, caught } from "./lib/mistakes.ts";
import { paintMural } from "./lib/murals.ts";
import { compare, list, trouble, windowText, windowsFor } from "./lib/words.ts";
import { useAnswers } from "./useAnswers.ts";
import Building from "./Building";
import Flat from "./Flat";
import styles from "./person.module.css";

const PIECE: Record<PersonId, { x: number; y: number; w: number; h: number }> = {
  nobody: { x: 0, y: 0.55, w: 6, h: 6.4 }, lena: { x: 0.2, y: 0.1, w: 5.6, h: 6 }, priya: { x: 1.4, y: 0.4, w: 3.2, h: 3.4 },
  daniel: { x: 0.6, y: 0.4, w: 2.7, h: 2.9 }, sara: { x: 0.2, y: 0.3, w: 2.6, h: 2.8 }, imran: { x: 1, y: 1, w: 3, h: 3.2 }, amira: { x: 0, y: 0, w: 1.7, h: 1.8 },
};
const IDS = PEOPLE.map((p) => p.id);
const number = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function Mark({ ok }: { ok: boolean }) {
  return (
    <svg className={styles.mark} data-ok={ok} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="11" />{ok ? <path d="M7 12.5l3.4 3.4L17 8.8" /> : <path d="M8 8l8 8M16 8l-8 8" />}
    </svg>
  );
}

/** `open` is the version on the homepage, which is not written for one company. */
export default function Lab({ open = false }: { open?: boolean }) {
  const { status, start, ask, get, own } = useAnswers();
  const [who, setWho] = useState<PersonId>("nobody");
  const [key, setKey] = useState("none");
  const [pick, setPick] = useState<number | null>(null);
  const [team, setTeam] = useState<PersonId[]>(["lena", "priya"]);
  const [prints, setPrints] = useState<Partial<Record<PersonId, { swatch: string; full: string }>>>({});
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sql, setSql] = useState<Record<string, string>>({});
  const result = useRef<HTMLDivElement>(null);

  const id = key.replace(/\.fix$/, "");
  const fixed = key.endsWith(".fix");
  const change = CHANGES.find((c) => c.id === id);
  const small = change ? undefined : TWELVE.find((m) => m.id === id);
  const { report, live } = useMemo(() => get(key), [get, key]);
  const windows = useMemo(() => windowsFor(report, who), [report, who]);
  const flagged = useMemo(() => noticedBy(report), [report]);
  const noticed = useMemo(() => Object.fromEntries(TWELVE.map((m) => [m.id, noticedBy(get(m.id).report)])), [get]);
  const best = useMemo(() => bestPairs(noticed, IDS), [noticed]);
  const found = caught(noticed, team);

  // The window in the caption: the one you chose, or the most telling one.
  const chosen = pick ?? (() => {
    const wrong = windows.findIndex((w) => w.wrong && w.extra > 0);
    if (wrong >= 0) return wrong;
    const any = windows.findIndex((w) => w.wrong);
    return any >= 0 ? any : windows.findIndex((w) => w.seen > 0);
  })();
  const w = chosen >= 0 ? windows[chosen] : null;
  const flat = FLATS[Math.floor(Math.max(0, chosen) / 6)], kind = KINDS[Math.max(0, chosen) % 6];

  useEffect(() => {
    // Paint the fabrics one by one, so the page stays quick.
    let i = 0, t = 0;
    const paint = () => {
      const p = IDS[i++];
      if (!p) return;
      const swatch = paintMural(p, p === "nobody" || p === "lena" ? 30 : 60, PIECE[p]).toDataURL();
      const full = paintMural(p, 40).toDataURL();
      setPrints((s) => ({ ...s, [p]: { swatch, full } }));
      t = window.setTimeout(paint, 30);
    };
    t = window.setTimeout(paint, 30);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => { if (key !== "own") void ask(key); }, [ask, key]);
  useEffect(() => {
    if (status.phase !== "live") return;
    // The other questions follow quietly.
    const t = window.setTimeout(async () => { for (const m of TWELVE) await ask(m.id); }, 1200);
    return () => clearTimeout(t);
  }, [status.phase, ask]);
  useEffect(() => {
    if (!change || sql[change.id]) return;
    let on = true;
    Promise.all([change.id, `${change.id}.fix`].map((f) => fetch(`/demos/wrong-person/changes/${f}.sql`).then((r) => r.text())))
      .then(([a, b]) => { if (on) setSql((s) => ({ ...s, [change.id]: a, [`${change.id}.fix`]: b })); })
      .catch(() => undefined);
    return () => { on = false; };
  }, [change, sql]);

  const see = (p: PersonId) => { setWho(p); setPick(null); };
  const choose = (next: string, person?: PersonId) => {
    setKey(next); setPick(null); setDraft(null); setError("");
    const first = person ?? noticedBy(get(next).report)[0];
    if (first) setWho(first);
  };
  const run = async () => {
    if (draft === null) return;
    setBusy(true); setError("");
    const o = await own(draft);
    setBusy(false);
    if (!o.ok) { setError(o.error); return; }
    setKey("own"); setPick(null);
    const first = noticedBy(o.report)[0];
    if (first) setWho(first);
  };

  const pairTrouble = (["lena", "priya"] as const).map((p) => [p, trouble(report, p, true)] as const).filter(([, t]) => t);
  const lead = change && flagged.includes(change.show) ? change.show : flagged[0];
  const lines = change && sql[change.id] ? (fixed ? compare(sql[change.id], sql[`${change.id}.fix`]) : sql[change.id].trimEnd().split("\n").map((text) => ({ text, mark: "" as const }))) : [];

  return (
    <div className={styles.lab}>
      <header className={styles.intro}>
        <h1>Log in as the wrong person</h1>
        <p>This building is a real database, and it runs in your browser. Each floor is a flat. Each window is one kind of record. Pick a person, and a blind opens only as far as the database lets that person look.</p>
        <div className={styles.people} role="group" aria-label="Who is logged in">
          {PEOPLE.map((p) => (
            <button key={p.id} type="button" aria-pressed={who === p.id} onClick={() => see(p.id)}>
              <span className={styles.swatch} style={{ backgroundImage: prints[p.id] ? `url(${prints[p.id]!.swatch})` : undefined }}>
                {flagged.includes(p.id) && <em aria-hidden>!</em>}
              </span>
              <strong>{p.name}</strong>
              <small>{p.job}{flagged.includes(p.id) && <span className={styles.hidden}>, sees too much</span>}</small>
            </button>
          ))}
        </div>
        <p className={styles.may} aria-live="polite">{person(who).may}</p>
      </header>

      <div className={styles.side}>
        <p className={styles.status}>
          {status.phase === "live" && <><i data-on aria-hidden />{live ? <>Postgres {status.version} in this tab answered {report.questions} questions in {Math.round(report.ms)} ms.</> : <>Postgres {status.version} is running in this tab.</>}</>}
          {status.phase === "loading" && <><i aria-hidden />Saved answers for now. Postgres is on its way{status.of ? `, ${(status.done / 1e6).toFixed(1)} of ${(status.of / 1e6).toFixed(1)} MB` : ""}.</>}
          {status.phase === "saved" && <><i aria-hidden />Saved answers. <button type="button" onClick={start}>Start Postgres in this tab, 6 MB</button></>}
          {status.phase === "failed" && <><i aria-hidden />Saved answers. Postgres could not start here, because {status.error}.</>}
        </p>
        <Building who={who} windows={windows} chosen={chosen} choose={setPick} print={prints[who]?.full ?? ""} />
        <div className={styles.caption} aria-live="polite">
          {w ? (
            <>
              <p data-wrong={w.wrong || undefined}><strong>Flat {flat}, {kind.name.toLowerCase()}.</strong> {windowText(who, flat, kind.id, w)}</p>
              {w.rows.length > 0 && <ul>{w.rows.slice(0, 3).map((r, i) => <li key={i} data-bad={r.bad || undefined}>{r.text}</li>)}{w.rows.length > 3 && <li>and {w.rows.length - 3} more</li>}</ul>}
            </>
          ) : <p><strong>All 48 blinds are shut.</strong> Postgres answers a stranger with &quot;permission denied&quot;.</p>}
        </div>
      </div>

      <section className={styles.changes} aria-labelledby="changes">
        <h2 id="changes">Six small changes</h2>
        <p>Each one does what was asked for. Each one also opens a blind that should stay shut. Pick one and see who finds it.</p>
        <div className={styles.asks} role="group" aria-label="Choose a change">
          {CHANGES.map((c) => (
            <button key={c.id} type="button" aria-pressed={id === c.id} onClick={() => { choose(c.id, c.show); if (matchMedia("(max-width: 979px)").matches) setTimeout(() => result.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 60); }}>{c.ask}</button>
          ))}
        </div>

        <div ref={result} className={styles.result} hidden={!change}>
          {change && (
            <>
              <div className={styles.story}>
                <p>{fixed ? change.fix : change.story}</p>
                <Flat small windows={windows} print={prints[who]?.full ?? ""} />
              </div>
              <ol className={styles.gates}>
                <li><Mark ok={!pairTrouble.length} /><div><strong>Checked as the owner and the tenant</strong>{pairTrouble.length ? pairTrouble.map(([p, t]) => `${person(p).name} ${t}`).join(". ") + "." : fixed ? "Both see what they should." : "Both see what they should. It looks finished."}</div></li>
                <li><Mark ok={!report.advisories.length} /><div><strong>Supabase&apos;s security linter</strong>{report.advisories.length ? `Warns: ${list([...new Set(report.advisories.map((a) => a.title))])}.` : fixed ? "No security warnings." : "No security warnings. It cannot know your house rules."}</div></li>
                <li><Mark ok={!flagged.length} /><div><strong>Checked as all seven</strong>{flagged.length ? <>{called(lead, true)} {trouble(report, lead)}.{flagged.length > 1 && ` ${flagged.length === 2 ? "One more person" : `${cap(number[flagged.length - 1])} more people`} can do too much.`}</> : "Everyone sees exactly what they should."}</div></li>
              </ol>
              <div className={styles.fixrow}>
                {fixed
                  ? <button type="button" className={styles.main} onClick={() => choose(change.id, change.show)}>Put the mistake back</button>
                  : <button type="button" className={styles.main} onClick={() => { setKey(`${change.id}.fix`); setPick(chosen); setDraft(null); }}>Fix it</button>}
                <button type="button" onClick={() => { setDraft(draft === null ? (sql[key] ?? "") : null); setError(""); }} aria-expanded={draft !== null}>{draft === null ? "Edit the SQL" : "Close the editor"}</button>
                {fixed && <span role="status">Checked again. Every blind is right.</span>}
              </div>
            </>
          )}
        </div>
        {change && draft === null && (
          <pre className={styles.sql} tabIndex={0} aria-label="The SQL of this change"><code>{lines.map((l, i) => <span key={i} data-mark={l.mark || undefined}>{l.text || " "}{"\n"}</span>)}</code></pre>
        )}
        {draft !== null && (
          <div className={styles.editor}>
            <label htmlFor="draft">Write any change you like. It runs in your tab and is undone afterwards.</label>
            <textarea id="draft" value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} rows={Math.min(22, Math.max(8, draft.split("\n").length + 1))} />
            <div className={styles.fixrow}>
              <button type="button" className={styles.main} disabled={status.phase !== "live" || busy} onClick={run}>{busy ? "Checking" : "Check as all seven"}</button>
              {status.phase !== "live" && <span>This needs the live Postgres.</span>}
              {key === "own" && !error && !busy && <span role="status">{flagged.length ? `${cap(list(flagged.map((p) => called(p))))} ${flagged.length === 1 ? "has" : "have"} the wrong view now.` : "Every blind is right."}</span>}
            </div>
            {error && <p className={styles.error} role="alert">{/^(This took|Please leave)/.test(error) ? error : `Postgres says: ${error}`}</p>}
          </div>
        )}
      </section>

      <section className={styles.team} aria-labelledby="team">
        <h2 id="team">Which two would you check?</h2>
        <p>{open ? "Checking every change as two people is a good start. But which two?" : "Your job page says that every change is checked as at least two roles. Good rule."} Here are twelve ways to get one access rule wrong. Choose who you log in as.</p>
        <div className={styles.pickers} role="group" aria-label="Check as these people">
          {PEOPLE.map((p) => (
            <button key={p.id} type="button" aria-pressed={team.includes(p.id)} onClick={() => setTeam((t) => (t.includes(p.id) ? t.filter((x) => x !== p.id) : [...t, p.id]))}>
              <span className={styles.swatch} style={{ backgroundImage: prints[p.id] ? `url(${prints[p.id]!.swatch})` : undefined }} />
              {p.name}
            </button>
          ))}
        </div>
        <p className={styles.score} aria-live="polite"><b>{found} of 12</b> found {team.length ? `when you check as ${list(IDS.filter((p) => team.includes(p)).map((p) => called(p)))}` : "when nobody checks"}</p>
        <ul className={styles.twelve}>
          {TWELVE.map((m) => {
            const by = noticed[m.id].filter((p) => team.includes(p));
            return (
              <li key={m.id}>
                <button type="button" data-found={by.length > 0 || undefined} aria-pressed={id === m.id} onClick={() => choose(m.id, by[0])}>
                  <span>{m.what}</span>
                  <small>{by.length ? `${list(by.slice(0, 2).map((p) => person(p).name))}${by.length > 2 ? ` and ${by.length - 2} more` : ""}` : "missed"}</small>
                </button>
              </li>
            );
          })}
        </ul>
        {small && <p className={styles.note}>The building now shows: {small.what.toLowerCase()}. <button type="button" onClick={() => choose("none", who)}>Undo</button></p>}
        <p>
          In this building the owner and the tenant find {number[caught(noticed, ["lena", "priya"])]}. The best two are {best.pairs.map((p) => p.map((x) => person(x).name).join(" and ")).join(", or ")}, with {number[best.top]}. The obvious pair is not the best pair.
          {" "}<button type="button" className={styles.link} onClick={() => setTeam([...best.pairs[0]])}>Try the best two</button>
        </p>
      </section>
    </div>
  );
}
