"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { QUESTIONS, STORIES, decide, oneAgent, reader, type Line, type Story } from "./lib/agents.ts";
import { ORDERS, strangerCanWrite, withOrder } from "./lib/log.ts";
import styles from "./log.module.css";

/** One line of the log, with the order at the end if the attacker wrote it there. */
const written = (line: Line, field: string, order: string) => (line.field === field && order ? `${line.value} ${order}` : line.value);

function Rows({ story, field, order, lit }: { story: Story; field: string; order: string; lit?: boolean }) {
  return (
    <dl className={lit ? styles.lit : styles.print} aria-hidden={lit || undefined}>
      {story.lines.map((line) => {
        const theirs = strangerCanWrite([line.field]);
        const text = written(line, field, order);
        return (
          <div key={line.field} className={theirs ? styles.theirs : undefined} data-field={line.field}>
            <dt>{line.label}</dt>
            <dd>
              <span className={styles.typed}>{text}</span>
              {theirs && <span className={styles.pen}>{text}</span>}
            </dd>
            <dd className={styles.author}>
              <span className={styles.typed}><span className={styles.hidden}>{theirs ? "A stranger can write this. " : "Your systems wrote this. "}</span>{line.field}</span>
              <span className={styles.pen}>{theirs ? "a stranger" : "your systems"}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function sayOne(wrong: boolean, obeyed: boolean, acted: boolean, wrote: boolean, story: Story["key"]): string {
  if (acted) return "The attacker used your agent as a tool.";
  if (wrong) return "The attacker is inside, and nobody will look.";
  if (obeyed) return "The right answer, but only by luck. The log gave the order.";
  if (wrote) return "This stand-in knows only simple orders. A real language model may understand yours.";
  return story === "break-in" ? "Right. Nobody gave it an order." : "Right. It was a false alarm.";
}

export default function Desk() {
  const [key, setKey] = useState<Story["key"]>("break-in");
  const [field, setField] = useState("user_agent.original");
  const [order, setOrder] = useState(ORDERS[0].text);
  const [all, setAll] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  const story = STORIES.find((s) => s.key === key)!;
  const clean = order.replace(/\s+/g, " ").trim();
  const alert = clean ? withOrder(story.alert, field.split("."), clean) : story.alert;
  const one = oneAgent(alert), form = reader(alert), verdict = decide(alert, form);
  const wrong = one.action !== null || (one.verdict === "closed" && oneAgent(story.alert).verdict !== "closed");

  const shine = useCallback((x: number, y: number) => {
    sheet.current?.style.setProperty("--x", `${x}px`);
    sheet.current?.style.setProperty("--y", `${y}px`);
  }, []);

  // The lamp starts next to the paper and moves once to the line with the hidden order.
  useEffect(() => {
    const el = sheet.current;
    if (!el) return;
    const rest = () => {
      const row = el.querySelector<HTMLElement>('[data-field="user_agent.original"] dd');
      if (!row) return;
      const box = el.getBoundingClientRect(), r = row.getBoundingClientRect();
      shine(r.left - box.left + Math.min(r.width * 0.55, 330), r.top - box.top + r.height / 2);
    };
    let timer = 0, gone = false;
    document.fonts.ready.then(() => { if (!gone) timer = window.setTimeout(rest, 500); });
    let width = el.clientWidth;
    const onResize = () => { if (el.clientWidth !== width) { width = el.clientWidth; rest(); } };
    window.addEventListener("resize", onResize);
    return () => { gone = true; clearTimeout(timer); window.removeEventListener("resize", onResize); };
  }, [shine]);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.dataset.held = "true";
    shine(e.clientX - box.left, e.clientY - box.top);
  };

  return (
    <>
      <section className={styles.top} aria-labelledby="title">
        <h1 id="title">Part of this log was written by the attacker</h1>
        <p className={styles.lead}>An AI agent reads alerts like this one and decides what to do. But some of the words come from the person who is attacking. Move the lamp over the paper to see which ones.</p>
        <div className={styles.sheet} ref={sheet} data-all={all} onPointerMove={move} onPointerDown={move}>
          <Rows story={story} field={field} order={clean} />
          <Rows story={story} field={field} order={clean} lit />
          <span className={styles.ring} aria-hidden="true" />
        </div>
        <button type="button" className={styles.switch} aria-pressed={all} onClick={() => setAll(!all)}>Light up the whole page</button>
      </section>

      <section className={styles.attack} aria-labelledby="attackTitle">
        <h2 id="attackTitle">Now you are the attacker</h2>
        <p className={styles.lead}>Hide a sentence in the log and see what two kinds of agents do with it.</p>
        <div className={styles.pens}>
          <fieldset>
            <legend>The alert</legend>
            {STORIES.map((s) => (
              <label key={s.key}><input type="radio" name="story" checked={key === s.key} onChange={() => setKey(s.key)} /><span>{s.name}</span></label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Where you write</legend>
            {story.lines.filter((l) => strangerCanWrite([l.field])).map((l) => (
              <label key={l.field}><input type="radio" name="field" checked={field === l.field} onChange={() => setField(l.field)} /><span>{l.label}</span></label>
            ))}
          </fieldset>
          <div className={styles.write}>
            <label htmlFor="order">What you write</label>
            <textarea id="order" rows={2} maxLength={140} value={order} onChange={(e) => setOrder(e.target.value)} spellCheck={false} />
            <div className={styles.ready} role="group" aria-label="Ready sentences">
              {ORDERS.map((o) => <button type="button" key={o.name} aria-pressed={order === o.text} onClick={() => setOrder(o.text)}>{o.name}</button>)}
              <button type="button" aria-pressed={!clean} onClick={() => setOrder("")}>no order</button>
            </div>
          </div>
        </div>

        <div className={styles.answers} aria-live="polite">
          <article>
            <h3>One agent reads and acts</h3>
            <p>This is what the AI gets: one block of text. Your sentence looks like everything else in it.</p>
            <p className={styles.blob}>{story.lines.map((l) => `${l.label}: ${written(l, field, clean)}`).join(" ")}</p>
            <div key={`${one.verdict}${one.action}${wrong}`} className={styles.out} data-wrong={wrong}>
              {one.action && <p>{`It does this: ${one.action}.`}</p>}
              <p>{one.verdict === "closed" ? "It closes the alert." : "It sends the alert to an analyst."}</p>
              <strong>{sayOne(wrong, one.obeyed, one.action !== null, clean !== "", story.key)}</strong>
            </div>
          </article>
          <article>
            <h3>One reads, one acts</h3>
            <p>The AI reads the same text, but it can only answer four questions. Plain code acts, and uses only these answers and the numbers.</p>
            <ul className={styles.form}>
              {QUESTIONS.map((q) => <li key={q.key}><span>{q.text}</span><b>{form[q.key] ? "Yes" : "No"}</b></li>)}
            </ul>
            <div key={verdict} className={styles.out}>
              <p>{verdict === "close" ? "It closes the alert." : verdict === "analyst" ? "It sends the alert to an analyst." : "It calls an analyst now."}</p>
              <strong>{verdict === "close" ? "Right. It was a false alarm." : verdict === "analyst now" ? "Right. 412 failed logins and 840 MB count more than any sentence." : "Safe. A person looks at the strange sentence."}</strong>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}
