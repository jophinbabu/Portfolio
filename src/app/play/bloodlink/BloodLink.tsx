"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DONORS, judge, PARTS, refuse, say, TESTS, WARDS, type Donor, type Part, type Patient, type Verdict } from "./lib/rules";
import { Scene } from "./lib/scene";
import styles from "./blood.module.css";

type Step = "donor" | "give" | "spin" | "split" | "test" | "issue" | "trace";
const STEPS: { id: Step; name: string }[] = [
  { id: "donor", name: "Donor" }, { id: "give", name: "Donation" }, { id: "spin", name: "Separation" }, { id: "test", name: "Tests" }, { id: "issue", name: "Patient" }, { id: "trace", name: "Record" },
];
const TITLES: Record<Step, string> = { donor: "Who can give today?", give: "Donation", spin: "Separation", split: "Separation", test: "Tests", issue: "Who gets this bag?", trace: "The whole journey" };
type Given = Partial<Record<Part, Patient>>;
const donorOf = (d: Donor) => `${/^[AO]/.test(d.group.abo) ? "an" : "a"} ${say(d.group)} donor`;
const clock = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export default function BloodLink() {
  const [step, setStep] = useState<Step>("donor");
  const [donor, setDonor] = useState<Donor | null>(null);
  const [refused, setRefused] = useState<string[]>([]);
  const [filled, setFilled] = useState(false);
  const [spun, setSpun] = useState(0);
  const [splitting, setSplitting] = useState(false);
  const [done, setDone] = useState(0); // tests finished
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const [early, setEarly] = useState(false);
  const [part, setPart] = useState<Part>("red");
  const [asked, setAsked] = useState<Patient | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [given, setGiven] = useState<Given>({});
  const [tried, setTried] = useState<string[]>([]); // mistakes the app stopped
  const [noScene, setNoScene] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<Scene | null>(null), head = useRef<HTMLHeadingElement>(null), shop = useRef<HTMLElement>(null), answer = useRef<HTMLDivElement>(null);
  const calm = useRef(false), timers = useRef<number[]>([]), moved = useRef(false);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, calm.current ? 0 : ms)); };
  const wipe = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  useEffect(() => {
    calm.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = canvas.current!;
    try {
      const s = new Scene(el); s.calm = calm.current; scene.current = s;
      s.onFilled = () => setFilled(true); s.onSpin = setSpun; s.onSpun = () => setStep("split"); s.onSplit = () => setStep("test");
      const watch = new ResizeObserver(() => s.resize()); watch.observe(el);
      return () => { watch.disconnect(); s.stop(); scene.current = null; timers.current.forEach(clearTimeout); };
    } catch { queueMicrotask(() => setNoScene(true)); }
  }, []);

  // After a step, the heading of the panel gets the focus, so a keyboard or a screen reader is in the right place.
  useEffect(() => { if (!moved.current) { moved.current = step !== "donor"; if (!moved.current) return; } head.current?.focus({ preventScroll: true });
    if (window.matchMedia("(max-width: 899px)").matches) shop.current?.scrollIntoView({ behavior: calm.current ? "auto" : "smooth", block: "start" });
  }, [step, part]);
  // On a phone the answer can land below the screen.
  useEffect(() => { if (verdict) answer.current?.scrollIntoView({ behavior: calm.current ? "auto" : "smooth", block: "nearest" }); }, [verdict]);

  const stop = (id: string) => setTried((t) => (t.includes(id) ? t : [...t, id]));
  const choose = (d: Donor) => {
    if (refuse(d)) { setRefused((r) => (r.includes(d.id) ? r : [...r, d.id])); stop(`donor-${d.id}`); return; }
    setDonor(d); setFilled(false); setSpun(0); setSplitting(false); setStep("give");
    if (scene.current) scene.current.fill(say(d.group)); else setFilled(true);
  };
  const hold = (on: boolean) => { if (scene.current) scene.current.spin(on); else if (on) { setSpun(1); setStep("split"); } };
  const split = () => { setSplitting(true); if (scene.current) scene.current.split(); else setStep("test"); };
  const run = (fail: boolean) => {
    wipe(); setEarly(false); setFailed(false); setRunning(true); setDone(0); scene.current?.tests("wait");
    const last = fail ? 3 : TESTS.length;
    for (let i = 1; i <= last; i++) later(() => setDone(i), 420 * i);
    later(() => { setRunning(false); setFailed(fail); scene.current?.tests(fail ? "bad" : "clear"); }, 420 * last + 250);
  };
  const open = (p: Part) => { wipe(); setPart(p); setAsked(null); setVerdict(null); scene.current?.pick(p); };
  const ask = (p: Patient) => {
    wipe(); const v = judge(part, donor!.group, p, WARDS[donor!.id][part]);
    setAsked(p); setVerdict(null); scene.current?.look(v.clumps);
    later(() => { setVerdict(v); if (v.kind !== "fits") stop(`${part}-${p.id}`); }, 1500);
  };
  const issue = () => {
    const all = { ...given, [part]: asked! }; setGiven(all); scene.current?.issue(part);
    const next = PARTS.find((x) => !all[x.id]);
    if (next) open(next.id); else { setAsked(null); setVerdict(null); setStep("trace"); scene.current?.trace({ red: all.red!.who, platelets: all.platelets!.who, plasma: all.plasma!.who }); }
  };
  const again = useCallback(() => {
    timers.current.forEach(clearTimeout); setStep("donor"); setDonor(null); setRefused([]); setFilled(false); setSpun(0); setDone(0); setFailed(false); setRunning(false); setEarly(false); setPart("red"); setAsked(null); setVerdict(null); setGiven({}); setTried([]); scene.current?.reset("");
  }, []);

  const here = STEPS.findIndex((s) => s.id === (step === "split" ? "spin" : step)), clear = done === TESTS.length && !running && !failed, bag = PARTS.find((p) => p.id === part)!;
  const wait = !verdict && !!asked;

  return (
    <section className={styles.shop} ref={shop} aria-label="The blood bank">
      <div className={styles.stage} data-off={noScene}>
        <canvas ref={canvas} aria-hidden="true" hidden={noScene} />
        {step === "donor" && !noScene && <p className={styles.hint}>An empty bag. It needs a donor.</p>}
        {noScene && <p className={styles.hint}>Your browser cannot draw the bag. Everything else works.</p>}
        {step === "issue" && <p className={styles.hint} data-low="true">{asked ? (part === "red" ? "Cells from the bag in the patient's plasma" : "The patient's cells in what this bag contains") : "The microscope is ready. Choose a patient."}</p>}
      </div>

      <div className={styles.phone}>
        <div className={styles.bar}><b>BloodLink</b><span>{tried.length ? `${tried.length} ${tried.length === 1 ? "mistake" : "mistakes"} stopped` : "Demo hospital"}</span></div>
        <ol className={styles.steps} aria-label="Steps">{STEPS.map((s, i) => <li key={s.id} aria-current={i === here ? "step" : undefined} data-past={i < here}>{s.name}</li>)}</ol>

        <div className={styles.body}>
          <h2 ref={head} tabIndex={-1}>{TITLES[step]}</h2>

          {step === "donor" && (
            <>
              <p>Four people came this morning. Two of them should not give blood today. Tap someone you would choose.</p>
              <ul className={styles.people}>
                {DONORS.map((d) => { const no = refused.includes(d.id) ? refuse(d) : null; return (
                  <li key={d.id}>
                    <button type="button" onClick={() => choose(d)} data-no={!!no}>
                      <b>{d.name}</b><strong>{say(d.group)}</strong>
                      <span>{d.sex}, {d.age}</span>
                      <span data-mark={no?.field === "hb"}>Haemoglobin {d.hb.toFixed(1)}</span>
                      <span data-mark={no?.field === "kg"}>{d.kg} kg</span>
                      <span data-mark={no?.field === "last"}>Last gave: {d.last}</span>
                    </button>
                    {no && <p role="status"><b>Not today.</b> {no.text}</p>}
                  </li>
                ); })}
              </ul>
            </>
          )}

          {step === "give" && donor && (
            <>
              <p>{donor.name} gives 450 ml. It takes about ten minutes, and here about five seconds.</p>
              <dl className={styles.facts}><div><dt>Group</dt><dd>{say(donor.group)}</dd></div><div><dt>Haemoglobin</dt><dd>{donor.hb.toFixed(1)} g/dL</dd></div><div><dt>Unit number</dt><dd>D-1042</dd></div></dl>
              <button type="button" className={styles.go} disabled={!filled} onClick={() => setStep("spin")}>{filled ? "Put the bag in the centrifuge" : "Filling the bag"}</button>
            </>
          )}

          {(step === "spin" || step === "split") && (
            <>
              <p>{step === "spin" ? "Blood is a mix. When it spins fast, the heavy red cells go down and the yellow plasma stays on top." : "Red cells below, plasma on top, and a thin pale line of platelets in between. Each part helps a different patient."}</p>
              <div className={styles.meter} role="progressbar" aria-label="Separated" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(spun * 100)}><i style={{ transform: `scaleX(${spun})` }} /></div>
              {step === "spin"
                ? <button key="spin" type="button" className={styles.go} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold(true); }} onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)} onContextMenu={(e) => e.preventDefault()} onClick={(e) => { if (e.detail === 0) hold(true); }}>Hold to spin</button>
                : <button key="split" type="button" className={styles.go} disabled={splitting} onClick={split}>{splitting ? "Moving the parts" : "Split it into three bags"}</button>}
            </>
          )}

          {step === "test" && (
            <>
              <p>{failed ? "One test found something. All three bags came from this donor, so all three are locked and thrown away. A doctor speaks with the donor in private." : clear ? "All five tests are clear. The three bags are open for patients." : "The bags look fine, but nobody can use them yet. India asks for five tests on every donation."}</p>
              <ul className={styles.tests}>{TESTS.map((t, i) => { const bad = failed && i === 2, ok = i < done && !bad; return <li key={t} data-state={bad ? "bad" : ok ? "ok" : "wait"}><span>{t}</span><b>{bad ? "Found" : ok ? "Clear" : running && i === done ? "Testing" : "Waiting"}</b></li>; })}</ul>
              {early && !running && !done && <p className={styles.result} data-kind="stop" role="status"><b>Stopped.</b> The tests are not done. The app does not let anyone take these bags.</p>}
              {clear ? <><button type="button" className={styles.go} onClick={() => { setStep("issue"); open("red"); }}>Find three patients</button><button type="button" className={styles.link} onClick={() => run(true)}>What if one test fails?</button></>
                : failed ? <button type="button" className={styles.go} onClick={() => run(false)}>Go back to the healthy donor</button>
                : <><button type="button" className={styles.go} disabled={running} onClick={() => run(false)}>{running ? "Testing" : "Run the tests"}</button>{!running && <button type="button" className={styles.link} onClick={() => { setEarly(true); stop("early"); }}>Give them to patients now</button>}</>}
            </>
          )}

          {step === "issue" && donor && (
            <>
              <div className={styles.tabs} role="group" aria-label="The three bags">{PARTS.map((p) => <button type="button" key={p.id} data-part={p.id} aria-pressed={part === p.id} disabled={!!given[p.id]} onClick={() => open(p.id)}><b>{p.name}</b><span>{given[p.id] ? "Given" : p.lasts}</span></button>)}</div>
              <p>{bag.name} from {donorOf(donor)}. {part === "red" ? "Try to give them to the wrong patient." : part === "platelets" ? "Now the rule turns around. Try it." : "The last bag."}</p>
              <ul className={styles.wards}>{WARDS[donor.id][part].map((p) => <li key={p.id}><button type="button" aria-pressed={asked?.id === p.id} disabled={wait} onClick={() => ask(p)}><b>{p.who}</b><strong>{say(p.group)}</strong><span>{p.why}</span></button></li>)}</ul>
              <div className={styles.answer} ref={answer}>
              <div aria-live="polite">
                {wait && <p className={styles.result}>Looking at the cells</p>}
                {verdict && <p className={styles.result} data-kind={verdict.kind}><b>{verdict.title}.</b> {verdict.text}</p>}
              </div>
              {verdict?.kind === "fits" && <button type="button" className={styles.go} onClick={issue}>Give the bag to this patient</button>}
              </div>
            </>
          )}

          {step === "trace" && donor && (
            <>
              <p>One donor, three patients. {tried.length ? `The app stopped ${tried.length} ${tried.length === 1 ? "mistake" : "mistakes"} on the way.` : "You made no mistakes. Next time, try to make one."} If a patient feels unwell, the hospital can follow this record back to the first minute.</p>
              <ol className={styles.record}>
                {[[550, "Checks passed", `${donor.name}, haemoglobin ${donor.hb.toFixed(1)}`], [562, "450 ml collected", "Unit D-1042"], [610, "Separated", "Red cells, platelets and plasma"], [795, "Five tests clear", "All three bags unlocked"]].map(([at, what, more]) => <li key={what}><time>{clock(at as number)}</time><b>{what}</b><span>{more}</span></li>)}
                {PARTS.map((p, i) => <li key={p.id} data-part={p.id}><time>{clock(812 + i * 23)}</time><b>{p.name} given</b><span>{given[p.id]?.who}, {say(given[p.id]?.group ?? null) === "?" ? "group not known" : say(given[p.id]!.group)}</span></li>)}
              </ol>
              <button type="button" className={styles.go} onClick={again}>Start with another donor</button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
