import type { SizeId } from "./cup.ts";

export type Finish = "matte" | "gloss" | "gold" | "silver";
export const FINISHES: { id: Finish; name: string }[] = [
  { id: "matte", name: "Matte" }, { id: "gloss", name: "Gloss" }, { id: "gold", name: "Gold foil" }, { id: "silver", name: "Silver foil" },
];

/** Sample rates in AED, invented for this demo. The real ones would live in the company's own price list. */
export const RATES = {
  setup: 420, foilSetup: 350, board: 2.4, print: 0.55, spoil: 0.04, forming: 0.055, margin: 0.28, vat: 0.05,
  finish: { matte: 0, gloss: 0.25, gold: 0.95, silver: 0.95 } satisfies Record<Finish, number>,
  innerCup: { "4": 0.07, "7": 0.085, "8": 0.1, "12": 0.13, "16": 0.155 } satisfies Record<SizeId, number>,
};
export const QUANTITIES = [1000, 5000, 10000, 25000];
export const MOST = 1_000_000;

export type Quote = { sheets: number; lines: { name: string; fils: number }[]; subtotal: number; vat: number; total: number; perCup: number };
const fils = (aed: number) => Math.round(aed * 100);

/** Sheets to print: whole sheets only, plus some for spoiled ones. */
export const sheetsFor = (cups: number, perSheet: number) => Math.ceil(Math.ceil(cups / perSheet) * (1 + RATES.spoil) - 1e-9);

export function quote(cup: SizeId, finish: Finish, cups: number, perSheet: number): Quote {
  const up = 1 + RATES.margin;
  const sheets = sheetsFor(cups, perSheet);
  const foil = finish === "gold" || finish === "silver";
  const lines = [
    { name: "Setup, paid once", fils: fils((RATES.setup + (foil ? RATES.foilSetup : 0)) * up) },
    { name: `Paper and printing, ${sheets.toLocaleString("en")} sheets`, fils: fils(sheets * (RATES.board + RATES.print + RATES.finish[finish]) * up) },
    { name: "Inner cups and forming", fils: fils(cups * (RATES.innerCup[cup] + RATES.forming) * up) },
  ];
  const subtotal = lines.reduce((n, l) => n + l.fils, 0);
  const vat = Math.round(subtotal * RATES.vat);
  return { sheets, lines, subtotal, vat, total: subtotal + vat, perCup: subtotal / cups / 100 };
}

export const aed = (f: number) => `AED ${(f / 100).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Reads "5,000", "5000 " or "5k". Null when it is not a usable number of cups. */
export function readCups(text: string): number | null {
  const m = /^\s*(\d[\d,\s]*)(k?)\s*$/i.exec(text);
  if (!m) return null;
  const n = Number(m[1].replace(/[,\s]/g, "")) * (m[2] ? 1000 : 1);
  return n >= 500 && n <= MOST ? n : null;
}
