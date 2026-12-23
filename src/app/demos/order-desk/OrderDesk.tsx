"use client";

import { Minus, Plus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { PRODUCTS, byId } from "./lib/catalogue.ts";
import { formatDay } from "./lib/context.ts";
import { cartonsFor, readOrder, type Order, type OrderLine } from "./lib/parse.ts";
import { money, toCsv, totals, writeReply } from "./lib/reply.ts";
import { SAMPLES } from "./lib/samples.ts";
import styles from "./desk.module.css";

interface Fix { productId?: string; cartons?: number; removed?: boolean }
type Row = OrderLine & { id: string };

/** Corrections belong to the customer's words, so they survive edits elsewhere in the message. */
function applyFixes(order: Order, fixes: Record<string, Fix>): Omit<Order, "lines"> & { lines: Row[] } {
  const seen = new Map<string, number>();
  const lines: Row[] = [];
  for (const l of order.lines) {
    const words = l.source.text.toLowerCase();
    const n = seen.get(words) ?? 0;
    seen.set(words, n + 1);
    const id = `${words}#${n}`;
    const fix = fixes[id];
    if (fix?.removed) continue;
    let row: Row = { ...l, id };
    if (fix?.productId) row = { ...row, status: "matched", productId: fix.productId, options: [], ...cartonsFor(l.source.text, fix.productId) };
    if (fix?.cartons) row = { ...row, cartons: fix.cartons, note: "" };
    lines.push(row);
  }
  return { ...order, lines };
}

const never = () => () => {};
let opened: Date | null = null;
const openedAt = () => (opened ??= new Date());

export default function OrderDesk() {
  // The delivery day depends on the clock, so it is only worked out in the browser.
  const now = useSyncExternalStore(never, openedAt, () => null);
  return now ? <Desk now={now} /> : <div className={styles.desk} style={{ minHeight: "42rem" }} />;
}

function Desk({ now }: { now: Date }) {
  const [text, setText] = useState(SAMPLES[0].text);
  const [fixes, setFixes] = useState<Record<string, Fix>>({});
  const [active, setActive] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  const order = useMemo(() => applyFixes(readOrder(text, now), fixes), [text, now, fixes]);
  const sum = totals(order);
  const open = order.lines.filter((l) => l.status !== "matched").length;
  const reply = useMemo(() => writeReply(order), [order]);

  const fix = (id: string, change: Fix) => setFixes((f) => ({ ...f, [id]: { ...f[id], ...change } }));
  const load = (value: string) => { setText(value); setFixes({}); setActive(null); };
  const followCaret = () => {
    const at = box.current?.selectionStart ?? -1;
    setActive(order.lines.find((l) => at >= l.source.start && at <= l.source.end)?.id ?? null);
  };

  return (
    <div className={styles.desk} data-clarity-mask="true">
      <section className={styles.message} aria-labelledby="message-title">
        <h2 id="message-title">Customer message</h2>
        <div className={styles.samples} role="group" aria-label="Sample messages">
          {SAMPLES.map((s) => (
            <button key={s.name} type="button" aria-pressed={text === s.text} onClick={() => load(s.text)}>{s.name}</button>
          ))}
          <button type="button" onClick={() => { load(""); box.current?.focus(); }}>Write your own</button>
        </div>
        <div className={styles.bubble}>
          <Marked text={text} order={order} active={active} />
          <textarea
            ref={box}
            aria-label="Order message"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onSelect={followCaret}
            onBlur={() => setActive(null)}
            placeholder={"Paste or type an order, for example:\n4 ctn chicken wings\n20 kg mixed vegetables\ndeliver Friday, Deira"}
            spellCheck={false}
          />
        </div>
        <ul className={styles.key} aria-label="Highlight colours">
          <li><i data-kind="matched" />Clear</li>
          <li><i data-kind="choose" />To check</li>
          <li><i data-kind="context" />Who, where, when</li>
        </ul>
      </section>

      <section className={styles.draft} aria-labelledby="draft-title">
        <div className={styles.draftHead}>
          <h2 id="draft-title">{order.business || order.person || "Draft order"}</h2>
          <p>
            {formatDay(order.delivery.day)}{order.delivery.time && `, ${order.delivery.time}`}
            {order.place && <>, to {[order.place.area, order.place.emirate].filter(Boolean).join(", ")}</>}
          </p>
          {order.lines.length > 0 && order.delivery.note && <p className={styles.hint}>{order.delivery.note}</p>}
          {order.lines.length > 0 && sum.rule?.weekly && <p className={styles.hint}>{sum.rule.emirate} gets one or two deliveries a week. Confirm the day.</p>}
          {order.lines.length > 0 && !order.place && <p className={styles.hint}>No area in the message. The reply asks for it.</p>}
        </div>

        {order.lines.length === 0 ? (
          <p className={styles.empty}>No items yet. Paste an order, or pick a sample message.</p>
        ) : (
          <ul className={styles.lines}>
            {order.lines.map((l) => (
              <Line key={l.id} line={l} active={active === l.id} onActive={(on) => setActive(on ? l.id : null)} onFix={(c) => fix(l.id, c)} />
            ))}
          </ul>
        )}

        {sum.goods > 0 && (
          <div className={styles.sum}>
            <dl>
              <div><dt>Goods</dt><dd>{money(sum.goods)}</dd></div>
              <div><dt>Delivery</dt><dd>{!order.place ? "Area needed" : sum.fee ? money(sum.fee) : "Free"}</dd></div>
              <div><dt>VAT 5%</dt><dd>{money(sum.vat)}</dd></div>
              <div className={styles.total}><dt>{open ? `Total so far, ${open} to check` : "Total"}</dt><dd>AED {money(sum.total)}</dd></div>
            </dl>
            {sum.belowMinimum && <p className={styles.hint}>Below the AED {sum.rule!.minimum} minimum for {sum.rule!.emirate}.</p>}
          </div>
        )}

        {order.lines.length > 0 && <Reply text={reply} csv={() => toCsv(order)} />}
      </section>
    </div>
  );
}

/** Sits behind the text box and colours the words that were understood. */
function Marked({ text, order, active }: { text: string; order: { lines: Row[]; context: Order["context"] }; active: string | null }) {
  const spans = [
    ...order.lines.map((l) => ({ ...l.source, kind: l.status === "matched" ? "matched" : "choose", id: l.id })),
    ...order.context.map((c) => ({ ...c, kind: "context", id: "" })),
  ].sort((a, b) => a.start - b.start);
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const s of spans) {
    if (s.start < at) continue;
    out.push(text.slice(at, s.start), <mark key={s.start} data-kind={s.kind} data-active={Boolean(s.id) && s.id === active}>{text.slice(s.start, s.end)}</mark>);
    at = s.end;
  }
  out.push(text.slice(at), "\n");
  return <pre aria-hidden>{out}</pre>;
}

