"use client";
import { useEffect, useRef, useState } from "react";
import Flat from "./Flat";
import { measure, STEP } from "./lib/drawing";
import type { Measure, Point } from "./lib/drawing";
import { dice, draw } from "./lib/hand";
import type { Kind } from "./lib/hand";
import { checks, findWrongWord, lastPin, slips, stir, toWords, trial, wallet, WORDS } from "./lib/phrase";
import type { Found, Wallet } from "./lib/phrase";
import { Scene } from "./lib/scene";
import styles from "./key.module.css";

type Step = "draw" | "key" | "lock" | "mend";
type Mistake = { at: number; and?: number; words: string[]; passes: boolean };
const NEED = 128, MOST_POINTS = 600, LEAST = 24;
const STEPS: [Step, string][] = [["draw", "Draw"], ["key", "Cut"], ["lock", "Turn"], ["mend", "Mend"]];
const depthsOf = (words: string[]) => words.map((w) => WORDS.indexOf(w) / (WORDS.length - 1));
/** How far the last pin stands from where it has to split. Zero only if the check is right. */
const offOf = (words: string[]) => { const { wants, has } = lastPin(words), d = wants - has; return d ? Math.sign(d) * (0.12 + (Math.abs(d) / 15) * 0.26) : 0; };
const number = (n: number) => n.toLocaleString("en-US");
const heatOf = (m: Measure) => { const good = m.said.filter((s) => !s).length || 1; let sum = 0; return m.said.map((s) => { if (!s) sum += m.bits / good; return s ? 0 : Math.min(1, sum / NEED); }); };
function wrongWord(words: string[]): Mistake { const at = Math.floor(Math.random() * words.length); let w = words[at]; while (w === words[at]) w = WORDS[Math.floor(Math.random() * WORDS.length)]; const now = words.map((x, i) => (i === at ? w : x)); return { at, words: now, passes: checks(now) }; }
function swapped(words: string[]): Mistake { let a = 0, b = 0; while (words[a] === words[b]) { a = Math.floor(Math.random() * words.length); b = Math.floor(Math.random() * words.length); } const now = [...words]; [now[a], now[b]] = [now[b], now[a]]; return { at: Math.min(a, b), and: Math.max(a, b), words: now, passes: checks(now) }; }

