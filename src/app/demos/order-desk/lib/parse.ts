import { PRODUCTS, SYNONYMS, byId, type Product } from "./catalogue.ts";
import { readCustomer, readDelivery, readPlace, type Delivery, type Found, type Place } from "./context.ts";

/**
 * matched: one clear product.  choose: several fit.  soldout: the product is not in stock.
 * unknown: an item was asked for that is not in the list.
 */
export type Status = "matched" | "choose" | "soldout" | "unknown";

export interface OrderLine {
  key: string;
  status: Status;
  /** The customer's own words for this item. */
  source: Found;
  productId: string | null;
  /** Products to choose from, or replacements when sold out. */
  options: string[];
  cartons: number;
  /** The quantity in the customer's words, e.g. "25 kg". Shown while cartons cannot be worked out yet. */
  asked: string;
  /** Something a person should look at even when the product is clear. */
  note: string;
}

export interface Order {
  person: string;
  business: string;
  place: Place | null;
  delivery: Delivery;
  lines: OrderLine[];
  context: Found[];
}

const UNIT = "ctns?|cartons?|cartoons?|crtn|boxe?s?|bx|cases?|kgs?|kilos?|kilograms?|pkts?|packets?|packs?|bags?|pcs|pieces?|nos";
const NUMBER_WORDS: Record<string, number> = {
  half: 0.5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12,
  ek: 1, teen: 3, char: 4, paanch: 5, panch: 5,
};
const NUMBER = `\\d+(?:\\.\\d+)?|${Object.keys(NUMBER_WORDS).join("|")}`;
const QTY_UNIT = new RegExp(`(?<![\\w./])(${NUMBER})\\s*(${UNIT})\\b`, "gi");
/** Numbers that describe the product, not how much is wanted. */
const SPEC = /\d+(?:\.\d+)?\s*mm\b|\d{1,2}\s*\/\s*\d{1,2}|\d+\s*[x×*]\s*\d+(?:\.\d+)?\s*(?:kgs?|gms?|g|pcs)\b|\b\d{2,4}\s*(?:gms?|grams?|gr|g)\b/gi;

const FILLER = new Set(
  ("a an the of and or to for in on is it its am are be me my we us our you your u i he bro brother bhai bhaiya sir madam dear hi hello hey salam salaam assalam alaikum walaikum " +
    "good morning evening need needs want wants send give order orders new please pls plz kindly thanks thank thx tnx urgent asap also same as last time like usual " +
    "delivery deliver delivered ke liye chahiye aur ok okay with extra more quantity qty item items nice fresh frozen brand quality best cheap only just each per total list " +
    "carton cartons ctn box kg from this can could have any there cash credit cheque card payment pay invoice bill area street near shop restaurant cafe hotel").split(" "),
);

const stem = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") && w !== "fries" ? w.slice(0, -1) : w);
const VOCAB = new Set<string>();
for (const p of PRODUCTS) for (const w of [...p.must, ...p.tags, ...(p.brand ?? "").toLowerCase().split(" ")]) if (w) VOCAB.add(w);
VOCAB.add("chicken").add("beef").add("lamb").add("veal");
const words = (p: Product) => new Set([...p.must, ...p.tags, ...(p.brand ?? "").toLowerCase().split(" ").filter(Boolean)]);
const WORDS = new Map(PRODUCTS.map((p) => [p.id, words(p)]));
const WEIGHT = new Map(
  [...VOCAB].map((w) => [w, Math.log(1 + PRODUCTS.length / (1 + PRODUCTS.filter((p) => WORDS.get(p.id)!.has(w)).length))]),
);
/** Too general to order by: "5 cartons chicken". */
const GENERAL = new Set(["chicken", "beef", "mutton", "lamb", "veal", "cheese", "vegetable", "potato", "fresh", "white", "green"]);

/** Edits needed to turn one word into another. Swapped neighbours count as one. */
function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** The list word a typed word stands for, or null. */
export function toListWord(raw: string): string | null {
  const w = stem(raw.toLowerCase());
  const known = SYNONYMS[raw.toLowerCase()] ?? SYNONYMS[w] ?? (VOCAB.has(w) ? w : null);
  if (known) return known;
  if (FILLER.has(raw.toLowerCase()) || FILLER.has(w) || w.length < 4) return null;
  let best: string | null = null;
  let bestD = 9;
  for (const v of [...VOCAB, ...Object.keys(SYNONYMS)]) {
    if (v.length < 4 || v[0] !== w[0] || /\d/.test(v)) continue;
    const d = distance(w, v);
    if (d < bestD) { bestD = d; best = v; }
  }
  const allowed = w.length >= 8 ? 2 : 1;
  return best && bestD <= allowed ? SYNONYMS[best] ?? best : null;
}

interface Token { word: string | null; raw: string; start: number; end: number }
interface Quantity { value: number; unit: string; start: number; end: number }

