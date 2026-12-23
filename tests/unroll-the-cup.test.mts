import assert from "node:assert/strict";
import { test } from "node:test";
import { check, contrast, dpi } from "../src/app/demos/unroll-the-cup/lib/checks.ts";
import { area, BLEED, fan, FOOT, LIP, outline, radiusAt, SIZES, straightFault, toPaper, toStrip } from "../src/app/demos/unroll-the-cup/lib/cup.ts";
import { nest, SHEET, valid } from "../src/app/demos/unroll-the-cup/lib/nest.ts";
import { pageSize, pdf, printBox } from "../src/app/demos/unroll-the-cup/lib/pdf.ts";
import { quote, RATES, readCups, sheetsFor } from "../src/app/demos/unroll-the-cup/lib/price.ts";

const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test("the flat sheet has exactly the edges and the area of the cup wall", () => {
  for (const c of SIZES) {
    const f = fan(c), r1 = radiusAt(c, FOOT), r2 = radiusAt(c, c.height - LIP);
    near(f.outer * f.angle, 2 * Math.PI * r2);
    near(f.inner * f.angle, 2 * Math.PI * r1);
    const slant = Math.hypot(r2 - r1, c.height - LIP - FOOT);
    near(f.outer - f.inner, slant);
    near((f.angle / 2) * (f.outer ** 2 - f.inner ** 2), Math.PI * (r1 + r2) * slant, 1e-5);
  }
});

test("bending the artwork can be undone, and keeps small shapes in proportion", () => {
  const f = fan(SIZES[2]);
  for (const [x, y] of [[0, 0], [f.stripW, f.stripH], [f.stripW / 4, f.stripH / 2], [31, 7]]) {
    const back = toStrip(f, toPaper(f, x, y));
    near(back.x, x); near(back.y, y);
    const p = toPaper(f, x, y), right = toPaper(f, x + 1e-4, y), down = toPaper(f, x, y + 1e-4);
    const a = [right.x - p.x, right.y - p.y], b = [down.x - p.x, down.y - p.y];
    near(Math.hypot(a[0], a[1]) / Math.hypot(b[0], b[1]), 1, 1e-4);
    near((a[0] * b[0] + a[1] * b[1]) / 1e-8, 0, 1e-4);
  }
});

test("a straight design visibly goes wrong on every size", () => {
  for (const c of SIZES) { const s = straightFault(fan(c)); assert.ok(s.drop > 15 && s.tilt > 8); }
});

test("no two pieces overlap on the press sheet, and none leaves it", () => {
  for (const c of SIZES) {
    const points = outline(fan(c), BLEED), l = nest(points);
    assert.ok(valid(points, l), `${c.id} oz`);
    assert.ok(l.pieces.length >= l.grid, `${c.id} oz is worse than plain rows`);
    assert.ok(l.pieces.length * area(points) < SHEET.long * SHEET.short);
  }
  assert.deepEqual(SIZES.map((c) => nest(outline(fan(c), BLEED)).pieces.length), [45, 33, 24, 15, 12]);
});

test("the overlap check itself notices a bad layout", () => {
  const points = outline(fan(SIZES[2]), BLEED), l = nest(points);
  assert.equal(valid(points, { ...l, pieces: [l.pieces[0], { ...l.pieces[0], x: l.pieces[0].x + 20 }] }), false);
  assert.equal(valid(points, { ...l, pieces: [{ ...l.pieces[0], x: l.width - 50 }] }), false);
});

test("prices: whole sheets, cheaper in bulk, and lines that add up", () => {
  assert.equal(sheetsFor(24, 24), 2);
  assert.equal(sheetsFor(5000, 24), 218);
  let last = Infinity;
  for (const n of [1000, 5000, 10000, 25000]) {
    const q = quote("8", "gold", n, 24);
    assert.ok(q.perCup < last); last = q.perCup;
    assert.equal(q.lines.reduce((s, l) => s + l.fils, 0), q.subtotal);
    assert.equal(q.total, q.subtotal + Math.round(q.subtotal * RATES.vat));
  }
  assert.ok(quote("8", "gold", 5000, 24).total > quote("8", "matte", 5000, 24).total);
});

test("the number of cups can be typed in a few ways", () => {
  assert.deepEqual(["5,000", "5000 ", "5k", "499", "0", "", "ten", "-5000", "2000000"].map(readCups), [5000, 5000, 5000, null, null, null, null, null, null]);
});

test("print checks pass a good design and name each fault", () => {
  const good = { cup: "#e23d28", ink: "#fff0d2", smallest: 3, seamGap: 20, repeats: 17, logo: { px: 600, mm: 30, cleaned: false, tone: "#ffffff" } };
  assert.ok(check(good).every((c) => c.ok));
  const bad = check({ ...good, ink: "#d8402c", smallest: 1.2, seamGap: 2, logo: { px: 100, mm: 30, cleaned: true, tone: "#e0402a" } });
  assert.deepEqual(bad.filter((c) => !c.ok).map((c) => c.id), ["read", "letters", "seam", "logo", "logo-colour"]);
  near(contrast("#000000", "#ffffff"), 21, 1e-9);
  near(dpi(300, 25.4), 300);
});

test("the PDF is at real size and every offset in its table is right", () => {
  const f = fan(SIZES[2]), bytes = pdf(f, new Uint8Array([255, 216, 255, 217]), { w: 1, h: 1 }, ["Test (one)"]);
  const text = Buffer.from(bytes).toString("latin1");
  const page = pageSize(printBox(f)), media = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(text)!;
  near(Number(media[1]) / (72 / 25.4), page.w, 0.01); near(Number(media[2]) / (72 / 25.4), page.h, 0.01);
  const start = Number(/startxref\n(\d+)/.exec(text)![1]);
  assert.equal(text.slice(start, start + 4), "xref");
  [...text.slice(start).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(text.startsWith(`${i + 1} 0 obj`, Number(m[1]))));
  assert.ok(text.includes("/CutContour") && text.includes("(Test \\(one\\))"));
});
