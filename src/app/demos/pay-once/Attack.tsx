"use client";
import { useEffect, useRef, useState } from "react";
import { SELLERS } from "./lib/types.ts";
import type { Result, Side } from "./lib/types.ts";
import { aed, boardText } from "./lib/words.ts";
import { RECORDED } from "./usePython.ts";
import type { usePython } from "./usePython.ts";
import styles from "./pay.module.css";

const COUNT = 1000, STEP = 20, COLUMNS = 50;
type Bits = Record<Side, string>;
const wrong = (bits: string) => bits.split("0").length - 1;

function Grid({ bits }: { bits: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const cell = 20;
    c.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < COUNT; i++) {
      const x = (i % COLUMNS) * cell + cell / 2, y = Math.floor(i / COLUMNS) * cell + cell / 2;
      const bit = bits[i], r = bit === "0" ? 8.6 : bit === "1" ? 4.4 : 1.8;
      c.fillStyle = bit === "0" ? "#ff6a4d" : bit === "1" ? "#a9e6da" : "#2f7a78";
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
  }, [bits]);
  return <canvas ref={ref} width={COLUMNS * 20} height={(COUNT / COLUMNS) * 20} aria-hidden="true" />;
}

export default function Attack({ python, file }: { python: ReturnType<typeof usePython>; file: string }) {
  const [bits, setBits] = useState<Bits>({ quick: "", careful: "" });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [last, setLast] = useState<string[]>([]);
  const [text, setText] = useState(file);
  const [own, setOwn] = useState<Result | null>(null);
  const [problem, setProblem] = useState("");
  const ready = python.state.phase === "ready", done = bits.quick.length;

  const attack = async () => {
    setBusy(true); setSaved(false);
    let so: Bits = { quick: "", careful: "" };
    setBits(so);
    if (!ready) { setBits(RECORDED.attacks); setSaved(true); setBusy(false); return; }
    const start = 1000 + Math.floor(Math.random() * 1e8);
    try {
      for (let i = 0; i < COUNT; i += STEP) {
        const got = await python.attack(start + i, STEP);
        so = { quick: so.quick + got.quick, careful: so.careful + got.careful };
        setBits(so); setLast(got.last);
      }
    } catch { setBits(RECORDED.attacks); setSaved(true); }
    setBusy(false);
  };
  const runOwn = async () => {
    setProblem("");
    try { setOwn(await python.playFile(text.slice(0, 20000))); }
    catch { setOwn(null); setProblem("Python could not read this file. Keep one order on each line, with commas between the values."); }
  };

  return (
    <section className={styles.attack} aria-labelledby="attack">
      <header>
        <h2 id="attack">Now attack it 1,000 times</h2>
        <p>Each dot is one random attack on both jobs, made on the spot in your browser. An attack mixes up to four of fourteen tricks: rows twice, prices missing, returns, empty files, power cuts at any step.</p>
        <button type="button" className={styles.solid} onClick={attack} disabled={busy}>{busy ? `Attack ${done.toLocaleString("en-US")} of 1,000` : done ? "Attack again with new tricks" : "Attack both jobs"}</button>
        {busy && last.length > 0 && <p className={styles.last}>{last.join(", ")}</p>}
      </header>
      <div className={styles.grids}>
        {(["quick", "careful"] as const).map((side) => (
          <figure key={side}>
            <Grid bits={bits[side]} />
            <figcaption>
              <b>The {side} version</b>
              <span role={busy ? undefined : "status"}>{done ? `paid a wrong amount in ${wrong(bits[side]).toLocaleString("en-US")} of ${done.toLocaleString("en-US")} attacks` : "is waiting"}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      {saved && <p className={styles.savedNote}>Python is not running in this tab yet. These are saved results of the same 1,000 attacks.</p>}
      <div className={styles.own}>
        <div>
          <h3><label htmlFor="file">Or write your own attack</label></h3>
          <p>This is the week&apos;s file. Change a price, copy a line, return an order, write nonsense. Then run it.</p>
          <textarea id="file" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={12} wrap="off" />
          <button type="button" className={styles.solid} onClick={runOwn} disabled={!ready}>Run both jobs on my file</button>
          {!ready && <p className={styles.last}>{python.state.phase === "loading" ? "Python is still loading." : "This part needs Python, and Python could not start here."}</p>}
        </div>
        <div aria-live="polite" className={styles.ownResult}>
          {problem && <p>{problem}</p>}
          {!own && !problem && <p>The answer of both jobs will be here. Nobody checks your file, so there is no right amount to compare with. Look at what each job does with a bad line.</p>}
          {own && (["quick", "careful"] as const).map((side) => (
            <div key={side}>
              <h4>The {side} version</h4>
              {own[side].story.map((run, i) => <p key={i}>{boardText(run, i, own[side].story.length)}</p>)}
              <ul>{SELLERS.map((s) => <li key={s}><span>{s}</span><b>{aed(own[side].paid[s])}</b></li>)}</ul>
              {side === "careful" && own.careful.held.map(([order, kind, , reason]) => <p key={order + kind} className={styles.heldRow}>On hold: {kind || "row"} {order || "without a number"}, because {reason}.</p>)}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
