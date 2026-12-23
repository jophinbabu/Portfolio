"use client";

import type { Terms } from "./lib/fee.ts";
import styles from "./clock.module.css";

export default function TermsBar({ terms, onChange }: { terms: Terms; onChange: (t: Terms) => void }) {
  const third = terms.weeks / 3;
  const setRefund = (i: number, value: number) => onChange({ ...terms, refund: terms.refund.map((r, n) => (n === i ? value : r)) as Terms["refund"] });
  return (
    <fieldset className={styles.terms}>
      <legend>Your terms</legend>
      <label>Client pays within
        <select value={terms.payDays} onChange={(e) => onChange({ ...terms, payDays: Number(e.target.value) })}>{[7, 14, 30].map((d) => <option key={d} value={d}>{d} days</option>)}</select>
      </label>
      <label>Guarantee
        <select value={terms.weeks} onChange={(e) => onChange({ ...terms, weeks: Number(e.target.value) })}>{[6, 12, 24].map((w) => <option key={w} value={w}>{w} weeks</option>)}</select>
      </label>
      {terms.refund.map((r, i) => (
        <label key={i}>Refund, weeks {i * third + 1} to {(i + 1) * third}
          <select value={r} onChange={(e) => setRefund(i, Number(e.target.value))}>{[0, 10, 25, 50, 75, 100].map((x) => <option key={x} value={x}>{x}%</option>)}</select>
        </label>
      ))}
      <label className={styles.tick}><input type="checkbox" checked={terms.onTimeOnly} onChange={(e) => onChange({ ...terms, onTimeOnly: e.target.checked })} />No refund if the client paid late</label>
    </fieldset>
  );
}
