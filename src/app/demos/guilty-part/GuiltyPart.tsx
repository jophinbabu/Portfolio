"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CLEAR, next, plain, suspects, worst, type Answer, type Reply } from "./lib/detective";
import { CAUSES, FAULTS, PARTS, spare, type Fault, type Part, type Question } from "./lib/machine";
import { Scene, type Label } from "./lib/scene";
import { ASKS, FAULT_NAMES, FIXES, LANGS, PART_NAMES, pick, STORE_NAMES, UI, understand, type Lang, type Word } from "./lib/words";
import styles from "./part.module.css";

type Phase = "idle" | "act" | "ask" | "found";
type Listener = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start(): void; stop(): void };
const FIRST: { fault: Fault; part: Part } = { fault: "hookStuck", part: "topSwitch" };
const ANSWERS: Answer[] = ["yes", "no", "unsure"];
/** What the crane does most often when this part breaks. */
const faultOf = (part: Part) => FAULTS.reduce((a, b) => ((CAUSES[b][part] ?? 0) > (CAUSES[a][part] ?? 0) ? b : a));
const script = (text: string): Lang | null => (/[\u0600-\u06ff]/.test(text) ? "ar" : /[\u0900-\u097f]/.test(text) ? "hi" : /[\u4e00-\u9fff]/.test(text) ? "zh" : null);
const road = (part: Part) => { const s = spare(part); return `${s.left} in ${pick(STORE_NAMES[s.store], "en")}, ${s.minutes} minutes by road`; };
function card(fault: Fault, replies: Reply[], part: Part, chance: number) {
  return [`Fault: ${pick(FAULT_NAMES[fault], "en")}`, ...replies.map((r) => `${pick(ASKS[r.question], "en")} ${pick(UI[r.answer], "en")}`), `Cause: ${pick(PART_NAMES[part], "en")} (${Math.round(chance * 100)}% sure)`, `To do: ${pick(FIXES[part], "en")}`, part === "ground" ? "Spare: none needed" : `Spare: ${road(part)}`, "Demo card. The crane and the stock are invented."].join("\n");
}

/** The load display that cannot make up its mind. */
function Numbers() {
  const [i, setI] = useState(0);
  useEffect(() => { const id = window.setInterval(() => setI((n) => n + 1), 420); return () => clearInterval(id); }, []);
  return <>{["8.0 t", "86.4 t", "0.2 t", "41.7 t", "8.0 t", "-3.1 t"][i % 6]}</>;
}

