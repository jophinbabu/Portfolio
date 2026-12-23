"use client";

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import Files from "./Files";
import Stitched from "./Stitched";
import Thread, { type Run, type Tail } from "./Thread";
import { CLAIMS, claim, disagree, meeting, money, run as check, type Checked, type ClaimId } from "./lib/check";
import { edited, isApproved, log, pending, reduce, START, status } from "./lib/review";
import { allKeys, read, rowName, type FileId, type Key } from "./lib/room";
import styles from "./threads.module.css";

const FILES: FileId[] = ["sales", "contracts", "profit", "survey"];
const filesOf = (cells: Key[]) => FILES.filter((f) => cells.some((k) => k.startsWith(`${f}/`)));
/** From this width the claims and the files stand side by side. The style sheet uses the same number. */
const WIDE = 1240;
const WORD = { new: "Not checked yet", again: "The evidence changed. Pull again", holds: "Holds", fails: "Came apart" } as const;

function Knot() {
  return <svg className={styles.knot} viewBox="0 0 40 24" aria-hidden="true"><path d="M2 12C10 12 13 4 20 4s9 6 3 11-14 2-10-4 14-7 17-3-1 4 8 4" /></svg>;
}

/** Works out where the pulled thread goes: down one column, up the next, through every cell that was read. */
function route(bench: HTMLElement, id: ClaimId, cells: Key[]): Run | null {
  const zero = bench.getBoundingClientRect(), narrow = window.innerWidth < WIDE;
  const tail = bench.querySelector(`[data-tail="${id}"]`)?.getBoundingClientRect();
  const tables = [...bench.querySelectorAll("table")].map((t) => t.getBoundingClientRect());
  const columns = new Map<string, { x: number; top: number; bottom: number; mids: number[]; high: number; low: number }>();
  for (const k of cells) {
    const cell = bench.querySelector(`[data-cell="${k}"]`), r = cell?.getBoundingClientRect(), t = cell?.closest("table")?.getBoundingClientRect();
    if (!r || !t) continue;
    const [file, , column] = k.split("/"), name = `${file}/${column}`;
    const c = columns.get(name) ?? { x: r.left - zero.left + 7, top: Infinity, bottom: -Infinity, mids: [], high: t.top - zero.top + 7, low: Math.max(...tables.filter((o) => Math.abs(o.top - t.top) < 20).map((o) => o.bottom)) - zero.top + 2 };
    const top = r.top - zero.top, mid = top + r.height / 2;
    c.top = Math.min(c.top, top); c.bottom = Math.max(c.bottom, top + r.height); c.mids.push(mid);
    columns.set(name, c);
  }
  const list = [...columns.values()].sort((a, b) => (Math.abs(a.top - b.top) > 200 ? a.top - b.top : a.x - b.x));
  if (!tail || !list.length) return null;
  const first = list[0], sx = tail.left - zero.left, sy = tail.top - zero.top, enter = first.top - 2;
  const shelf = Math.min(...tables.map((t) => t.top)) - zero.top - 9;
  const gutter = bench.querySelector("[data-proof]")!.getBoundingClientRect().left - zero.left - 20;
  // Out to the gap between cloth and files, along the top of the files, then down into the first column.
  const up = shelf < sy ? -1 : 1, bend = Math.min(26, Math.abs(shelf - sy) / 2);
  let cloth = narrow
    ? `M${first.x} ${first.top - 26}V${enter}`
    : `M${sx} ${sy}C${sx + (gutter - sx) * 0.5} ${sy + 34} ${gutter} ${sy + 20} ${gutter} ${sy + up * bend}L${gutter} ${shelf - up * bend}Q${gutter} ${shelf} ${gutter + 26} ${shelf}L${first.x - 24} ${shelf}Q${first.x} ${shelf} ${first.x} ${shelf + 24}V${enter}`;
  let paper = "", whole = cloth;
  let down = true;
  list.forEach((c, i) => {
    const from = down ? c.top - 2 : c.bottom + 2, end = down ? c.bottom + 2 : c.top - 2;
    paper += `M${c.x} ${from}V${end}`; whole += `V${end}`;
    const next = list[i + 1];
    if (!next) return;
    // A column with one cell sends the thread back the way it came. Threads change columns outside the table, so they never cross a number.
    const back = c.mids.length === 1 && i > 0, low = back ? !down : down, out = low ? c.low : c.high;
    cloth += `M${c.x} ${back ? from : end}V${out}`; whole += `V${out}`;
    const nextLow = Math.abs(next.low - out) < Math.abs(next.high - out), into = nextLow ? next.low : next.high, inside = nextLow ? next.bottom + 2 : next.top - 2;
    const side = next.x > c.x ? 9 : -9;
    const curve = !low && !nextLow && Math.abs(into - out) < 20
      ? `Q${c.x} ${out - 9} ${c.x + side} ${out - 9}L${next.x - side} ${into - 9}Q${next.x} ${into - 9} ${next.x} ${into}V${inside}`
      : `C${c.x} ${out + (low ? 26 : -26)} ${next.x} ${into + (nextLow ? 26 : -26)} ${next.x} ${into}V${inside}`;
    cloth += `M${c.x} ${out}${curve}`; whole += curve;
    down = !nextLow;
  });
  return { id, cloth, paper, whole, ticks: list.flatMap((c) => c.mids.map((y) => `M${c.x} ${y}h9`)).join("") };
}

