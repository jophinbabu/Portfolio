"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import CupIcon from "./CupIcon";
import PressSheet from "./PressSheet";
import { bend, FACES, loadFonts, PATTERNS, readLogo, strip, type Design, type Facts } from "./lib/art";
import { check } from "./lib/checks";
import { BLEED, fan as fanOf, GLUE, outline, size as sizeOf, SIZES, straightFault, type SizeId } from "./lib/cup";
import { nest } from "./lib/nest";
import { pdf } from "./lib/pdf";
import { aed, FINISHES, MOST, QUANTITIES, quote, readCups, type Finish } from "./lib/price";
import { FRONT, Scene, type FlatView } from "./lib/scene";
import styles from "./cup.module.css";

const CAFES: (Omit<Design, "logo"> & { size: SizeId; finish: Finish })[] = [
  { en: "Late Camel Karak", ar: "كرك الجمل المتأخر", cup: "#e23d28", ink: "#fff0d2", pattern: "sadu", face: "poster", size: "8", finish: "matte" },
  { en: "Pistachio Moon", ar: "قمر الفستق", cup: "#c3dc8f", ink: "#5b1033", pattern: "moons", face: "pen", size: "12", finish: "matte" },
  { en: "Tired Falcon", ar: "الصقر التعبان", cup: "#17403a", ink: "#f4c65a", pattern: "scales", face: "poster", size: "4", finish: "gold" },
];
const COLOURS: { name: string; cup: string; ink: string }[] = [
  { name: "Red and cream", cup: "#e23d28", ink: "#fff0d2" }, { name: "Pistachio and plum", cup: "#c3dc8f", ink: "#5b1033" },
  { name: "Green and yellow", cup: "#17403a", ink: "#f4c65a" }, { name: "White and blue", cup: "#ffffff", ink: "#2438c9" },
  { name: "Pink and red", cup: "#f9b8c8", ink: "#b5122f" }, { name: "Brown paper and black", cup: "#cda274", ink: "#2a1a10" },
];
const SHADOW = "#8f9ce0";

