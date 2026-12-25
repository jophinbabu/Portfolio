export const SELLERS = ["lamp shop", "kettle shop", "toy shop"] as const;
export type Seller = (typeof SELLERS)[number];
export type Side = "quick" | "careful";

export const TROUBLES = [
  { id: "twice", name: "Run it twice" },
  { id: "cut", name: "Cut the power halfway" },
  { id: "price", name: "Lose a price" },
  { id: "empty", name: "Send an empty file first" },
  { id: "repeat", name: "Send one row twice" },
  { id: "return", name: "Return an old order" },
] as const;
export type Trouble = (typeof TROUBLES)[number]["id"];

/** All money is in fils. 100 fils is 1 dirham. */
export type Money = Record<Seller, number>;
export type Run = { said: string; end: "done" | "cut" | "stopped" | "crashed"; sent: [Seller, number][] };
/** order, sale or return, seller, reason */
export type Held = [string, string, string, string];
/** order, sale or return, item, price, fee, delivery, VAT, amount */
export type Line = [string, string, string, number, number, number, number, number];
export type Why = { lines: Line[]; held: [string, string][] };

export type Result = {
  wanted?: Money;
  quick: { story: Run[]; paid: Money };
  careful: { story: Run[]; paid: Money; held: Held[] };
  why: Record<Seller, Why>;
};
export type Attacks = { quick: string; careful: string; last: string[] };
export type Speed = { rows: number; found: number; fast: number; slow: number; same: boolean };

/** The same words Python uses, in the same order. */
export const keyOf = (troubles: Iterable<string>) => {
  const has = new Set(troubles);
  return TROUBLES.filter((t) => has.has(t.id)).map((t) => t.id).join("+");
};
