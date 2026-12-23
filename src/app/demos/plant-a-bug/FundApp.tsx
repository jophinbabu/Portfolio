"use client";

import { useReducer } from "react";
import { aed, CLIENTS, dayName, FUNDS, quote, reduce, rows, START, timeName, type Bug } from "./lib/fund.ts";
import styles from "./bug.module.css";

/** The app under test. It knows nothing about the robot. */
export default function FundApp({ bug, now }: { bug: Bug; now: number }) {
  const [state, act] = useReducer(reduce, START);
  const { cash } = quote(state, now, bug);
  return (
    <form className={styles.app} onSubmit={(e) => e.preventDefault()} noValidate>
      <div className={styles.appHead}><h3>Buy a fund</h3><span data-clock>{dayName(now)}, {timeName(now)}</span></div>
      <label>Client
        <select value={state.client} onChange={(e) => act({ do: "client", value: e.target.value })}>{CLIENTS.map((c) => <option key={c.id} value={c.id}>{c.name}, up to risk {c.maxRisk}</option>)}</select>
      </label>
      <label>Fund
        <select value={state.fund} onChange={(e) => act({ do: "fund", value: e.target.value })}>{FUNDS.map((f) => <option key={f.id} value={f.id}>{f.name}, risk {f.risk}, {aed(f.price)}</option>)}</select>
      </label>
      <label>Amount in AED
        <input inputMode="decimal" autoComplete="off" value={state.amount} onChange={(e) => act({ do: "amount", value: e.target.value })} />
      </label>
      <p className={styles.cash}>Cash {aed(cash)}</p>
      <dl>{Object.entries(rows(state, now, bug)).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <button type="button" onClick={() => act({ do: "buy", now, bug })}>Buy</button>
      <p role="status" data-ok={state.message?.ok}>{state.message?.text ?? ""}</p>
    </form>
  );
}
