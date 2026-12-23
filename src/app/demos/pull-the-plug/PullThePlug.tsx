"use client";

import { useEffect, useRef, useState } from "react";
import Agent from "./Agent";
import EveryMoment from "./EveryMoment";
import Journal from "./Journal";
import Outside from "./Outside";
import Plug from "./Plug";
import { cutPower, decide, finished, raisePrice, restorePower, runFor, start, stepOf, tick, waitingForBuyer, WORLD, type Entry, type Run, type World } from "./lib/engine.ts";
import styles from "./plug.module.css";

interface State { run: Run; started: boolean; did: string; said: string }
const fresh = (safe: boolean): State => ({ run: start(safe), started: false, did: "", said: "Ready to buy the seal kit. Start it, then pull the plug whenever you like." });

const STORE = "pull-the-plug-1";
/** The journal and the outside world are saved. The agent's memory is not, so closing the tab is a real power cut. */
function save(s: State) {
  try {
    if (s.run.safe && s.started && !finished(s.run)) localStorage.setItem(STORE, JSON.stringify({ world: s.run.world, journal: s.run.journal }));
    else localStorage.removeItem(STORE);
  } catch { /* storage is off, the demo still works */ }
}
function load(): State | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as { world: World; journal: Entry[] } | null;
    if (!saved || !Array.isArray(saved.journal) || saved.world.quotes.length !== WORLD.quotes.length) return null;
    const run: Run = { safe: true, world: saved.world, journal: saved.journal, memory: null };
    stepOf(run);
    return { run, started: true, did: "", said: "You left this page halfway through, so the agent lost its memory. Its journal was saved." };
  } catch { return null; }
}

export default function PullThePlug() {
  const [state, setState] = useState<State>(() => fresh(true));
  const loaded = useRef(false);
  const screen = useRef<HTMLDivElement>(null);
  const socket = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  const { run, started, did } = state;
  const on = run.memory !== null;
  const over = on && finished(run);
  const waiting = on && !over && waitingForBuyer(run);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      loaded.current = true;
      const saved = load();
      if (saved) setState(saved);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  // When the socket is scrolled out of view, a second button takes its place.
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { threshold: 0.35 });
    watch.observe(socket.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => { if (loaded.current) save(state); }, [state]);

  useEffect(() => {
    if (!started || !on || waiting || over) return;
    // A little longer at the dangerous moment, so there is time to pull the plug.
    const timer = setTimeout(() => setState((s) => ({ ...s, ...tick(s.run) })), did === "placed the order" ? 3200 : 1250);
    return () => clearTimeout(timer);
  }, [run, started, on, waiting, over, did]);

  const plug = () => setState((s) => (s.run.memory
    ? { ...s, run: cutPower(s.run), said: s.did ? `Power cut right after it ${s.did}.` : "Power cut." }
    : { ...s, run: restorePower(s.run), did: "", said: !s.started ? "Power is back. Ready to start." : s.run.safe ? "Power is back. The agent reads its journal before it does anything." : "Power is back. The agent remembers nothing, so it starts from the top." }));

  const replay = (safe: boolean, after: number) => {
    const t = runFor(start(safe), after);
    setState({ run: cutPower(t.run), started: true, did: "", said: `Power cut right after it ${t.did.at(-1)}. Plug it back in to see what it does.` });
    screen.current?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <>
      <header className={styles.hero}>
        <div className={styles.heroIn}>
          <div>
            <h1>Pull the plug</h1>
            <p>This agent is buying a spare part. Cut its power at any moment. It picks up where it stopped and never orders twice.</p>
          </div>
          <div ref={socket}><Plug on={on} urgent={did === "placed the order"} onClick={plug} /></div>
        </div>
      </header>

      <div className={styles.desk} data-clarity-mask="true">
        <div ref={screen} className={styles.agent}>
          <Agent
            run={run}
            started={started}
            said={state.said}
            waiting={waiting}
            over={over}
            onStart={() => setState({ ...state, started: true })}
            onAgain={() => setState(fresh(run.safe))}
            onDecide={(q) => setState((s) => ({ ...s, run: decide(s.run, q), said: "The buyer has decided." }))}
            onMode={(safe) => setState(fresh(safe))}
          />
        </div>
        <Outside run={run} onRaise={(q) => setState((s) => ({ ...s, run: raisePrice(s.run, q) }))} />
        <Journal run={run} />
        <EveryMoment onReplay={replay} />
      </div>
      {away && started && !over && <button type="button" className={styles.floating} onClick={plug}>{on ? "Pull the plug" : "Plug it back in"}</button>}
    </>
  );
}