const blank = (text: string, spans: { start: number; end: number }[]) => {
  let out = text;
  for (const s of spans) out = out.slice(0, s.start) + out.slice(s.start, s.end).replace(/[^\n]/g, " ") + out.slice(s.end);
  return out;
};
const toNumber = (s: string) => NUMBER_WORDS[s.toLowerCase()] ?? Number(s);

function quantities(piece: string): Quantity[] {
  const masked = blank(piece, [...piece.matchAll(SPEC)].map((m) => ({ start: m.index, end: m.index + m[0].length })));
  const out: Quantity[] = [];
  for (const m of masked.matchAll(QTY_UNIT)) out.push({ value: toNumber(m[1]), unit: m[2].toLowerCase(), start: m.index, end: m.index + m[0].length });
  const rest = blank(masked, out);
  for (const m of rest.matchAll(/(?<![\w./])(?:x\s*)?(\d+(?:\.\d+)?)(?:\s*x)?(?![\w./])/gi)) {
    const value = Number(m[1]);
    if (value < 300) out.push({ value, unit: "", start: m.index, end: m.index + m[0].length });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Splits a message into one piece per item, keeping positions. */
function pieces(text: string) {
  const out: { start: number; end: number }[] = [];
  const split = (from: number, to: number, re: RegExp) => {
    const spans: { start: number; end: number }[] = [];
    let at = from;
    for (const m of text.slice(from, to).matchAll(re)) { spans.push({ start: at, end: from + m.index }); at = from + m.index + m[0].length; }
    spans.push({ start: at, end: to });
    return spans;
  };
  for (const row of split(0, text.length, /\n|;|,(?!\d{3}\b)|\.(?=\s|$)/g))
    for (const part of split(row.start, row.end, new RegExp(`\\s(?:and|plus|aur|&|\\+)\\s(?=\\s*(?:${NUMBER})\\b)`, "gi"))) {
      const piece = text.slice(part.start, part.end);
      const q = quantities(piece).filter((x) => x.unit && !/^(kg|kilo)/.test(x.unit));
      const all = q.length > 1 ? q : quantities(piece);
      if (all.length < 2 || (q.length < 2 && all.some((x) => /^(kg|kilo)/.test(x.unit)) && all.some((x) => x.unit && !/^(kg|kilo)/.test(x.unit)))) { out.push(part); continue; }
      const leads = !tokens(piece.slice(0, all[0].start)).some((t) => t.word);
      let at = 0;
      const cuts = leads ? all.slice(1).map((x) => x.start) : all.slice(0, -1).map((x) => x.end);
      for (const c of cuts) { out.push({ start: part.start + at, end: part.start + c }); at = c; }
      out.push({ start: part.start + at, end: part.end });
    }
  return out;
}

function tokens(piece: string): Token[] {
  const out: Token[] = [];
  const spec: { start: number; end: number }[] = [];
  for (const m of piece.matchAll(SPEC)) {
    const raw = m[0].toLowerCase().replace(/\s+/g, "");
    const word = raw.endsWith("mm") || raw.includes("/") ? raw : /^\d+g/.test(raw) ? raw.replace(/g\w*$/, "g") : raw;
    out.push({ word: VOCAB.has(word) ? word : null, raw: m[0], start: m.index, end: m.index + m[0].length });
    spec.push({ start: m.index, end: m.index + m[0].length });
  }
  const rest = blank(piece, spec);
  for (const m of rest.matchAll(/(?<![\w./])\d{3,4}(?![\w./])|(?<![\w./])1\.[0-3]\s*kg\b/gi)) {
    const grams = /kg/i.test(m[0]) ? `${Math.round(parseFloat(m[0]) * 1000)}g` : `${m[0]}g`;
    if (VOCAB.has(grams)) out.push({ word: grams, raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  for (const m of rest.matchAll(/[a-z][a-z']*/gi)) {
    if (new RegExp(`^(?:${UNIT})$`, "i").test(m[0]) && !/^packs?$/i.test(m[0])) continue;
    out.push({ word: toListWord(m[0]), raw: m[0], start: m.index, end: m.index + m[0].length });
  }
  return out.sort((a, b) => a.start - b.start);
}

function rank(query: string[]) {
  const asked = new Set(query);
  const total = [...asked].reduce((s, w) => s + (WEIGHT.get(w) ?? 1), 0);
  return PRODUCTS.filter((p) => p.must.every((w) => asked.has(w)))
    .map((p) => {
      const has = WORDS.get(p.id)!;
      const hit = [...asked].reduce((s, w) => s + (has.has(w) ? WEIGHT.get(w) ?? 1 : 0), 0);
      const extra = (p.special ?? []).filter((w) => !asked.has(w)).length;
      return { p, score: hit / total - 0.2 * extra };
    })
    .sort((a, b) => b.score - a.score);
}

function toCartons(q: Quantity | undefined, p: Product | null): { cartons: number; note: string } {
  if (!q) return { cartons: 1, note: "No quantity given. Set to 1 carton." };
  const by = (per: number | undefined, unit: string, one: string) => {
    if (!per) return { cartons: Math.max(1, Math.ceil(q.value)), note: `Asked for ${q.value} ${unit}. This item is sold by the carton.` };
    const cartons = Math.max(1, Math.ceil(q.value / per - 1e-9));
    const exact = Math.abs(cartons * per - q.value) < 0.01;
    return { cartons, note: exact ? "" : `Asked for ${q.value} ${unit}. ${cartons} ${cartons === 1 ? "carton is" : "cartons are"} ${+(cartons * per).toFixed(1)} ${one}.` };
  };
  if (/^(kg|kilo)/.test(q.unit)) return by(p?.kg, "kg", "kg");
  if (/^(pkt|pack|bag)/.test(q.unit)) return by(p?.packs, "packets", "packets");
  if (/^(pc|piece|nos)/.test(q.unit)) return by(undefined, "pieces", "pieces");
  const cartons = Math.max(1, Math.ceil(q.value));
  return { cartons, note: cartons === q.value ? "" : `Asked for ${q.value} carton. Set to ${cartons}.` };
}

/** Cartons for a chosen product, from the customer's words. Used when a person picks an option. */
export function cartonsFor(source: string, productId: string) {
  return toCartons(pickQuantity(quantities(source)), byId.get(productId) ?? null);
}

function pickQuantity(q: Quantity[]) {
  const unit = q.filter((x) => x.unit);
  return unit.find((x) => !/^(kg|kilo)/.test(x.unit)) ?? unit[0] ?? q[q.length - 1];
}

function readLine(piece: string, offset: number, key: string): OrderLine | null {
  const toks = tokens(piece);
  const q = quantities(piece);
  const query = toks.map((t) => t.word).filter((w): w is string => Boolean(w));
  const known = toks.filter((t) => t.word);
  const strange = toks.filter((t) => !t.word && t.raw.length > 2 && !FILLER.has(t.raw.toLowerCase()) && !/\d/.test(t.raw));
  const quantity = pickQuantity(q);

  const marks = [...known, ...strange, ...q];
  if (!known.length && !strange.length) return null;
  const start = Math.min(...marks.map((m) => m.start));
  const end = Math.max(...marks.map((m) => m.end));
  const source: Found = { start: offset + start, end: offset + end, text: piece.slice(start, end).trim() };
  const asked = quantity?.unit && !/^(c|b[ox]|case)/.test(quantity.unit) ? `${quantity.value} ${quantity.unit}` : "";
  const line = (status: Status, productId: string | null, options: string[], extra = ""): OrderLine => {
    // While several products fit, work out cartons only if every one of them gives the same answer.
    const guesses = (productId ? [productId] : options).map((id) => toCartons(quantity, byId.get(id)!));
    const same = guesses.length > 0 && guesses.every((g) => g.cartons === guesses[0].cartons && g.note === guesses[0].note);
    const { cartons, note } = same ? guesses[0] : asked ? { cartons: 0, note: "" } : toCartons(quantity, null);
    return { key, status, source, productId, options, cartons, asked, note: status === "unknown" ? extra : [extra, note].filter(Boolean).join(" ") };
  };

  if (!query.length) return strange.length && quantity?.unit ? line("unknown", null, [], "Not in this price list.") : null;
  const ranked = rank(query);
  if (!ranked.length || ranked[0].score < 0.45) {
    if (!quantity) return null;
    const vague = query.every((w) => GENERAL.has(w));
    return line("unknown", null, [], vague ? "Too general. Ask which product they want." : "Not in this price list.");
  }
  const top = ranked.filter((r) => r.score >= ranked[0].score - 0.04).map((r) => r.p);
  const inStock = top.filter((p) => !p.soldOut);
  if (inStock.length === 1) return line("matched", inStock[0].id, []);
  if (inStock.length > 1) return line("choose", null, inStock.sort((a, b) => a.price - b.price).map((p) => p.id));
  const swap = PRODUCTS.filter((p) => p.group === top[0].group && !p.soldOut)
    .map((p) => ({ p, score: [...WORDS.get(p.id)!].filter((w) => query.includes(w)).length - (p.special?.length ?? 0) }))
    .sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.p.id);
  return line("soldout", top[0].id, swap);
}

export function readOrder(text: string, now: Date): Order {
  const { place, found: placeFound } = readPlace(text);
  const { person, business, found: whoFound } = readCustomer(blank(text, placeFound));
  const { delivery, found: whenFound } = readDelivery(blank(text, whoFound), now);
  const context = [...placeFound, ...whoFound, ...whenFound];
  const body = blank(text, context);
  const lines: OrderLine[] = [];
  for (const { start, end } of pieces(body)) {
    const line = readLine(body.slice(start, end), start, `${start}`);
    if (line) lines.push({ ...line, source: { ...line.source, text: text.slice(line.source.start, line.source.end) } });
  }
  return { person, business, place, delivery, lines, context };
}