function Line({ line: l, active, onActive, onFix }: { line: Row; active: boolean; onActive: (on: boolean) => void; onFix: (c: Fix) => void }) {
  const [changing, setChanging] = useState(false);
  const p = l.productId ? byId.get(l.productId)! : null;
  const options = l.options.map((id) => byId.get(id)!);
  const pick = (productId: string) => { onFix({ productId }); setChanging(false); };
  const ready = l.status === "matched" && p;

  return (
    <li className={styles.line} data-status={l.status} data-active={active} onMouseEnter={() => onActive(true)} onMouseLeave={() => onActive(false)}>
      <div className={styles.carton}>
        <strong key={l.cartons} data-long={!l.cartons}>{l.cartons || l.asked || "?"}</strong>{" "}
        <span>{l.cartons ? (l.cartons === 1 ? "carton" : "cartons") : "asked"}</span>
      </div>
      <div className={styles.what}>
        {ready && <h3>{p.name} <small>{[p.pack, p.brand].filter(Boolean).join(", ")}</small></h3>}
        {l.status === "choose" && <h3>Which one do they mean?</h3>}
        {l.status === "soldout" && p && <h3>{p.name} is sold out</h3>}
        {l.status === "unknown" && <h3>{l.note}</h3>}
        <p className={styles.quote}>They wrote &ldquo;{l.source.text}&rdquo;</p>
        {l.note && l.status !== "unknown" && <p className={styles.hint}>{l.note}</p>}
        {!ready && options.length > 0 && (
          <div className={styles.options} role="group" aria-label={l.status === "soldout" ? "Offer instead" : "Products that fit"}>
            {options.map((o) => (
              <button key={o.id} type="button" onClick={() => pick(o.id)}>
                <span>{l.status === "soldout" && "Offer "}{o.name} <small>{[o.pack, o.brand].filter(Boolean).join(", ")}</small></span>{" "}
                <b>{money(o.price)}</b>
              </button>
            ))}
          </div>
        )}
        {(changing || l.status === "unknown") && (
          <select aria-label={`Product for ${l.source.text}`} value={ready ? p.id : ""} onChange={(e) => pick(e.target.value)} autoFocus={changing}>
            <option value="" disabled>Pick a product</option>
            {PRODUCTS.map((o) => <option key={o.id} value={o.id} disabled={o.soldOut}>{o.name}, {o.pack}{o.brand ? `, ${o.brand}` : ""}{o.soldOut ? " (sold out)" : ""}</option>)}
          </select>
        )}
      </div>
      <div className={styles.side}>
        {ready && <b className={styles.price}>{money(p.price * l.cartons)}</b>}
        <div className={styles.tools}>
          {ready && (
            <>
              <button type="button" aria-label={`One carton less of ${p.name}`} disabled={l.cartons <= 1} onClick={() => onFix({ cartons: l.cartons - 1 })}><Minus size={16} aria-hidden /></button>
              <button type="button" aria-label={`One carton more of ${p.name}`} onClick={() => onFix({ cartons: l.cartons + 1 })}><Plus size={16} aria-hidden /></button>
              <button type="button" className={styles.change} aria-expanded={changing} onClick={() => setChanging(!changing)}>Change</button>
            </>
          )}
          <button type="button" aria-label={`Remove ${ready ? p.name : l.source.text}`} onClick={() => onFix({ removed: true })}><X size={16} aria-hidden /></button>
        </div>
      </div>
    </li>
  );
}

function Reply({ text, csv }: { text: string; csv: () => string }) {
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setSaid(""), 2500);
    return () => clearTimeout(t);
  }, [said]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setSaid("Reply copied");
    } catch {
      setSaid("Copying is blocked here. Select the text instead.");
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob(["\ufeff", csv()], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "draft-order.csv" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSaid("Order downloaded");
  };
  return (
    <div className={styles.reply}>
      <h3>Reply to the customer</h3>
      <pre>{text}</pre>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={copy}>Copy reply</button>
        <button type="button" onClick={download}>Download order as CSV</button>
        <span role="status">{said}</span>
      </div>
    </div>
  );
}
