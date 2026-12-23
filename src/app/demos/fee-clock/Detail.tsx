"use client";

import { useState } from "react";
import { entries, toCsv } from "./lib/books.ts";
import { aed, day, dueDay, gross, guaranteeEnd, isLate, iso, long, refundPercent, settled, short, vat, type Day, type Placement, type Terms } from "./lib/fee.ts";
import { TO } from "./lib/sample.ts";
import styles from "./clock.module.css";

interface Props { person: Placement; placements: Placement[]; terms: Terms; on: Day; onLeft: (d: Day | undefined) => void; onAdd: (p: Placement) => void }

export default function Detail({ person: p, placements, terms, on, onLeft, onAdd }: Props) {
  const [leaving, setLeaving] = useState(iso(Math.max(on, p.start)));
  const when = p.left ?? (leaving ? day(leaving) : p.start);
  const list = entries(p, terms, on);
  const paidDay = settled(p, Infinity) >= gross(p) ? Math.max(...p.payments.map((x) => x.day)) : null;

  const download = () => {
    const label = (id: string) => { const x = placements.find((q) => q.id === id)!; return `${x.role}, ${x.client}`; };
    const url = URL.createObjectURL(new Blob([toCsv(placements.flatMap((x) => entries(x, terms, on)), label, iso)], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee-books-${iso(on)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className={styles.sheet} aria-labelledby="detail">
      <h2 id="detail">{p.role} at {p.client}</h2>
      <p className={styles.facts}>
        Started {long(p.start)}. Invoice INV-{p.number} for {aed(gross(p))} with VAT, due {short(dueDay(p, terms))}, {paidDay ? `paid ${short(paidDay)}` : p.payments.length ? "partly paid" : "not paid yet"}. Guarantee until {long(guaranteeEnd(p, terms) - 1)}.
      </p>

      <div className={styles.leave}>
        <h3>What if the candidate leaves?</h3>
        {p.left === undefined && <label>Last day <input type="date" value={leaving} min={iso(p.start)} max={iso(TO)} onChange={(e) => setLeaving(e.target.value)} /></label>}
        <p>{outcome(p, terms, when)}</p>
        {p.left === undefined
          ? <button type="button" className={styles.secondary} disabled={!leaving || when < p.start || when > TO} onClick={() => onLeft(when)}>Record that they left</button>
          : <button type="button" className={styles.secondary} onClick={() => onLeft(undefined)}>They did not leave after all</button>}
      </div>

      <h3>The books up to {long(on)}</h3>
      {list.length ? (
        <table className={styles.books}>
          <thead><tr><th scope="col">Account</th><th scope="col">Debit</th><th scope="col">Credit</th></tr></thead>
          {list.map((e, i) => (
            <tbody key={i}>
              <tr><th scope="rowgroup" colSpan={3}>{short(e.day)}, {e.text}</th></tr>
              {e.lines.map((l) => <tr key={l.account}><td>{l.account}</td><td>{l.amount > 0 && amount(l.amount)}</td><td>{l.amount < 0 && amount(-l.amount)}</td></tr>)}
            </tbody>
          ))}
          <tfoot><tr><td>Both sides agree</td><td>{amount(side(list, 1))}</td><td>{amount(side(list, -1))}</td></tr></tfoot>
        </table>
      ) : <p>Nothing yet. The invoice goes out on {long(p.start)}.</p>}
      <button type="button" className={styles.secondary} onClick={download}>Download all entries (CSV)</button>

      <details className={styles.add}>
        <summary>Add a placement</summary>
        <form onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const get = (k: string) => String(f.get(k)).trim();
          const number = Math.max(...placements.map((x) => x.number)) + 1;
          onAdd({ id: `n${number}`, number, role: get("role"), client: get("client"), start: day(get("start")), fee: Math.round(Number(get("salary")) * 12 * Number(get("percent"))), payments: [] });
        }}>
          <label>Role <input name="role" required maxLength={40} /></label>
          <label>Client <input name="client" required maxLength={40} /></label>
          <label>Start date <input name="start" type="date" required min="2026-09-01" max="2027-04-29" /></label>
          <label>Monthly salary, AED <input name="salary" type="number" required min={1000} max={500000} step={100} /></label>
          <label>Fee, % of a year&apos;s salary <input name="percent" type="number" required min={1} max={40} defaultValue={20} /></label>
          <button type="submit" className={styles.primary}>Add it</button>
        </form>
      </details>
    </section>
  );
}

const amount = (f: number) => (f / 100).toLocaleString("en-US", { minimumFractionDigits: 2 });
const side = (list: ReturnType<typeof entries>, sign: 1 | -1) => list.flatMap((e) => e.lines).reduce((s, l) => s + Math.max(0, l.amount * sign), 0);

function outcome(p: Placement, t: Terms, when: Day): string {
  const percent = refundPercent(p, t, when);
  const back = Math.round((p.fee * percent) / 100);
  const lead = `If they leave on ${long(when)}, `;
  const said = p.left === undefined ? lead : `They left on ${long(when)}. `;
  const s = (text: string) => said + (p.left === undefined ? text : text.charAt(0).toUpperCase() + text.slice(1));
  if (when >= guaranteeEnd(p, t)) return s("the guarantee is over. Nothing goes back.");
  if (t.onTimeOnly && isLate(p, t, when)) return s(`nothing goes back, because the invoice was not paid by ${short(dueDay(p, t))}.`);
  if (!percent) return s("nothing goes back under these terms.");
  const paid = settled(p, when) > 0;
  return s(`${percent}% ${paid ? "goes back" : "comes off the invoice"}: ${aed(back)} plus ${aed(vat(back))} VAT. You keep ${aed(p.fee - back)}.`);
}
