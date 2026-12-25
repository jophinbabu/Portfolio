"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Flat from "./Flat";
import { SELLERS, TROUBLES } from "./lib/types.ts";
import type { Result, Side, Trouble } from "./lib/types.ts";
import type { Moment, Shop } from "./lib/scene.ts";
import { aed, boardText, heldText, paidAt, plain, verdict, verdictText } from "./lib/words.ts";
import { recorded } from "./usePython.ts";
import type { usePython } from "./usePython.ts";
import styles from "./pay.module.css";

const SIDES: { id: Side; name: string }[] = [{ id: "quick", name: "The quick version" }, { id: "careful", name: "The careful version" }];
const CALM = "(prefers-reduced-motion: reduce)";
type Now = Omit<Moment, "side">;
const START: Now = { run: 0, sent: 0, ended: false };
const endOf = (r: Result, side: Side): Now => {
  const { story } = r[side];
  return { run: story.length - 1, sent: story.at(-1)!.sent.length, ended: true };
};
const watchCalm = (tell: () => void) => { const m = matchMedia(CALM); m.addEventListener("change", tell); return () => m.removeEventListener("change", tell); };

export default function Counter({ python, onResult }: { python: ReturnType<typeof usePython>; onResult: (r: Result) => void }) {
  const hero = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const glass = { quick: useRef<HTMLDivElement>(null), careful: useRef<HTMLDivElement>(null) };
  const shop = useRef<Shop | null>(null);
  const [view, setView] = useState<"loading" | "3d" | "flat">("loading");
  const [troubles, setTroubles] = useState<Trouble[]>(["twice"]);
  const [result, setResult] = useState<Result>(() => recorded(["twice"]));
  const [now, setNow] = useState<Record<Side, Now>>({ quick: START, careful: START });
  const calm = useSyncExternalStore(watchCalm, () => matchMedia(CALM).matches, () => false);
  const turn = useRef(0);
  const { state, play } = python;

  const show = useCallback((next: Result, still: boolean) => {
    setResult(next);
    onResult(next);
    const stories = { quick: next.quick.story, careful: next.careful.story };
    if (shop.current) {
      setNow({ quick: START, careful: START });
      shop.current.play(stories, next.wanted!, still);
    } else setNow({ quick: endOf(next, "quick"), careful: endOf(next, "careful") });
  }, [onResult]);

  const run = useCallback(async (chosen: Trouble[]) => {
    const mine = ++turn.current;
    const next = state.phase === "ready" ? await play(chosen).catch(() => recorded(chosen)) : recorded(chosen);
    if (mine === turn.current) show(next, calm);
  }, [state.phase, play, show, calm]);

  const toggle = (id: Trouble) => {
    const chosen = troubles.includes(id) ? troubles.filter((t) => t !== id) : [...troubles, id];
    setTroubles(chosen);
    void run(chosen);
  };

  // Build the counter once. The first show starts by itself.
  const first = useRef(() => {});
  useEffect(() => { first.current = () => show(recorded(["twice"]), calm); });
  useEffect(() => {
    let gone = false, watch: ResizeObserver | null = null;
    (async () => {
      const { Shop } = await import("./lib/scene.ts");
      await document.fonts.load("40px 'Bowlby One'").catch(() => {});
      if (gone || !canvas.current) return;
      const made = new Shop(canvas.current);
      await made.load("/demos/pay-once/coins.bin");
      if (gone) return made.dispose();
      const measure = () => {
        const box = hero.current?.getBoundingClientRect();
        if (!box) return;
        const frames = SIDES.map(({ id }) => {
          const r = glass[id].current!.getBoundingClientRect();
          return { left: r.left - box.left, top: r.top - box.top, width: r.width, height: r.height };
        });
        const second = glass.careful.current!.parentElement!.getBoundingClientRect().top - box.top;
        made.layout(Math.round(box.width), Math.round(box.height), frames, Math.round(second - 12));
      };
      made.onMoment = ({ side, ...moment }) => setNow((old) => ({ ...old, [side]: moment }));
      shop.current = made;
      measure();
      watch = new ResizeObserver(measure);
      watch.observe(hero.current!);
      setView("3d");
      first.current();
    })().catch(() => { if (!gone) { shop.current = null; setView("flat"); first.current(); } });
    return () => { gone = true; watch?.disconnect(); shop.current?.dispose(); shop.current = null; };
    // The counter is built once. The refs never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className={styles.hero} ref={hero} aria-labelledby="title">
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" data-on={view === "3d"} />
      <div className={styles.intro}>
        <h1 id="title">Try to make it pay twice</h1>
        <p>Once a week, one job pays every seller on a marketplace. Here are two versions of that job. Give them trouble and watch the coins.</p>
        <p>The white line is what each seller should get. A red coin is money sent by mistake.</p>
      </div>
      <div className={styles.troubles} role="group" aria-label="Trouble for both jobs">
        {TROUBLES.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={troubles.includes(id)} onClick={() => toggle(id)}>{name}</button>
        ))}
      </div>
      <p className={styles.engine}>
        <button type="button" className={styles.again} onClick={() => void run(troubles)}>Run both again</button>
        <span role="status">
          {state.phase === "ready" ? `Both jobs run as real Python ${state.version} in this tab.`
            : state.phase === "failed" ? "Python could not start in this browser, so you see saved results of the same code."
            : "Python is loading. Until then you see saved results of the same code."}
        </span>
      </p>
      <div className={styles.sides}>
        {SIDES.map(({ id, name }) => {
          const { story } = result[id], at = now[id];
          const run = story[at.run] ?? story[0], over = at.ended && at.run === story.length - 1;
          const paid = paidAt(story, at);
          const sum = verdict(result[id].paid, result.wanted!);
          const dark = at.ended && run.end === "cut";
          return (
            <div key={id} className={styles.side} data-side={id} data-dark={dark}>
              <div className={styles.board}>
                <h2>{name}</h2>
                <p>{boardText(run, at.run, story.length, at.ended)}</p>
              </div>
              <div className={styles.glass} ref={glass[id]}>{view === "flat" && <Flat paid={result[id].paid} wanted={result.wanted!} />}</div>
              <div className={styles.rail}>
                <ul className={styles.tickets}>
                  {SELLERS.map((seller) => {
                    const wanted = result.wanted![seller], gap = paid[seller] - wanted;
                    const held = id === "careful" ? heldText(result, seller) : null;
                    return (
                      <li key={seller} data-wrong={over && gap !== 0}>
                        <span className={styles.shop}>{seller}</span>
                        <b>{plain(paid[seller])}</b>
                        <small>{!over || gap === 0 ? `of AED ${plain(wanted)}` : gap > 0 ? `${plain(gap)} too much` : `${plain(-gap)} missing`}</small>
                        {over && held && <small className={styles.held}>{held}</small>}
                      </li>
                    );
                  })}
                </ul>
                <p className={styles.verdict} data-wrong={sum.over + sum.under > 0} data-on={over}>{over ? verdictText(sum) : "\u00a0"}</p>
              </div>
            </div>
          );
        })}
      </div>
      <p className={styles.srOnly} role="status">{`Quick version: ${verdictText(verdict(result.quick.paid, result.wanted!))}. Careful version: ${verdictText(verdict(result.careful.paid, result.wanted!))}. The sellers should get ${aed(SELLERS.reduce((s, x) => s + result.wanted![x], 0))} in total.`}</p>
    </section>
  );
}
