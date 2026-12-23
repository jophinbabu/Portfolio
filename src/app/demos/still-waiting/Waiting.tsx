"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { CALLS } from "./lib/calls";
import type { Scene, Step } from "./lib/scene";
import { count, solve, vendorNote } from "./lib/words";
import Lines from "./Lines";
import styles from "./waiting.module.css";

const ROOMS: [string, string, string][] = [["lab", "Lab", "LIS"], ["post", "Post room", "interface"], ["xray", "X-ray", "PACS"], ["ward", "Patient", ""], ["records", "Patient list", "HIS"], ["doctor", "Doctor", "EMR"]];

export default function Waiting() {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), scene = useRef<Scene | null>(null), signs = useRef<Record<string, HTMLElement | null>>({});
  const [id, setId] = useState(CALLS[0].id), [step, setStep] = useState<Step>("walk"), [ready, setReady] = useState(false), [broken, setBroken] = useState(false), [solved, setSolved] = useState<string[]>([]), [copied, setCopied] = useState("");
  const call = CALLS.find((c) => c.id === id)!, answer = solve(call), found = answer.found, repaired = step === "fixed" || step === "done", shown = repaired ? answer.after : answer.before, all = call.behind + 1, next = CALLS.find((c) => !solved.includes(c.id) && c.id !== id);
  const label = found?.repair?.label ?? "Restart the connection", m = answer.before?.message;

  useEffect(() => {
    const el = canvas.current!; let gone = false, sight: IntersectionObserver | null = null, size: ResizeObserver | null = null;
    const put = (node: HTMLElement | null | undefined, [x, y]: [number, number], middle: boolean) => { if (!node) return; const half = node.offsetWidth / 2, left = middle ? Math.max(half + 4, Math.min(el.clientWidth - half - 4, x)) : x; node.style.transform = `translate(${left.toFixed(1)}px, ${y.toFixed(1)}px)`; };
    // The balloon hangs beside the house, next to the doctor, or over the gate. On small screens it stays at the top.
    const speak = (node: HTMLElement | null | undefined, at: (name: string) => [number, number]) => { if (!node) return; const gate = node.dataset.at === "city", [x, y] = at(gate ? "city" : "caller"), w = el.clientWidth, small = w < 620, width = node.offsetWidth, left = small ? (w - width) / 2 : gate ? Math.min(w - width - 2, x - width / 2) : Math.min(w - width - 2, x + 16), top = small ? 6 : gate ? y - node.offsetHeight - 14 : y - node.offsetHeight / 2; node.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`; node.style.setProperty("--tip", gate ? `${(x - left).toFixed(1)}px` : "50%"); };
    const start = async () => {
      try {
        const [{ Scene: Made }] = await Promise.all([import("./lib/scene"), Promise.race([Promise.all([document.fonts.load('400 40px "Rozha One"'), document.fonts.load('600 40px "Jost Variable"')]), new Promise((r) => setTimeout(r, 1500))])]); if (gone) return;
        const s = new Made(el, { sign: '"Rozha One", serif', text: '"Jost Variable", sans-serif' }); s.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; s.told = (now) => { if (!gone) setStep(now); };
        s.place = (at) => { for (const [name] of ROOMS) put(signs.current[name], at(name), false); speak(signs.current.bubble, at); put(signs.current.pile, at("tray"), true); }; scene.current = s; setBroken(false); setReady(true);
      } catch (e) { console.error(e); if (!gone) setBroken(true); }
    };
    const lost = (e: Event) => { e.preventDefault(); scene.current?.stop(); scene.current = null; setReady(false); }, back = () => void start(); void start(); el.addEventListener("webglcontextlost", lost); el.addEventListener("webglcontextrestored", back);
    // Nobody looks, nothing moves.
    sight = new IntersectionObserver(([e]) => { if (e.isIntersecting) scene.current?.wake(); else scene.current?.stop(); }); sight.observe(el); size = new ResizeObserver(() => scene.current?.wake()); size.observe(el);
    return () => { gone = true; sight?.disconnect(); size?.disconnect(); el.removeEventListener("webglcontextlost", lost); el.removeEventListener("webglcontextrestored", back); scene.current?.stop(); scene.current = null; };
  }, []);
  useEffect(() => {
    if (!ready) return; const c = CALLS.find((x) => x.id === id)!, view = VIEW[id];
    scene.current?.show({ from: c.from, stop: c.stop, to: c.to, behind: c.behind, asleep: !c.text, screen: view });
  }, [id, ready]);
  // A new label needs its place, also when nothing moves.
  useEffect(() => { scene.current?.wake(); }, [step, id, ready]);

  const pick = (to: string) => { setCopied(""); if (to === id && !repaired) return; setStep("walk"); if (to === id) { const c = CALLS.find((x) => x.id === to)!; scene.current?.show({ from: c.from, stop: c.stop, to: c.to, behind: c.behind, asleep: !c.text, screen: VIEW[to] }); } else setId(to); };
  const repair = () => { setSolved((s) => (s.includes(id) ? s : [...s, id])); if (scene.current) scene.current.fix(); else setStep("done");
    // On a phone the house may be out of sight, and the best part happens there.
    const box = stage.current!.getBoundingClientRect(); if (box.top < 0) window.scrollTo({ top: window.scrollY + box.top - 12, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const copy = async () => { try { await navigator.clipboard.writeText(vendorNote(call, answer)); setCopied("Copied. No patient can be recognized in it."); } catch { setCopied("Your browser did not allow copying."); } };
  const move = (e: PointerEvent) => { const box = canvas.current!.getBoundingClientRect(); scene.current?.point(e.clientX - box.left, e.clientY - box.top); };

  return (
    <section className={styles.hero} aria-label="Find the stuck message">
      <div className={styles.lead}>
        <h1>The lab has finished. The doctor is still waiting.</h1>
        <p>Between them are several systems. Pick a call and find where the result got stuck.</p>
        <div className={styles.calls} role="group" aria-label="Calls to the IT desk">
          {CALLS.map((c) => <button key={c.id} type="button" aria-pressed={c.id === id} data-solved={solved.includes(c.id) || undefined} onClick={() => pick(c.id)}>{c.short}{solved.includes(c.id) && <svg viewBox="0 0 16 16" aria-label="solved" role="img"><path d="M3 8.5l3.2 3.2L13 5" /></svg>}</button>)}
        </div>
      </div>
      <div className={styles.stage} ref={stage} onPointerMove={move} data-broken={broken || undefined}>
        <canvas ref={canvas} role="img" aria-label="A doll's house hospital, cut open. A messenger carries a letter from the lab towards the doctor." />
        {ready && ROOMS.map(([name, text, system]) => <span key={name} ref={(n) => { signs.current[name] = n; }} className={styles.sign} aria-hidden="true">{text}{system && <small>{system}</small>}</span>)}
        {ready && step !== "fixed" && <p key={`${id}${step === "done"}`} ref={(n) => { signs.current.bubble = n; }} data-at={call.to === "city" ? "city" : "caller"} className={styles.bubble} data-happy={step === "done" || undefined}><span>{step === "done" ? call.after : call.says}</span></p>}
        {ready && step === "stuck" && <span ref={(n) => { signs.current.pile = n; }} className={styles.pile}>{all} waiting</span>}
        {broken && <p className={styles.plain}>{repaired ? call.after : call.says}</p>}
      </div>
      <div className={styles.note} aria-live="polite">
        {!repaired ? (
          <>
            <p className={styles.who}>{call.who}, waiting for {call.waits.replaceAll(" ", "\u00a0")}</p>
            <h2>{found ? found.title : "There is no message at all"}</h2>
            <p>{found ? found.why : "The lab works, but its connection stopped. No system shows an error, because a message that was never sent cannot fail."}</p>
            <p>It began {call.since}. {count(call.behind, "more message")} {call.behind === 1 ? "is" : "are"} stuck behind it.</p>
            <p><b>Repair:</b> {label}.</p>
            <button type="button" className={styles.go} onClick={repair}>Repair it and send all {all}</button>
          </>
        ) : (
          <>
            <p className={styles.who}>{step === "done" ? "Everything has arrived" : "On its way"}</p>
            <h2>{all} {all === 1 ? "message" : "messages"} sent again</h2>
            <p><strong>So that it does not come back:</strong> {call.next}</p>
            <div className={styles.row}>{next && <button type="button" className={styles.go} onClick={() => pick(next.id)}>Take the next call</button>}<button type="button" onClick={copy}>Copy a note for the vendor</button><button type="button" onClick={() => pick(id)}>Break it again</button></div>
            <p className={styles.said} role="status">{copied}</p>
          </>
        )}
      </div>
      {shown && m ? <Lines message={shown.message} at={found?.at ?? ""} fixed={repaired} /> : <div className={styles.none}><h2>The message</h2><p>Nothing to read here. That is what makes silence dangerous. <a href="#silence">See how to notice it</a></p></div>}
    </section>
  );
}
/** What the doctor's screen shows once the message is there. */
const VIEW: Record<string, { kind: "value" | "picture"; name: string; value: string; unit: string; high: boolean }> = {
  potassium: { kind: "value", name: "Rahman, Salma", value: "6.8", unit: "mmol/L, too high", high: true }, troponin: { kind: "value", name: "Fernandes, Joel", value: "< 3", unit: "ng/L, normal", high: false }, "new-test": { kind: "value", name: "Pillai, Anil", value: "0.62", unit: "ng/mL, raised", high: true },
  "x-ray": { kind: "picture", name: "Hassan, Mariam", value: "", unit: "", high: false }, discharge: { kind: "value", name: "Reyes, Grace", value: "", unit: "", high: false }, silence: { kind: "value", name: "Lab results", value: "57", unit: "new results", high: false },
};