export default function LooseThreads() {
  const [s, act] = useReducer(reduce, START);
  const [active, setActive] = useState<ClaimId | null>(null);
  const [play, setPlay] = useState(0);
  const [running, setRunning] = useState(false);
  /** The sentences that are sewn on the cloth right now. */
  const [sewn, setSewn] = useState<Partial<Record<ClaimId, Checked>>>({});
  const [open, setOpen] = useState<FileId[]>(["sales"]);
  const [lines, setLines] = useState<{ run: Run | null; tails: Tail[] }>({ run: null, tails: [] });
  const [hold, setHold] = useState<{ id: ClaimId; x: number; y: number } | null>(null);
  const [times, setTimes] = useState("9");
  const [narrow, setNarrow] = useState(false);
  const bench = useRef<HTMLDivElement>(null), result = useRef<HTMLElement>(null);

  const answer = active ? s.seen[active] ?? null : null;
  const state = active ? status(s, active) : "new";
  const fresh = answer && state !== "again" ? answer : null;
  const used = new Set<Key>(fresh?.cells ?? []);

  const measure = useCallback(() => {
    const el = bench.current;
    if (!el) return;
    const zero = el.getBoundingClientRect();
    const tails = CLAIMS.filter((c) => ["new", "again"].includes(status(s, c.id)) || (running && c.id === active)).filter((c) => c.id !== active || state === "new" || state === "again").flatMap((c): Tail[] => {
      const a = el.querySelector(`[data-tail="${c.id}"]`)?.getBoundingClientRect(), b = el.querySelector(`[data-pull="${c.id}"]`)?.getBoundingClientRect();
      if (!a || !b) return [];
      const x = a.left - zero.left, y = a.top - zero.top;
      const tx = hold?.id === c.id ? hold.x - zero.left : b.left - zero.left + 1, ty = hold?.id === c.id ? hold.y - zero.top : b.top - zero.top + b.height / 2;
      const slack = hold?.id === c.id ? 4 : 13;
      return [{ id: c.id, d: `M${x} ${y}C${x + (tx - x) * 0.3} ${y + slack * 1.6} ${x + (tx - x) * 0.7} ${ty + slack} ${tx} ${ty}` }];
    });
    setNarrow(window.innerWidth < WIDE);
    setLines({ run: active && fresh ? route(el, active, fresh.cells) : null, tails });
  }, [s, active, fresh, hold, running, state]);

  useLayoutEffect(() => {
    const id = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(id);
  }, [measure, open, sewn]);
  useEffect(() => {
    const watch = new ResizeObserver(() => measure());
    if (bench.current) watch.observe(bench.current);
    return () => watch.disconnect();
  }, [measure]);

  const pull = (id: ClaimId) => {
    const next = check(s.room, id);
    act({ do: "pull", id }); setActive(id); setOpen(filesOf(next.cells)); setRunning(true); setPlay((n) => n + 1); setHold(null);
  };
  const arrived = () => {
    setRunning(false);
    const seen = active && s.seen[active];
    if (!seen) return;
    const changed = (sewn[active]?.finding ?? claim(active).says) !== seen.finding;
    setSewn((w) => ({ ...w, [active]: seen }));
    if (window.innerWidth >= WIDE) return;
    // On a phone the evidence is below the claims. Let the stitches come apart first, then go there.
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => result.current?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" }), changed && !calm ? 1900 : 150);
  };
  const pullAll = () => {
    act({ do: "pull-all" });
    const all = Object.fromEntries(CLAIMS.map((c) => [c.id, check(s.room, c.id)])) as Record<ClaimId, Checked>;
    setSewn(all);
    const id = active ?? "biggest";
    setActive(id); setOpen(filesOf(all[id].cells)); setRunning(false); setPlay((n) => n + 1);
  };
  const reset = () => { act({ do: "reset" }); setSewn({}); setActive(null); setOpen(["sales"]); setRunning(false); };
  const save = () => {
    const url = URL.createObjectURL(new Blob([`\uFEFF${log(s)}`], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "evidence-log.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const pulled = CLAIMS.filter((c) => s.seen[c.id]).length, approved = CLAIMS.filter((c) => isApproved(s, c.id)).length;
  const again = CLAIMS.filter((c) => status(s, c.id) === "again");
  const owner = pulled === CLAIMS.length && !again.length && !running ? meeting(s.room) : null;
  const gaps = disagree(s.room), changes = allKeys(s.room).filter((k) => edited(s.room, k));
  const profit = check(s.room, "profit"), profitSeen = Boolean(s.seen.profit) && status(s, "profit") !== "again" && !(running && active === "profit");
  const real = Number(/[\d.]+/.exec(profit.finding)?.[0] ?? 0) * (profit.finding.includes("million") ? 1000 : 1), factor = Number(times);
  const valid = times.trim() !== "" && factor > 0 && factor <= 30, less = Math.round((10800 - real) * factor);

  return (
    <>
      <div className={styles.bench} ref={bench} data-clarity-mask="true">
        <section className={styles.cloth} aria-labelledby="says">
          <h2 id="says">What the seller says</h2>
          <ul>
            {CLAIMS.map((c) => {
              const st = running && active === c.id ? "new" : status(s, c.id), shown = sewn[c.id], fails = shown && !shown.holds;
              return (
                <li key={c.id} data-active={active === c.id} data-state={st}>
                  <Stitched text={shown?.finding ?? c.says} tone={fails ? "white" : "gold"} size={25} tail={c.id} onSettle={measure} />
                  <button type="button" data-pull={c.id} aria-label={`${st === "holds" || st === "fails" ? "Show" : st === "again" ? "Pull again" : "Pull"}: ${c.says}`}
                      onClick={() => pull(c.id)}
                      onPointerDown={(e) => { if (st === "new" || st === "again") { e.currentTarget.setPointerCapture(e.pointerId); setHold({ id: c.id, x: e.clientX, y: e.clientY }); } }}
                      onPointerMove={(e) => { if (hold?.id === c.id) setHold({ id: c.id, x: e.clientX, y: e.clientY }); }}
                      onPointerUp={() => setHold(null)} onPointerCancel={() => setHold(null)}>
                    {st === "holds" || st === "fails" ? "Show" : "Pull"}
                  </button>
                  <p>{isApproved(s, c.id) && st !== "new" && <Knot />}<b>{WORD[st]}{isApproved(s, c.id) && st !== "new" ? ", approved" : ""}.</b>{fails && st !== "again" && ` The seller said: ${c.says}`}</p>
                </li>
              );
            })}
          </ul>
          <div className={styles.tools}>
            <button type="button" className={styles.secondary} onClick={pullAll}>Pull all six</button>
            <span>{pulled} of 6 pulled, {approved} approved</span>
          </div>
        </section>

        <section className={styles.proof} data-proof aria-label="The evidence" ref={result}>
          <div className={styles.result} aria-live="polite" data-state={running ? "new" : state}>
            {!answer && <><h2>Pull a thread</h2><p>It runs to every number behind the claim. A claim that is not true comes apart, and the true sentence is sewn in.</p>
              <ul className={styles.legend}>
                <li><i data-kind="gold" />Gold thread is what the seller says.</li>
                <li><i data-kind="white" />White thread is what the numbers say.</li>
                <li><Knot />A knot means a person approved the answer.</li>
              </ul></>}
            {answer && running && <><h2>Following the thread</h2><p>{answer.cells.length} cells in {filesOf(answer.cells).length === 1 ? "1 file" : `${filesOf(answer.cells).length} files`}.</p></>}
            {answer && !running && state === "again" && (
              <><h2>The evidence changed</h2><p>A number behind this answer is different now, so the old answer no longer counts.</p><button type="button" className={styles.primary} onClick={() => pull(answer.id)}>Pull again</button></>
            )}
            {answer && !running && state !== "again" && (
              <>
                <h2>{answer.holds ? "It holds" : "It came apart"}</h2>
                {!answer.holds && <p>{answer.finding}. The seller said: {claim(answer.id).says}.</p>}
                <dl>{answer.steps.map((x) => <div key={x.text}><dt>{x.text}</dt><dd>{x.value}</dd></div>)}</dl>
                {answer.note && <p className={styles.remark}>{answer.note}</p>}
                <div className={styles.sign}>
                  {isApproved(s, answer.id)
                    ? <p><Knot />Approved at {s.approved[answer.id]!.at}</p>
                    : <button type="button" className={styles.primary} onClick={() => act({ do: "approve", id: answer.id, at: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) })}>Approve this answer</button>}
                  <span>{answer.cells.length} cells read. Evidence code {answer.code}.</span>
                </div>
              </>
            )}
          </div>

          <div className={styles.shelf}>
            <div role="group" aria-label="Files from the seller">
              {FILES.map((f) => <button type="button" key={f} aria-pressed={open.includes(f)} onClick={() => setOpen([f])}>{s.room[f].title}</button>)}
            </div>
            {pending(s).length > 0 && <button type="button" className={styles.secondary} onClick={() => act({ do: "new-file" })}>A new sales file arrives</button>}
          </div>
          {(changes.length > 0 || gaps.length > 0) && (
            <div className={styles.news} role="status">
              <p>
                {changes.length > 0 && <>{changes.length === 1 ? "1 number changed" : `${changes.length} numbers changed`}: {changes.slice(0, 3).map((k) => `${rowName(s.room, k)} to ${typeof read(s.room, k) === "number" ? Number(read(s.room, k)).toLocaleString("en") : read(s.room, k)}`).join(", ")}{changes.length > 3 ? " and more" : ""}. </>}
                {pulled > 0 && changes.length > 0 && <>{again.length === 0 ? "No answer depends on that." : `${again.length} of ${pulled} answers need another look.`} {approved > 0 && `${approved} approved ${approved === 1 ? "answer still stands" : "answers still stand"}.`} </>}
                {gaps.map((g) => <strong key={g.year}>The two files disagree on {g.year} sales: {money(g.files[0])} in one, {money(g.files[1])} in the other. </strong>)}
              </p>
              <button type="button" onClick={reset}>Start over</button>
            </div>
          )}
          <Files room={s.room} open={open} used={used} onEdit={(k, value) => act({ do: "edit", key: k, value })} />
          <p className={styles.hint}>Type over any number to see which answers it breaks.</p>
        </section>
        <Thread run={lines.run} tails={lines.tails} play={play} quick={narrow} onDone={arrived} />
      </div>

      <div className={styles.end}>
        <section aria-labelledby="meet">
          <h2 id="meet">Where the threads meet</h2>
          {owner
            ? <><p className={styles.big}>{owner.owner}</p><ul>{owner.facts.map((f) => <li key={f}>{f}</li>)}</ul><p>Three files, each harmless alone. Together they are the main risk of this deal.</p></>
            : <p>{again.length ? "Some evidence changed. Pull those threads again first." : pulled === CLAIMS.length ? "No single customer stands out as a risk." : "Pull all six threads. Some of them lead to the same place."}</p>}
        </section>
        <section aria-labelledby="cost">
          <h2 id="cost">What it does to the price</h2>
          {profitSeen ? (
            <>
              <p className={styles.big}>{!valid ? "Type 1 to 30" : less > 0 ? `${money(less)} less` : less < 0 ? `${money(-less)} more` : "No change"}</p>
              <label>Price as a multiple of profit<input inputMode="decimal" value={times} aria-invalid={!valid} onChange={(e) => setTimes(e.target.value)} /></label>
              <p>The seller counts on AED 10.8 million of profit. The files show {money(real)}.</p>
            </>
          ) : <p>Pull the thread on profit to see the price change.</p>}
        </section>
        <section aria-labelledby="log">
          <h2 id="log">Keep the proof</h2>
          <p>The log lists each claim, the answer, the approval and every cell that was read.</p>
          <button type="button" className={styles.secondary} onClick={save} disabled={!pulled}>Download the evidence log</button>
        </section>
      </div>
    </>
  );
}