/** `open` is the version on the homepage, which is not written for one company. */
export default function Bench({ open = false }: { open?: boolean }) {
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), panel = useRef<HTMLDivElement>(null), heading = useRef<HTMLHeadingElement>(null), scene = useRef<Scene | null>(null), line = useRef<Point[]>([]), pen = useRef<{ x: number; y: number; id: number } | null>(null), own = useRef(0), run = useRef(0), stage3 = useRef<Step>("draw");
  const [step, setStep] = useState<Step>("draw"), [flat, setFlat] = useState(false), [size, setSize] = useState({ w: 800, h: 500 }), [points, setPoints] = useState<Point[]>([]), [mine, setMine] = useState<"sample" | "page" | "hand">("sample"), [m, setM] = useState<Measure>(() => measure([]));
  const [words, setWords] = useState<string[]>([]), [ready, setReady] = useState(0), [purse, setPurse] = useState<Wallet | null>(null), [bad, setBad] = useState<Mistake | null>(null), [other, setOther] = useState<Wallet | null>(null), [busy, setBusy] = useState(false), [tally, setTally] = useState({ caught: 0, slipped: 0 }), [many, setMany] = useState<{ twelve: number; twentyfour: number } | null>(null);
  const [hunt, setHunt] = useState<{ tried: number; about: number; now: string[] } | null>(null), [found, setFound] = useState<(Found & { took: number }) | null>(null);

  const area = () => { const box = stage.current!.getBoundingClientRect(), p = panel.current!.getBoundingClientRect(), wide = p.top < box.top + box.height * 0.5 && p.left > box.left + 100, w = wide ? p.left - box.left : box.width, h = canvas.current!.clientHeight; return wide ? { x: 32, y: 60, w: w - 64, h: h - 120 } : { x: 14, y: 14, w: w - 28, h: h - 72 }; };
  const lay = (list: Point[]) => { line.current = list; const now = measure(list); setM(now); setPoints(list); scene.current?.setLine(list, heatOf(now)); };
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** Lets the page draw a line, point by point. */
  const auto = (kind: Kind) => {
    const id = ++own.current, a = area(), wide = Math.min(a.w, 760), high = Math.min(a.h, 440), all = draw(kind, { x: a.x + (a.w - wide) / 2, y: a.y + (a.h - high) / 2, w: wide, h: high }, kind === "sample" ? dice(77) : Math.random); setMine(kind === "sample" ? "sample" : "page"); if (calm()) return lay(all);
    let n = 0; const next = () => { if (id !== own.current) return; n = Math.min(all.length, n + 1); lay(all.slice(0, n)); if (n < all.length) requestAnimationFrame(next); }; next();
  };
  const autoRef = useRef(auto); useEffect(() => { autoRef.current = auto; });

  useEffect(() => {
    let s: Scene | null = null; const c = canvas.current!, query = matchMedia("(prefers-reduced-motion: reduce)"), fit = () => { const w = c.clientWidth, h = c.clientHeight; setSize({ w, h }); s?.size(w, h, devicePixelRatio, area()); }, quiet = () => { if (s) s.calm = query.matches; };
    try { s = new Scene(c); s.onLost = () => { scene.current = null; setFlat(true); }; scene.current = s; } catch { queueMicrotask(() => setFlat(true)); }
    quiet(); query.addEventListener("change", quiet); const watch = new ResizeObserver(() => { fit(); if (stage3.current === "draw" && line.current.length) s?.setLine(line.current, heatOf(measure(line.current))); }); watch.observe(c); fit(); const start = setTimeout(() => autoRef.current("sample"), 350), counter = own, runs = run;
    return () => { clearTimeout(start); counter.current++; runs.current++; watch.disconnect(); query.removeEventListener("change", quiet); s?.free3d(); scene.current = null; };
  }, []);
  // The panel changes height and place, so the free part of the plate changes too.
  useEffect(() => { stage3.current = step; const c = canvas.current!; scene.current?.size(c.clientWidth, c.clientHeight, devicePixelRatio, area()); }, [step]);

  const go = (s: Step) => { setStep(s); const top = stage.current!; if (innerWidth <= 820 && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" }); requestAnimationFrame(() => heading.current?.focus({ preventScroll: true })); };
  const down = (e: React.PointerEvent) => { if (e.button) return; const box = e.currentTarget.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top; e.currentTarget.setPointerCapture(e.pointerId); pen.current = { x, y, id: e.pointerId }; if (step !== "draw") return; own.current++; const fresh = mine !== "hand"; if (fresh) setMine("hand"); lay([...(fresh ? [] : line.current), { x, y, t: e.timeStamp, start: true }]); };
  const moved = (e: React.PointerEvent) => {
    const p = pen.current; if (!p || p.id !== e.pointerId) return; const box = e.currentTarget.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top; if (step !== "draw") { scene.current?.tilt(x - p.x, y - p.y); pen.current = { x, y, id: p.id }; return; }
    // As in the app: a resting finger that shakes a little does not count.
    if ((x - p.x) ** 2 + (y - p.y) ** 2 < STEP * STEP || line.current.length >= MOST_POINTS) return; pen.current = { x, y, id: p.id }; lay([...line.current, { x, y, t: e.timeStamp }]);
  };
  const up = () => { pen.current = null; };

  const startOver = () => { run.current++; own.current++; scene.current?.reset(); setBad(null); setOther(null); setHunt(null); setFound(null); setMany(null); setTally({ caught: 0, slipped: 0 }); setBusy(false); setWords([]); setReady(0); setPurse(null); lay([]); setMine("hand"); go("draw"); };
  const cut = async () => {
    own.current++; const id = ++run.current, w = toWords(stir(crypto.getRandomValues(new Uint8Array(32)), line.current)); setWords(w); setReady(0); setPurse(null); setBad(null); setOther(null); setFound(null); setMany(null); setTally({ caught: 0, slipped: 0 }); setBusy(true); go("key"); void wallet(w).then((p) => { if (id === run.current) setPurse(p); });
    if (scene.current) await scene.current.cut(depthsOf(w), Math.min(1, m.bits / NEED), (n) => { if (id === run.current) setReady(n); }); if (id === run.current) { setReady(w.length); setBusy(false); }
  };
  const insert = async () => { const id = ++run.current; setReady(words.length); setBad(null); setOther(null); setFound(null); setHunt(null); setBusy(true); go("lock"); const s = scene.current; if (s) { await s.enter(0); await s.change(depthsOf(words), 0, true); if (id === run.current) await s.twist(true); } if (id === run.current) setBusy(false); };
  const show = async (x: Mistake, id: number, quick = false) => {
    setBad(x); setOther(null); if (x.passes) void wallet(x.words).then((p) => { if (id === run.current) setOther(p); }); const s = scene.current; if (s) { await s.change(depthsOf(x.words), offOf(x.words), quick); if (id === run.current) await s.twist(x.passes, quick); } if (id === run.current) setTally((t) => ({ caught: t.caught + (x.passes ? 0 : 1), slipped: t.slipped + (x.passes ? 1 : 0) }));
  };
  const spoil = async (how: (w: string[]) => Mistake) => { const id = ++run.current; setBusy(true); await show(how(words), id); if (id === run.current) setBusy(false); };
  const until = async () => { const id = ++run.current; setBusy(true); for (let i = 0; i < 400 && id === run.current; i++) { const x = wrongWord(words); await show(x, id, !x.passes); if (!scene.current || calm()) await new Promise((r) => setTimeout(r, 30)); if (x.passes) break; } if (id === run.current) setBusy(false); };
  const thousands = () => setMany({ twelve: trial(words, 10000), twentyfour: trial(toWords(crypto.getRandomValues(new Uint8Array(32))), 10000) });
  const toMend = async () => { const id = ++run.current; setFound(null); setHunt(null); setReady(words.length); go("mend"); if (bad) return; let x = wrongWord(words); while (!x.passes) x = wrongWord(words); setBad(x); const s = scene.current; if (s) { setBusy(true); await s.enter(0); await s.change(depthsOf(x.words), 0, true); if (id === run.current) setBusy(false); } };
  const find = async () => {
    if (!bad || !purse) return; const id = ++run.current, from = performance.now(); let shown = 0; setBusy(true); setFound(null); setHunt({ tried: 0, about: 0, now: bad.words });
    const f = await findWrongWord(bad.words, purse.mintlayer, (tried, about, now) => { const t = performance.now(); if (t - shown > 70) { shown = t; setHunt({ tried, about, now }); if (!calm()) scene.current?.try(depthsOf(now), 0); } return id === run.current; }); if (id !== run.current || !f) return;
    setFound({ ...f, took: (performance.now() - from) / 1000 }); setHunt(null); const s = scene.current; if (s) { await s.change(depthsOf(f.words), 0); if (id === run.current) await s.twist(true); } if (id === run.current) setBusy(false);
  };

  const shownWords = step === "mend" && hunt ? hunt.now : step === "mend" && found ? found.words : bad && step !== "key" ? bad.words : words, wrongAt = bad && (step === "lock" || (step === "mend" && found)) ? [bad.at, bad.and] : [], reached = (s: Step) => s === "draw" || words.length > 0, best = m.guessers[m.best], counted = Math.min(100, (m.counted / NEED) * 100), real = Math.min(100, (m.bits / NEED) * 100);
  const wordList = (
    <ol className={styles.words} aria-label={step === "key" ? "Your twelve words" : "The words on the key"}>
      {shownWords.map((w, i) => { const wrong = wrongAt.includes(i), right = !!found && step === "mend" && wrong; return <li key={i} className={`${i < ready ? "" : styles.soon} ${wrong ? (right ? styles.right : styles.wrong) : ""}`}><span>{i + 1}</span>{i < ready ? w : ""}</li>; })}
    </ol>
  );
  const names = bad && (bad.and !== undefined ? <>Words {bad.at + 1} and {bad.and + 1} changed places.</> : <>Word {bad.at + 1} should be <b>{words[bad.at]}</b>. The key says <b>{bad.words[bad.at]}</b>.</>);

  return (
    <section className={styles.stage} ref={stage} aria-label="Draw, cut, turn and mend a key">
      <div className={styles.plate}>
        <canvas ref={canvas} className={`${styles.canvas} ${flat ? styles.gone : ""} ${step === "draw" ? styles.pen : styles.hold}`} onPointerDown={down} onPointerMove={moved} onPointerUp={up} onPointerCancel={up} role="img" aria-label={step === "draw" ? `A steel plate with a line of ${points.length} points on it` : step === "key" ? "Your line as the handle of a steel key with twelve cuts" : bad && !bad.passes ? "The key in a clear lock. The last pin blocks it." : "The key in a clear lock, turned"} />
        {flat && <div className={styles.flat}><Flat points={points} depths={shownWords.length ? depthsOf(shownWords) : []} off={step === "lock" || step === "mend" ? offOf(shownWords) : null} cut={step !== "draw"} w={size.w} h={size.h} /></div>}
        {step === "draw" && <p className={styles.hint}>{points.length === 0 ? "Draw here with your finger or mouse" : mine === "sample" ? "The page drew this one. Draw over it to make your own." : mine === "page" ? "Now try it with your own hand" : m.bits >= NEED ? "That is enough for twelve words" : "Keep going, the steel turns blue when it is enough"}</p>}
        {step !== "draw" && !flat && <p className={styles.hint}>Drag to look around</p>}
      </div>

      <div className={styles.panel} ref={panel}>
        <nav aria-label="Steps"><ol className={styles.steps}>{STEPS.map(([s, name]) => <li key={s}><button type="button" aria-current={s === step ? "step" : undefined} disabled={!reached(s) || busy} onClick={() => (s === step ? undefined : s === "draw" ? startOver() : s === "key" ? void cut() : s === "lock" ? void insert() : void toMend())}>{name}</button></li>)}</ol></nav>

        {step === "draw" && <>
          <h1 ref={heading} tabIndex={-1}>Draw a line. It becomes your key.</h1>
          <p>{open ? "Some wallet apps let people" : "Mintlayer's new wallet app lets people"} add their own chance to the recovery phrase by drawing. But how much chance is in a line? Four guessers try to say each point before it comes.</p>
          <dl className={styles.bars}>
            <div><dt>{open ? "Counting points, 2 bits for each" : "Counting points, as the app does today"}</dt><dd>{m.counted} bits</dd><span className={styles.bar}><i style={{ width: `${counted}%` }} className={styles.plain} /></span></div>
            <div><dt>What the best guesser leaves</dt><dd>{m.bits} bits</dd><span className={styles.bar}><i style={{ clipPath: `inset(0 ${100 - real}% 0 0)` }} className={styles.temper} /></span></div>
          </dl>
          <p className={styles.small}>Twelve words need {NEED} bits. Bare steel marks a point that a guesser saw coming.</p>
          <table className={styles.guessers}><caption className={styles.hide}>How often each guesser was right</caption><tbody>{m.guessers.map((g) => <tr key={g.id} className={m.points > 8 && g === best && m.perPoint < 2 ? styles.top : ""}><th scope="row">{g.name}</th><td>{g.how}</td><td>{g.right} of {g.of}</td></tr>)}</tbody></table>
          <div className={styles.row}><button type="button" className={styles.main} disabled={points.length < LEAST} onClick={() => void cut()}>Cut my key</button><button type="button" onClick={() => auto("ruler")}>Use a ruler</button><button type="button" onClick={() => auto("circle")}>Circle</button><button type="button" onClick={() => auto("scribble")}>Scribble</button><button type="button" disabled={!points.length} onClick={() => { own.current++; setMine("hand"); lay([]); }}>Clear</button></div>
          <p className={styles.small}>Any line is safe to use, even the ruler. It is stirred into 32 random bytes from your device and never replaces them.</p>
        </>}

        {step === "key" && <>
          <h2 ref={heading} tabIndex={-1}>Twelve words are twelve cuts.</h2>
          <p>Every word has a number from 1 to {number(WORDS.length)}. That number is the depth of its cut. The words are all it takes to open the wallet.</p>
          {wordList}
          <dl className={styles.purse}><div><dt>{open ? "Your test address" : "Your Mintlayer test address"}</dt><dd>{purse?.mintlayer ?? "Working it out"}</dd></div><div><dt>Your Bitcoin test address, from the same words</dt><dd>{purse?.bitcoin ?? "Working it out"}</dd></div></dl>
          <div className={styles.row}><button type="button" className={styles.main} disabled={busy || !purse} onClick={() => void insert()}>Put it in the lock</button><button type="button" onClick={startOver}>Draw again</button></div>
          <p className={styles.small}>Made in this browser and sent nowhere. Use it for the test networks only. Never type a real recovery phrase into a web page. This page has no box for one.</p>
        </>}

        {step === "lock" && <>
          <div aria-live="polite" className={styles.said}>
            {!bad && <><h2 ref={heading} tabIndex={-1}>{busy ? "Trying the key" : "It turns."}</h2><p>The last word is a check on the other eleven. If one of them is wrong, the last pin should stand too high or too low and stop the lock. Try it.</p></>}
            {bad && !bad.passes && <><h2 ref={heading} tabIndex={-1}>The last pin caught it.</h2><p>{names}</p></>}
            {bad?.passes && <><h2 ref={heading} tabIndex={-1}>It turned. But this is another wallet.</h2><p>{names} The mistake passed the check, so a wallet app opens an empty wallet that belongs to nobody. The owner sees no coins and does not know why.</p></>}
          </div>
          {wordList}
          {bad?.passes && <dl className={styles.purse}><div><dt>Yours</dt><dd>{purse?.mintlayer}</dd></div><div className={styles.stranger}><dt>The one that opened</dt><dd>{other?.mintlayer ?? "Working it out"}</dd></div></dl>}
          <div className={styles.row}>
            {bad?.passes ? <button type="button" className={styles.main} disabled={busy} onClick={() => void toMend()}>Mend the key</button> : <button type="button" className={styles.main} disabled={busy} onClick={() => void spoil(wrongWord)}>Write one word wrong</button>}
            <button type="button" disabled={busy} onClick={() => void spoil(swapped)}>Swap two words</button>{bad && !bad.passes && <button type="button" disabled={busy} onClick={() => void until()}>Go on until one slips through</button>}{bad && <button type="button" disabled={busy} onClick={thousands}>Try 10,000 mistakes</button>}
          </div>
          <p className={styles.small} aria-live="polite">{tally.caught + tally.slipped > 0 && <>Caught {tally.caught}, slipped through {tally.slipped}. </>}{many ? <>Of 10,000 wrong words, <b>{number(many.twelve)}</b> slipped through. With 24 words it was <b>{number(many.twentyfour)}</b>.</> : bad ? <>With 12 words, 1 mistake in {slips(12)} passes the check. With 24 words, 1 in {slips(24)}.</> : null}</p>
        </>}

        {step === "mend" && <>
          <div aria-live="polite" className={styles.said}>
            {found ? <><h2 ref={heading} tabIndex={-1}>{found.and !== undefined ? <>Words {found.at + 1} and {found.and + 1} had changed places.</> : <>Word {found.at + 1} is {found.word}.</>}</h2><p>Found after {number(found.tried)} phrases, in {found.took.toFixed(1)} seconds, inside this browser. No server saw the words.</p></>
              : <><h2 ref={heading} tabIndex={-1}>One mistake on the paper. Which one?</h2><p>The owner still knows one address where coins arrived before. That is enough. The page tries every phrase that is one word or one swap away and passes the check, until the address fits.</p></>}
          </div>
          {wordList}
          <dl className={styles.purse}><div><dt>The address the owner remembers</dt><dd>{purse?.mintlayer}</dd></div></dl>
          {hunt && <div className={styles.hunt}><span className={styles.bar}><i className={styles.plain} style={{ width: `${hunt.about ? (hunt.tried / hunt.about) * 100 : 0}%` }} /></span><p className={styles.small}>{number(hunt.tried)} of {number(hunt.about)} phrases tried</p></div>}
          <div className={styles.row}>{found ? <button type="button" className={styles.main} onClick={startOver}>Draw a new key</button> : <button type="button" className={styles.main} disabled={busy || !purse} onClick={() => void find()}>Find the mistake</button>}{found && <button type="button" disabled={busy} onClick={() => void insert()}>Back to the lock</button>}</div>
          <p className={styles.small}>This works for one wrong word or one swap. Two wrong words would mean about 17 million phrases, which is many hours of work.</p>
        </>}
      </div>
    </section>
  );
}
