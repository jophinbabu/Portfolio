import { money, REQUEST, WORLD, type Run } from "./lib/engine.ts";
import styles from "./plug.module.css";

export default function Outside({ run, onRaise }: { run: Run; onRaise: (quote: string) => void }) {
  const { orders, sent, quotes, closed } = run.world;
  const first = quotes[0];
  const twice = orders.length > 1;
  return (
    <section className={styles.outside} aria-labelledby="outside">
      <h2 id="outside">The outside world</h2>
      <p className={styles.sub}>It keeps running when the agent has no power.</p>

      <h3>Orders in the ERP</h3>
      {orders.length ? <ul className={styles.facts}>{orders.map((o) => <li key={o.po}><b>{o.po}</b><span>{o.supplier}</span><span>{money(o.price)}</span></li>)}</ul> : <p className={styles.none}>None yet</p>}
      {twice && <p className={styles.twice} role="status">Ordered twice. {money(orders.slice(1).reduce((s, o) => s + o.price, 0))} too much.</p>}

      <h3>Sent emails</h3>
      {sent.length ? <ul className={styles.facts}>{sent.map((m, i) => <li key={i}><b>{m.po}</b><span>{m.to}</span></li>)}</ul> : <p className={styles.none}>None yet</p>}

      <h3>Quotes</h3>
      <ul className={styles.facts}>{quotes.map((q) => <li key={q.id}><b>{q.supplier}</b><span>{q.days} days</span><span>{money(q.price)}</span></li>)}</ul>
      {!orders.length && first.price === WORLD.quotes[0].price && <button type="button" className={styles.secondary} onClick={() => onRaise(first.id)}>Make {first.supplier} raise its price</button>}

      <h3>Purchase request</h3>
      <p>{REQUEST.id} is {closed ? "closed" : "open"}</p>
    </section>
  );
}
