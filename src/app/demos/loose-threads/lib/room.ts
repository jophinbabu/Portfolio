/** The files a seller shares with a buyer. An invented company that washes sheets and towels for hotels. Money is in thousands of AED. */
export type Cell = number | string;
export type Kind = "money" | "text" | "year" | "exit" | "score";
export type FileId = "sales" | "contracts" | "profit" | "survey";
export type Column = { id: string; name: string; kind: Kind };
export type Row = { id: string; name: string; cells: Record<string, Cell> };
export type Sheet = { id: FileId; title: string; about: string; first: string; columns: Column[]; rows: Row[] };
export type Room = Record<FileId, Sheet>;
export type Key = `${FileId}/${string}/${string}`;
export const key = (file: FileId, row: string, column: string): Key => `${file}/${row}/${column}`;

export const EXITS = ["Can leave", "Stays"];
const HOTELS: [string, string, number, number, number, string, number, string, number | null][] = [
  // id, name, sales 2024, 2025, 2026, owner, contract ends, what the contract says if the company is sold, survey score
  ["desert", "Desert Lantern", 3700, 4300, 4900, "Lantern Hotels", 2030, "Can leave", 4],
  ["coral", "Coral Bay", 4000, 4500, 5000, "Haddad family", 2031, "Stays", 9],
  ["marina", "Marina Crest", 3900, 4300, 4800, "Crest Group", 2027, "Stays", 9],
  ["palm", "Palm Lagoon", 3600, 4100, 4600, "Lagoon Stays", 2029, "Stays", 10],
  ["falcon", "Falcon Court", 3500, 3900, 4400, "Falcon Court Ltd", 2028, "Stays", 8],
  ["dune", "Dune Palace", 3300, 3800, 4300, "Lantern Hotels", 2030, "Can leave", 5],
  ["cedar", "Cedar Grand", 3400, 3800, 4200, "Cedar Hotels", 2030, "Stays", 9],
  ["harbour", "Harbour House", 3300, 3600, 4000, "Harbour Stays", 2029, "Stays", 10],
  ["dhow", "Blue Dhow", 3000, 3400, 3900, "Dhow Holdings", 2027, "Stays", 9],
  ["souk", "Old Souk Inn", 2700, 3100, 3500, "Souk Heritage", 2030, "Stays", 9],
  ["sand", "Sandgate", 2100, 2500, 3000, "Sandgate Ltd", 2028, "Stays", 7],
  ["pearl", "Pearl Tower", 2000, 2300, 2700, "Lantern Hotels", 2029, "Can leave", 6],
  ["oryx", "Oryx Lodge", 0, 1900, 2700, "Oryx Lodges", 2031, "Stays", 9],
  ["jasmine", "Jasmine Rooms", 1500, 1600, 0, "Jasmine Rooms", 2025, "Stays", null],
];
const COSTS: [string, string, number, number, number][] = [
  ["sales", "Sales", 40000, 47100, 52000],
  ["wages", "Wages", 17200, 20100, 22100],
  ["energy", "Energy and water", 7600, 8800, 9700],
  ["linen", "New linen", 4100, 4700, 5200],
  ["rent", "Rent and vans", 3300, 3900, 4200],
  ["boiler", "Boiler repair (one-off)", 1100, 1300, 1200],
];
const YEARS: Column[] = ["2024", "2025", "2026"].map((y) => ({ id: y, name: y, kind: "money" }));
const byYear = (a: number, b: number, c: number) => ({ "2024": a, "2025": b, "2026": c });

export const FIRST: Room = {
  sales: { id: "sales", title: "Sales by hotel", about: "AED thousands", first: "Hotel", columns: YEARS, rows: HOTELS.map(([id, name, a, b, c]) => ({ id, name, cells: byYear(a, b, c) })) },
  contracts: {
    id: "contracts", title: "Contracts", about: "", first: "Hotel",
    columns: [{ id: "owner", name: "Owner", kind: "text" }, { id: "ends", name: "Ends", kind: "year" }, { id: "exit", name: "If sold", kind: "exit" }],
    rows: HOTELS.map(([id, name, , , , owner, ends, exit]) => ({ id, name, cells: { owner, ends, exit } })),
  },
  profit: { id: "profit", title: "Profit", about: "AED thousands", first: "Line", columns: YEARS, rows: COSTS.map(([id, name, a, b, c]) => ({ id, name, cells: byYear(a, b, c) })) },
  survey: {
    id: "survey", title: "Hotel survey", about: "0 to 10", first: "Hotel",
    columns: [{ id: "score", name: "Score", kind: "score" }],
    rows: HOTELS.filter((h) => h[8] !== null).map((h) => ({ id: h[0], name: h[1], cells: { score: h[8]! } })),
  },
};

export type Change = { key: Key; value: Cell };
/** The corrected sales file that arrives later. */
export const SECOND: Change[] = [{ key: key("sales", "harbour", "2026"), value: 0 }, { key: key("sales", "cedar", "2026"), value: 3600 }];

export function read(room: Room, k: Key): Cell {
  const [file, row, column] = k.split("/") as [FileId, string, string];
  return room[file].rows.find((r) => r.id === row)!.cells[column];
}
export function change(room: Room, changes: Change[]): Room {
  const next = { ...room };
  for (const c of changes) {
    const [file, row, column] = c.key.split("/") as [FileId, string, string];
    next[file] = { ...next[file], rows: next[file].rows.map((r) => (r.id === row ? { ...r, cells: { ...r.cells, [column]: c.value } } : r)) };
  }
  return next;
}
export const allKeys = (room: Room): Key[] => Object.values(room).flatMap((s) => s.rows.flatMap((r) => s.columns.map((c) => key(s.id, r.id, c.id))));
export const kindOf = (room: Room, k: Key): Kind => { const [file, , column] = k.split("/"); return room[file as FileId].columns.find((c) => c.id === column)!.kind; };
export const rowName = (room: Room, k: Key): string => { const [file, row] = k.split("/"); return room[file as FileId].rows.find((r) => r.id === row)!.name; };

/** What a person may type into a cell. Null when it does not fit. */
export function parse(kind: Kind, text: string): Cell | null {
  if (kind === "text") return null;
  if (kind === "exit") return EXITS.includes(text) ? text : null;
  const n = Number(text.replace(/[,\s]/g, ""));
  if (!text.trim() || !Number.isInteger(n) || n < 0) return null;
  if (kind === "score") return n <= 10 ? n : null;
  if (kind === "year") return n >= 2000 && n <= 2100 ? n : null;
  return n <= 9_999_999 ? n : null;
}