function save(data: BlobPart, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export default function UnrollTheCup() {
  const [design, setDesign] = useState<Design>({ ...CAFES[0], logo: null });
  const [sizeId, setSizeId] = useState<SizeId>("8");
  const [finish, setFinish] = useState<Finish>("matte");
  const [flat, setFlat] = useState(false);
  const [rested, setRested] = useState(false);
  const [straight, setStraight] = useState(false);
  const [facts, setFacts] = useState<Facts | null>(null);
  const [thumb, setThumb] = useState<string | null>(null);
  const [view, setView] = useState<FlatView | null>(null);
  const [degrees, setDegrees] = useState(0);
  const [noScene, setNoScene] = useState(false);
  const [logoNote, setLogoNote] = useState("");
  const [cupsText, setCupsText] = useState("5,000");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const quiet = useRef(0);
  const grab = useRef<{ x: number; t: number; v: number } | null>(null);

  const size = sizeOf(sizeId);
  const fan = useMemo(() => fanOf(size), [size]);
  const layout = useMemo(() => nest(outline(fan, BLEED)), [fan]);
  const fault = straightFault(fan);
  const foiled = finish === "gold" || finish === "silver";
  const cups = readCups(cupsText);
  const price = cups ? quote(sizeId, finish, cups, layout.pieces.length) : null;
  const checks = facts ? check({ cup: design.cup, ink: design.ink, ...facts }) : [];
  const change = (part: Partial<Design>) => setDesign((d) => ({ ...d, ...part }));

  useEffect(() => {
    const el = canvas.current!;
    try {
      const s = new Scene(el, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      s.onRest = (isFlat) => { setRested(isFlat); setView(s.flatView(el.clientWidth, el.clientHeight)); };
      s.onTurn = (yaw) => { const d = Math.round(((yaw - FRONT) * 180) / Math.PI); setDegrees(((((d + 180) % 360) + 360) % 360) - 180); };
      scene.current = s;
      const watch = new ResizeObserver(() => { s.wake(); setView(s.flatView(el.clientWidth, el.clientHeight)); });
      watch.observe(el);
      return () => { watch.disconnect(); s.stop(); scene.current = null; };
    } catch {
      queueMicrotask(() => setNoScene(true));
    }
  }, []);

  useEffect(() => {
    let live = true;
    loadFonts(design).then(() => {
      if (!live) return;
      const s = scene.current;
      const art = strip(fan, design, s ? s.sharpness(fan) : 6);
      const foil = foiled ? strip(fan, design, 7, true).canvas : null;
      s?.show(size, fan, { base: design.cup, ink: design.ink, finish, shadow: SHADOW }, art.canvas, foil);
      if (s && canvas.current) setView(s.flatView(canvas.current.clientWidth, canvas.current.clientHeight));
      setFacts(art.facts);
    });
    const later = setTimeout(() => loadFonts(design).then(() => { if (live) setThumb(bend(fan, strip(fan, design, 3).canvas, 3, false).toDataURL()); }), 250);
    return () => { live = false; clearTimeout(later); };
  }, [design, fan, finish, foiled, size, noScene]);

  const roll = () => { setRested(false); setFlat(!flat); scene.current?.roll(!flat); };
  const place = (on: boolean) => { setStraight(on); scene.current?.shape(!on); };
  const cafe = (c: (typeof CAFES)[number]) => {
    const { size: s, finish: f, ...d } = c;
    setDesign({ ...d, logo: null }); setSizeId(s); setFinish(f); setLogoNote("");
  };
  const logo = async (file: File | undefined) => {
    if (!file) return;
    try { change({ logo: await readLogo(file) }); setLogoNote(file.name); }
    catch { setLogoNote("This file is not an image that the browser can read. Use PNG, JPG or SVG."); }
  };
  const say = (text: string) => { setNote(text); clearTimeout(quiet.current); quiet.current = window.setTimeout(() => setNote(""), 4000); };
  const download = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 30));
    try {
      await loadFonts(design);
      const perMm = 300 / 25.4;
      const sheet = bend(fan, strip(fan, design, perMm).canvas, perMm, true);
      const solid = document.createElement("canvas");
      solid.width = sheet.width; solid.height = sheet.height;
      const ctx = solid.getContext("2d")!;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, solid.width, solid.height); ctx.drawImage(sheet, 0, 0);
      const blob = await new Promise<Blob>((ok, no) => solid.toBlob((b) => (b ? ok(b) : no(new Error("No image"))), "image/jpeg", 0.94));
      const bytes = pdf(fan, new Uint8Array(await blob.arrayBuffer()), { w: solid.width, h: solid.height }, [
        `${sizeId} oz double wall cup, outer wall. Real size, ${BLEED} mm bleed, ${GLUE} mm glue strip on the right. Cut line in spot colour CutContour.`,
        `Colours are RGB. Convert to the press profile before printing.${foiled ? " Foil parts are shown in the print colour." : ""} Concept demo by Jophin Babu, jophinbabu.in`,
      ]);
      save(bytes as BlobPart, "application/pdf", `cup-${sizeId}oz-print-sheet.pdf`);
      say("The print sheet is in your downloads.");
    } catch { say("The PDF could not be made. Try again."); }
    setSaving(false);
  };
  const message = price && cups ? [
    `Cup order: ${design.en || design.ar || "No name yet"}`, `${sizeId} oz double wall, ${FINISHES.find((f) => f.id === finish)!.name.toLowerCase()}`,
    `${cups.toLocaleString("en")} cups at AED ${price.perCup.toFixed(3)} each`, `Total with VAT: ${aed(price.total)}`, "Sample prices from a concept demo",
  ].join("\n") : "";
  const copy = async () => {
    try { await navigator.clipboard.writeText(message); say("Copied. Paste it into WhatsApp."); } catch { say("Copying is blocked in this browser."); }
  };

  const drag = {
    onPointerDown: (e: React.PointerEvent) => { if (flat) return; e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX, t: e.timeStamp, v: 0 }; },
    onPointerMove: (e: React.PointerEvent) => {
      const g = grab.current;
      if (!g) return;
      const by = (e.clientX - g.x) * 0.011, dt = Math.max(1, e.timeStamp - g.t);
      grab.current = { x: e.clientX, t: e.timeStamp, v: by / dt };
      scene.current?.turn(by);
    },
    onPointerUp: () => { const g = grab.current; grab.current = null; if (g) scene.current?.turn(0, Math.max(-0.012, Math.min(0.012, g.v))); },
    onPointerCancel: () => { grab.current = null; },
    onKeyDown: (e: React.KeyboardEvent) => {
      const by = { ArrowLeft: -0.26, ArrowRight: 0.26 }[e.key];
      if (!by || flat) return;
      e.preventDefault(); scene.current?.turn(by);
    },
  };

  const mark = view && rested && flat ? view : null;
  const spot = (r: number, a: number) => mark ? [mark.x + r * Math.sin(a) * mark.scale, mark.y - r * Math.cos(a) * mark.scale] : [0, 0];
  const half = fan.angle / 2;
  const [lx, ly] = spot(fan.outer, -half), [rx] = spot(fan.outer, half), [bx, by] = spot(fan.inner, half), [, topY] = spot(fan.outer, 0);
  const glue = [spot(fan.outer, half), spot(fan.outer, half + fan.glue), spot(fan.inner, half + fan.glue), [bx, by]];

  return (
    <>
      <div className={styles.shop}>
        <section className={styles.show} aria-label="The cup">
          <div className={styles.stage} data-flat={flat} data-ready={rested || !flat} data-clarity-mask="true"
            role="slider" tabIndex={0} aria-label="Turn the cup" aria-valuemin={-180} aria-valuemax={180} aria-valuenow={degrees} aria-valuetext={`${degrees} degrees`} aria-disabled={flat} {...drag}>
            <canvas ref={canvas} hidden={noScene} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {noScene && thumb && <img src={thumb} alt="The flat print sheet" />}
            {mark && (
              <svg className={styles.marks} aria-hidden="true">
                <path d={`M${glue.map((p) => p.join(" ")).join("L")}Z`} />
                <path d={`M${lx} ${topY - 16}H${rx}M${lx} ${topY - 22}v12M${rx} ${topY - 22}v12`} />
                <text x={(lx + rx) / 2} y={topY - 26} textAnchor="middle">{fan.width.toFixed(1)} mm</text>
                <path d={`M${lx - 14} ${topY}V${by}M${lx - 20} ${topY}h12M${lx - 20} ${by}h12`} />
                <text x={lx - 24} y={(topY + by) / 2} textAnchor="middle" transform={`rotate(-90 ${lx - 24} ${(topY + by) / 2})`}>{fan.height.toFixed(1)} mm</text>
                <text x={lx} y={Math.max(by, ly) + 30}>The dashed strip is glued under the seam</text>
              </svg>
            )}
          </div>
          <div className={styles.moves}>
            <button type="button" className={styles.primary} onClick={roll} disabled={noScene}>{flat ? "Roll it back" : "Unroll it"}</button>
            <div className={styles.pair} role="group" aria-label="How the artwork is placed">
              <button type="button" aria-pressed={!straight} disabled={noScene} onClick={() => place(false)}>Shaped for the cup</button>
              <button type="button" aria-pressed={straight} disabled={noScene} onClick={() => place(true)}>Placed straight</button>
            </div>
          </div>
          <p className={styles.fault} aria-live="polite">
            {noScene ? "Your browser cannot show the 3D cup, so this is the flat sheet." : straight
              ? `This is what happens when a flat design goes on the sheet as it is. The names lean ${fault.tilt.toFixed(0)} degrees and the lines sag ${fault.drop.toFixed(0)} mm at the seam.`
              : flat ? "The design curves on paper so that it looks level on the cup." : "Drag the cup to turn it. English leads on one side, Arabic on the other."}
          </p>
        </section>

        <section className={styles.panel} aria-label="Design" data-clarity-mask="true">
          <div>
            <h2>Try a café</h2>
            <div className={styles.cafes}>
              {CAFES.map((c) => (
                <button type="button" key={c.en} aria-pressed={design.en === c.en} onClick={() => cafe(c)}>
                  <CupIcon size={SIZES[2]} cup={c.cup} ink={c.ink} />{c.en}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h2>Or your own</h2>
            <label>Name<input value={design.en} maxLength={40} onChange={(e) => change({ en: e.target.value })} /></label>
            <label>Arabic name<input value={design.ar} maxLength={40} dir="rtl" lang="ar" onChange={(e) => change({ ar: e.target.value })} /></label>
            <label className={styles.file}>{design.logo ? "Change the logo" : "Add a logo"}
              <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={(e) => { logo(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {design.logo && <button type="button" className={styles.link} onClick={() => { change({ logo: null }); setLogoNote(""); }}>Remove it</button>}
            {design.logo && (
              <label className={styles.tick}><input type="checkbox" checked={design.logo.one} onChange={(e) => change({ logo: { ...design.logo!, one: e.target.checked } })} />Print the logo in one colour</label>
            )}
            {logoNote && <p className={styles.small}>{logoNote}</p>}
          </div>
          <div>
            <h2>Size</h2>
            <div className={styles.sizes} role="group" aria-label="Cup size">
              {SIZES.map((s) => (
                <button type="button" key={s.id} aria-pressed={s.id === sizeId} aria-label={`${s.id} ounces`} onClick={() => setSizeId(s.id)}>
                  <span style={{ width: `${(s.top + 8) * 0.52}px` }}><CupIcon size={s} cup={design.cup} ink={design.ink} /></span>{s.id} oz
                </button>
              ))}
            </div>
          </div>
          <div>
            <h2>Colours</h2>
            <div className={styles.colours}>
              {COLOURS.map((c) => (
                <button type="button" key={c.name} aria-label={c.name} title={c.name} aria-pressed={design.cup === c.cup && design.ink === c.ink} onClick={() => change({ cup: c.cup, ink: c.ink })}
                  style={{ background: `linear-gradient(135deg, ${c.cup} 50%, ${c.ink} 50%)` }} />
              ))}
              <label>Cup<input type="color" value={design.cup} onChange={(e) => change({ cup: e.target.value })} /></label>
              <label>Print<input type="color" value={design.ink} onChange={(e) => change({ ink: e.target.value })} /></label>
            </div>
          </div>
          <div className={styles.picks}>
            <label>Pattern<select value={design.pattern} onChange={(e) => change({ pattern: e.target.value as Design["pattern"] })}>{PATTERNS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label>Lettering<select value={design.face} onChange={(e) => change({ face: e.target.value as Design["face"] })}>{FACES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label>Finish<select value={finish} onChange={(e) => setFinish(e.target.value as Finish)}>{FINISHES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          </div>
        </section>
      </div>

      <div className={styles.factory}>
        <section className={styles.sheet} aria-labelledby="sheet">
          <h2 id="sheet">{layout.pieces.length} cups from one sheet</h2>
          <p>
            The program turns and nests the flat pieces on a 700 by 1,000 mm sheet.
            {layout.pieces.length > layout.grid ? ` Set out in plain rows of boxes, only ${layout.grid} would fit.` : " For this size, plain rows already fit as many."}
          </p>
          <PressSheet layout={layout} fan={fan} size={size} art={thumb} />
        </section>

        <div>
          <section aria-labelledby="price">
            <h2 id="price">Price for this cup</h2>
            <div className={styles.amount}>
              <label>Cups<input inputMode="numeric" value={cupsText} aria-invalid={!cups} onChange={(e) => setCupsText(e.target.value)} /></label>
              {QUANTITIES.map((q) => <button type="button" key={q} aria-pressed={cups === q} onClick={() => setCupsText(q.toLocaleString("en"))}>{q.toLocaleString("en")}</button>)}
            </div>
            {price ? (
              <>
                <p className={styles.each}><b>AED {price.perCup.toFixed(3)}</b> a cup before VAT</p>
                <dl>
                  {price.lines.map((l) => <div key={l.name}><dt>{l.name}</dt><dd>{aed(l.fils)}</dd></div>)}
                  <div><dt>VAT, 5%</dt><dd>{aed(price.vat)}</dd></div>
                  <div className={styles.total}><dt>Total</dt><dd>{aed(price.total)}</dd></div>
                </dl>
                <button type="button" className={styles.secondary} onClick={copy}>Copy for WhatsApp</button>
              </>
            ) : <p className={styles.each}>Type a number from 500 to {MOST.toLocaleString("en")}.</p>}
            <p className={styles.small}>All rates are samples made up for this demo.</p>
          </section>

        </div>

        <section className={styles.ready} aria-labelledby="checks">
          <h2 id="checks">Before it goes to print</h2>
          <ul className={styles.checks}>
            {checks.map((c) => <li key={c.id} data-ok={c.ok}><span className={styles.hidden}>{c.ok ? "Good: " : "Fix: "}</span>{c.text}</li>)}
          </ul>
          <div>
            <button type="button" className={styles.primary} onClick={download} disabled={saving}>{saving ? "Making the PDF" : "Download the print sheet"}</button>
            <p className={styles.small}>
              A PDF at real size and 300 dpi, with {BLEED} mm bleed and the cut line in its own colour.
              {foiled && " Foil parts are shown in the print colour."}
            </p>
          </div>
        </section>
      </div>
      <p className={styles.note} role="status">{note}</p>
    </>
  );
}
