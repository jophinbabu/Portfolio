"use client";
import { useState } from "react";
import { SELLERS } from "./lib/types.ts";
import type { Result, Seller, Speed } from "./lib/types.ts";
import { aed, plain, reply } from "./lib/words.ts";
import type { usePython } from "./usePython.ts";
import styles from "./pay.module.css";

const ms = (n: number) => (n < 0.1 ? n.toFixed(3) : n < 10 ? n.toFixed(2) : n.toFixed(0));

export default function Why({ result, python }: { result: Result; python: ReturnType<typeof usePython> }) {
  const [seller, setSeller] = useState<Seller>("toy shop");
  const [copied, setCopied] = useState(false);
  const [speed, setSpeed] = useState<Speed | "busy" | null>(null);
  const why = result.why[seller];
  const total = why.lines.reduce((sum, line) => sum + line[7], 0);
  const answer = reply(seller, why);

  const copy = async () => {
    try { await navigator.clipboard.writeText(answer); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* the text can still be selected */ }
  };
  const measure = async () => {
    setSpeed("busy");
    setSpeed(await python.findSpeed().catch(() => null));
  };

  return (
    <section className={styles.why} aria-labelledby="why">
      <header>
        <h2 id="why">Why did I get this amount?</h2>
        <p>That is what a seller asks after payday. The careful job keeps every line behind a payout, so the answer is one question to the database. These lines follow the trouble you picked above.</p>
        <div className={styles.pick} role="group" aria-label="Seller">
          {SELLERS.map((s) => <button key={s} type="button" aria-pressed={s === seller} onClick={() => setSeller(s)}>{s}</button>)}
        </div>
      </header>
      <div className={styles.receipt}>
        <h3>{seller}</h3>
        <div className={styles.scroll} tabIndex={0} role="region" aria-label={`Lines behind the payout of the ${seller}`}>
          <table>
            <thead><tr><th scope="col">Order</th><th scope="col">Price</th><th scope="col">Fee</th><th scope="col">Delivery</th><th scope="col">VAT</th><th scope="col">You get</th></tr></thead>
            <tbody>
              {why.lines.map(([order, kind, item, price, fee, delivery, vat, amount]) => (
                <tr key={order + kind} data-back={kind === "return"}>
                  <th scope="row">{item}<small>{order}{kind === "return" ? ", came back" : ""}</small></th>
                  <td data-name="price">{plain(price)}</td><td data-name="fee">{plain(-fee)}</td><td data-name="delivery">{delivery ? plain(-delivery) : "0.00"}</td><td data-name="VAT">{plain(-vat)}</td><td>{plain(amount)}</td>
                </tr>
              ))}
              {why.held.map(([order, reason]) => <tr key={order} data-held="true"><th scope="row">On hold<small>{order}</small></th><td colSpan={5}>{reason}</td></tr>)}
            </tbody>
            <tfoot><tr><th scope="row" colSpan={5}>Payout</th><td>{aed(total)}</td></tr></tfoot>
          </table>
        </div>
      </div>
      <div className={styles.answer}>
        <h3>An answer support can send</h3>
        <blockquote>{answer.split("\n\n").map((p) => <p key={p}>{p}</p>)}</blockquote>
        <button type="button" className={styles.solid} onClick={copy}>{copied ? "Copied" : "Copy the answer"}</button>
        <div className={styles.speed}>
          <p>Will it stay fast with a lot of orders? Your own browser can fill a table with 200,000 lines and find one payout in it.</p>
          <button type="button" className={styles.outline} disabled={python.state.phase !== "ready" || speed === "busy"} onClick={measure}>{speed === "busy" ? "Measuring" : "Measure it here"}</button>
          {speed && speed !== "busy" && (
            <p role="status"><b>{ms(speed.fast)} ms</b> with the index, <b>{ms(speed.slow)} ms</b> without it, for the same {speed.found} lines.</p>
          )}
        </div>
      </div>
    </section>
  );
}
