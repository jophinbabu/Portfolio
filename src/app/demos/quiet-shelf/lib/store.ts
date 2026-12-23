/** The goods of an invented store: four racks with fifteen crates each. "usual" is the number sold on a usual evening. */
export type Item = { name: string; usual: number; rack: number; bay: number; level: number };
const RACKS: { name: string; tint: string; goods: [string, number][] }[] = [
  { name: "Fresh", tint: "#c3e463", goods: [["Laban", 118], ["Eggs", 84], ["Bananas", 72], ["Khubz", 104], ["Yoghurt", 66], ["Labneh", 40], ["Cucumber", 46], ["Tomatoes", 55], ["Halloumi", 30], ["Mint", 26], ["Lemons", 38], ["Butter", 28], ["Avocado", 34], ["Berries", 22], ["Hummus", 32]] },
  { name: "Drinks", tint: "#ff8aa0", goods: [["Water", 110], ["Karak mix", 34], ["Cola", 78], ["Juice", 58], ["Coffee", 36], ["Iced tea", 27], ["Oat milk", 21], ["Soda", 48], ["Energy", 52], ["Tea", 30], ["Coconut", 16], ["Syrup", 14], ["Ice", 62], ["Lemonade", 24], ["Milk", 90]] },
  { name: "Pantry", tint: "#ffb83d", goods: [["Crisps", 88], ["Dates", 44], ["Rice", 32], ["Chocolate", 74], ["Noodles", 50], ["Olive oil", 18], ["Pasta", 28], ["Tuna", 25], ["Honey", 15], ["Cereal", 26], ["Biscuits", 42], ["Nuts", 35], ["Sugar", 20], ["Salt", 13], ["Popcorn", 23]] },
  { name: "Home", tint: "#f6e2c8", goods: [["Tissues", 56], ["Nappies", 38], ["Wipes", 33], ["Foil", 16], ["Soap", 24], ["Shampoo", 19], ["Batteries", 17], ["Bin bags", 27], ["Sponges", 14], ["Cat food", 29], ["Candles", 13], ["Bleach", 15], ["Toothpaste", 22], ["Chargers", 20], ["Charcoal", 18]] },
];
const LEVELS = 3;
export const BAYS = 5;
export const GOODS: Item[] = RACKS.flatMap((r, rack) => r.goods.map(([name, usual], i) => ({ name, usual, rack, bay: i % BAYS, level: LEVELS - 1 - Math.floor(i / BAYS) })));
export const TINTS = RACKS.map((r) => r.tint);
export const USUAL = GOODS.map((g) => g.usual);
const TOTAL = USUAL.reduce((a, b) => a + b, 0);
/** One in how many sales of the store is this item, on a usual evening. */
export const oneIn = (item: number) => Math.round(TOTAL / USUAL[item]);

const CAUSES = [
  "A stock message got lost, so the app says sold out.",
  "The price shows 140 instead of 14.",
  "The photo is missing, so the app hides it.",
  "The search still uses an old list.",
  "It was moved to the wrong category.",
  "The delivery area was cut by mistake.",
];
export const cause = (seed: number, item: number) => CAUSES[(seed * 31 + item * 17 + 3) % CAUSES.length];

export const EVENINGS = ["Usual evening", "Ramadan evening", "Rainy evening"] as const;
export const METHODS = { store: 0, minutes: 1, hours: 2, me: 3, nobody: 4 } as const;
export type Method = keyof typeof METHODS;
export const START = 18 * 60, LENGTH = 360;
export const time = (minute: number) => { const m = START + Math.floor(Math.min(LENGTH, minute)); return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