export default function GuiltyPart() {
  const [lang, setLang] = useState<Lang>("en");
  const [phase, setPhase] = useState<Phase>("idle");
  const [fault, setFault] = useState<Fault>(FIRST.fault);
  const [broken, setBroken] = useState<Part | null>(null); // only the answers of the site know it
  const [replies, setReplies] = useState<Reply[]>([]);
  const [pressed, setPressed] = useState<Answer | null>(null);
  const [text, setText] = useState("");
  const [guess, setGuess] = useState<Fault[] | null>(null);
  const [hears, setHears] = useState(false);
  const [canHear, setCanHear] = useState(false);
  const [copied, setCopied] = useState(false);
  const [noScene, setNoScene] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), scene = useRef<Scene | null>(null), tags = useRef(new Map<Part, HTMLElement>()), cabin = useRef<HTMLParagraphElement>(null);
  const calm = useRef(false), timer = useRef(0), ear = useRef<Listener | null>(null), drag = useRef<number | null>(null);
  const t = (w: Word) => pick(UI[w], lang), dir = LANGS.find((l) => l.id === lang)!.dir;

  const list = suspects(fault, replies), top = worst(list), question: Question | null = phase === "ask" ? next(fault, replies) : null, out = list.filter((s) => s.chance >= CLEAR);

  const begin = useCallback((f: Fault, part: Part | null) => {
    clearTimeout(timer.current); setFault(f); setBroken(part); setReplies([]); setPressed(null); setGuess(null); setCopied(false); setPhase("act");
    scene.current?.act(f);
    timer.current = window.setTimeout(() => { scene.current?.suspects(suspects(f, []), CLEAR); setPhase("ask"); }, calm.current ? 0 : 2500);
  }, []);
  const show = useCallback((f: Fault, all: Reply[]) => {
    const now = suspects(f, all);
    if (next(f, all)) { scene.current?.suspects(now, CLEAR); setPhase("ask"); } else { scene.current?.guilty(worst(now).part); setPhase("found"); }
  }, []);
  const reply = useCallback((answer: Answer) => { if (!question) return; const all = [...replies, { question, answer }]; setPressed(null); setReplies(all); show(fault, all); }, [question, replies, fault, show]);
  const undo = () => { const all = replies.slice(0, -1); setBroken(null); setReplies(all); show(fault, all); };
  const idle = () => { clearTimeout(timer.current); setPhase("idle"); setText(""); setGuess(null); scene.current?.rest(); };

  useEffect(() => {
    calm.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = canvas.current!;
    const place = (labels: Label[], [cx, cy]: [number, number]) => {
      const seen = new Set<Part>();
      for (const l of labels) { const tag = tags.current.get(l.part); if (!tag) continue; seen.add(l.part); const half = tag.offsetWidth / 2 + 4, x = Math.max(half, Math.min(el.clientWidth - half, l.x)); tag.style.transform = `translate(${x.toFixed(1)}px, ${l.y.toFixed(1)}px) translate(-50%, ${l.above ? -100 : 0}%)`; tag.style.opacity = String(l.on); }
      for (const [part, tag] of tags.current) if (!seen.has(part)) tag.style.opacity = "0";
      if (cabin.current) cabin.current.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
    };
    const fit = () => {
      const s = scene.current, w = el.clientWidth; if (!s || !w) return;
      const wide = window.matchMedia("(min-width: 960px)").matches, box = panel.current!.getBoundingClientRect(), from = el.getBoundingClientRect().left;
      s.stage = { left: wide ? Math.max(0, (box.right - from) / w - 0.012) : 0, tall: !wide && w / el.clientHeight < 1.05 };
      s.wake();
    };
    const open = () => { try { const s = new Scene(el); s.calm = calm.current; s.onLabels = place; scene.current = s; setNoScene(false); fit(); } catch { setNoScene(true); } };
    // If the graphics chip gives up, the questions go on and the crane comes back as soon as it can.
    const lost = (e: Event) => { e.preventDefault(); scene.current?.stop(); scene.current = null; setNoScene(true); };
    el.addEventListener("webglcontextlost", lost); el.addEventListener("webglcontextrestored", open);
    const w = window as unknown as Record<string, unknown>;
    queueMicrotask(() => { open(); setCanHear(!!(w.SpeechRecognition ?? w.webkitSpeechRecognition)); begin(FIRST.fault, calm.current ? null : FIRST.part); });
    const watch = new ResizeObserver(fit); watch.observe(el);
    return () => { watch.disconnect(); clearTimeout(timer.current); el.removeEventListener("webglcontextlost", lost); el.removeEventListener("webglcontextrestored", open); scene.current?.stop(); scene.current = null; ear.current?.stop(); };
  }, [begin]);

  // While you watch, the site answers by itself.
  useEffect(() => {
    if (!broken || !question) return;
    const answer = plain(question, broken), a = window.setTimeout(() => setPressed(answer), 1700), b = window.setTimeout(() => reply(answer), 2250);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [broken, question, reply]);

  const read = (said: string) => {
    const other = script(said); if (other) setLang(other);
    const u = understand(said); if (u.fault) begin(u.fault, null); else setGuess(u.near);
  };
  const listen = () => {
    if (hears) { ear.current?.stop(); return; }
    const w = window as unknown as Record<string, new () => Listener>, Ear = w.SpeechRecognition ?? w.webkitSpeechRecognition, e = new Ear();
    e.lang = LANGS.find((l) => l.id === lang)!.speech; e.interimResults = false;
    e.onresult = (r) => { const said = r.results[0][0].transcript; setText(said); read(said); }; e.onend = () => setHears(false); e.onerror = () => setHears(false);
    ear.current = e; setHears(true); e.start();
  };
  const copy = async () => { try { await navigator.clipboard.writeText(card(fault, replies, top.part, top.chance)); setCopied(true); } catch { setCopied(false); } };
  const breakIt = (part: Part) => { begin(faultOf(part), part); stage.current?.scrollIntoView({ behavior: calm.current ? "auto" : "smooth", block: "start" }); };
  const s = spare(top.part), sure = Math.round(top.chance * 100);

  return (
    <>
      <section className={styles.stage} ref={stage} data-off={noScene} aria-label="The crane">
        <div className={styles.view}>
        <canvas ref={canvas} aria-hidden="true" hidden={noScene}
          onPointerDown={(e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (drag.current === null) return; scene.current?.turnBy((drag.current - e.clientX) * 0.005); drag.current = e.clientX; }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
        <div className={styles.tags} aria-hidden="true">
          {PARTS.map((p) => { const chance = list.find((l) => l.part === p)?.chance ?? 0; return <p key={p} ref={(el) => { if (el) tags.current.set(p, el); else tags.current.delete(p); }} dir={dir}><b>{pick(PART_NAMES[p], lang)}</b>{chance > 0 && <span>{Math.round(chance * 100)}%</span>}</p>; })}
          <p ref={cabin} className={styles.shout} data-on={phase === "act"} dir={dir}><span>{fault === "wrongLoad" ? <Numbers /> : pick(FAULT_NAMES[fault], lang)}</span></p>
        </div>
        {noScene && <p className={styles.sorry}>Your browser cannot show the 3D crane. The questions still work.</p>}
        </div>

        <div className={styles.side} ref={panel}>
          <header>
            <h1>The guilty part</h1>
            <p>A crane stops on a site far from the workshop. Every part in the air could be the cause. Each answer sends the innocent parts home, until one is left.</p>
          </header>

          <div className={styles.langs} role="group" aria-label="Language">{LANGS.map((l) => <button type="button" key={l.id} lang={l.id} aria-pressed={lang === l.id} onClick={() => setLang(l.id)}>{l.name}</button>)}</div>

          <div className={styles.balloon} dir={dir} lang={lang} aria-live="polite" data-phase={phase}>
            {phase === "idle" ? (
              <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) read(text); }}>
                <label htmlFor="say">{t("say")}</label>
                <div className={styles.line}>
                  <input id="say" value={text} onChange={(e) => { setText(e.target.value); setGuess(null); }} placeholder={t("hint")} autoComplete="off" dir="auto" />
                  {canHear && <button type="button" onClick={listen} aria-pressed={hears}>{hears ? t("listening") : t("speak")}</button>}
                  <button type="submit" className={styles.go}>{t("ask")}</button>
                </div>
                <p className={styles.small}>{guess ? t("unclear") : t("or")}</p>
                <ul>{(guess?.length ? guess : FAULTS).map((f) => <li key={f}><button type="button" onClick={() => begin(f, null)}>{pick(FAULT_NAMES[f], lang)}</button></li>)}</ul>
              </form>
            ) : phase === "found" ? (
              <>
                <p className={styles.small}>{top.part === "ground" ? t("noPart") : sure >= 80 ? t("take") : t("likely")}</p>
                <h2>{pick(PART_NAMES[top.part], lang)} <em>{sure}% {t("sure")}</em></h2>
                <p>{t("safe")} {pick(FIXES[top.part], lang)}</p>
                {top.part !== "ground" && <p>{s.left} {t("stock")} {pick(STORE_NAMES[s.store], lang)}, {s.minutes} {t("road")}</p>}
                <div className={styles.keys}><button type="button" className={styles.go} onClick={idle}>{t("again")}</button><button type="button" onClick={copy}>{copied ? t("copied") : t("copy")}</button></div>
                {lang !== "en" && <p className={styles.small}>{t("office")}</p>}
              </>
            ) : (
              <>
                <p className={styles.small}>{t("site")}{question ? `: ${pick(FAULT_NAMES[fault], lang)}` : ""}</p>
                <h2>{pick(question ? ASKS[question] : FAULT_NAMES[fault], lang)}</h2>
                <div className={styles.keys} data-wait={!question}>{ANSWERS.map((a) => <button type="button" key={a} disabled={!question} data-pressed={pressed === a} onClick={() => { setBroken(null); reply(a); }}>{t(a)}</button>)}</div>
                <div className={styles.foot}>
                  <p>{question ? `${out.length} ${out.length === 1 ? t("one") : t("left")}` : " "}</p>
                  {broken ? <button type="button" onClick={() => setBroken(null)}>{t("mine")}</button> : replies.length > 0 && <button type="button" onClick={undo}>{t("back")}</button>}
                  <button type="button" onClick={idle}>{t("again")}</button>
                </div>
              </>
            )}
          </div>
          {phase !== "idle" && replies.length > 0 && <ol className={styles.trail} dir={dir} lang={lang}>{replies.map((r) => <li key={r.question}><span>{pick(ASKS[r.question], lang)}</span> <b>{t(r.answer)}</b></li>)}</ol>}
        </div>

        <ul className={styles.hidden}>{phase === "ask" && out.map((o) => <li key={o.part}>{pick(PART_NAMES[o.part], lang)} {Math.round(o.chance * 100)}%</li>)}</ul>
      </section>

      <section className={styles.break} aria-labelledby="break">
        <div>
          <h2 id="break">Break it yourself</h2>
          <p>Choose a part. The crane will act broken, and the page has to find out which one you chose. It only gets the answers.</p>
        </div>
        <ul dir={dir} lang={lang}>{PARTS.map((p) => <li key={p}><button type="button" aria-pressed={phase !== "idle" && broken === p} onClick={() => breakIt(p)}>{pick(PART_NAMES[p], lang)}</button></li>)}</ul>
      </section>
    </>
  );
}
