/** The 10,000 invented patients of an invented hospital, and how each fact about them can be said more or less exactly. */
export const PEOPLE = 10_000;
export const FACTS = ["sex", "age", "job", "children", "area", "visit"] as const;
export type Fact = (typeof FACTS)[number];
/** One number for each fact: 0 is the exact fact, the last level says nothing at all. */
export type Levels = Record<Fact, number>;

export const FIELDS = ["transport", "health care", "education", "building", "shops", "offices", "hotels and food", "public service"] as const;
const JOBS: [name: string, field: number, share: number][] = [
  ["school bus driver", 0, 5], ["taxi driver", 0, 22], ["truck driver", 0, 16], ["pilot", 0, 3], ["crane operator", 0, 4], ["delivery rider", 0, 18],
  ["nurse", 1, 20], ["doctor", 1, 9], ["pharmacist", 1, 6], ["dentist", 1, 3], ["physiotherapist", 1, 3],
  ["primary school teacher", 2, 18], ["school principal", 2, 1.5], ["university lecturer", 2, 4], ["swimming coach", 2, 1.5],
  ["bricklayer", 3, 24], ["electrician", 3, 17], ["plumber", 3, 11], ["architect", 3, 5], ["welder", 3, 9],
  ["cashier", 4, 22], ["shop manager", 4, 10], ["tailor", 4, 6], ["jeweller", 4, 2], ["florist", 4, 2],
  ["accountant", 5, 21], ["software engineer", 5, 17], ["lawyer", 5, 6], ["receptionist", 5, 12], ["translator", 5, 3], ["office cleaner", 5, 15],
  ["cook", 6, 21], ["waiter", 6, 18], ["hotel manager", 6, 3], ["baker", 6, 7], ["barista", 6, 8],
  ["police officer", 7, 12], ["firefighter", 7, 5], ["librarian", 7, 1.5], ["city gardener", 7, 7],
];
const NOT_WORKING = ["small child", "pupil", "student", "retired", "at home"] as const;
/** Jobs first, then the five groups without a job. Each group is its own field. */
export const JOB_NAMES: string[] = [...JOBS.map((j) => j[0]), ...NOT_WORKING];
export const fieldOf = (job: number) => (job < JOBS.length ? JOBS[job][1] : FIELDS.length + job - JOBS.length);
export const AREAS: [name: string, side: number, share: number][] = [
  ["Harbour Side", 0, 9], ["Pearl Quarter", 0, 5], ["Old Market", 0, 12], ["Lighthouse Hill", 0, 3], ["Fishers' Row", 0, 4],
  ["Palm Gate", 1, 11], ["Garden City", 1, 10], ["School Hill", 1, 6], ["Falcon Heights", 1, 3],
  ["Airport Road", 2, 8], ["Workshop Lanes", 2, 13], ["Camel Track", 2, 3], ["New Station", 2, 7],
  ["Lagoon View", 3, 5], ["Mangrove Edge", 3, 3], ["University Town", 3, 8], ["Stadium", 3, 6],
];
export const SIDES = ["north", "west", "south", "east"] as const;
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function dateOf(day: number): { month: number; date: number } { let m = 0, d = day; while (d >= DAYS[m]) d -= DAYS[m++]; return { month: m, date: d + 1 }; }
export const dayOf = (month: number, date: number) => DAYS.slice(0, month).reduce((a, b) => a + b, 0) + date - 1;

/** How a value looks at each level. Every wider group fully contains the narrower one, so levels can be compared. */
export const WIDER: Record<Fact, ((v: number) => number)[]> = {
  sex: [(v) => v, () => 0],
  age: [(v) => v, (v) => Math.floor(v / 5), (v) => Math.floor(v / 10), (v) => (v < 20 ? 0 : v < 60 ? 1 : 2), () => 0],
  job: [(v) => v, fieldOf, () => 0],
  children: [(v) => v, (v) => (v === 0 ? 0 : v < 3 ? 1 : 2), (v) => (v ? 1 : 0), () => 0],
  area: [(v) => v, (v) => AREAS[v][1], () => 0],
  visit: [(v) => v, (v) => { const { month, date } = dateOf(v); return month * 3 + Math.min(2, Math.floor((date - 1) / 10)); }, (v) => dateOf(v).month, () => 0],
};
export const last = (f: Fact) => WIDER[f].length - 1;
export const EXACT: Levels = { sex: 0, age: 0, job: 0, children: 0, area: 0, visit: 0 };
export const SILENT = Object.fromEntries(FACTS.map((f) => [f, last(f)])) as Levels;

export function dice(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export type Town = Record<Fact, Uint16Array> & { birthday: Uint16Array };
/** Builds the same town every time. Age shapes the job and the number of children, as it does in life. */
export function build(seed = 5, people = PEOPLE): Town {
  const roll = dice(seed), town = Object.fromEntries([...FACTS, "birthday"].map((f) => [f, new Uint16Array(people)])) as Town;
  const from = <T extends readonly [unknown, unknown, number]>(list: readonly T[]) => { const all = list.reduce((n, x) => n + x[2], 0); let r = roll() * all, i = 0; while (i < list.length - 1 && (r -= list[i][2]) > 0) i++; return i; };
  const ages: [number, number, number][] = [[0, 9, 13], [10, 19, 12], [20, 29, 17], [30, 39, 20], [40, 49, 16], [50, 59, 11], [60, 69, 7], [70, 79, 3], [80, 89, 1]];
  for (let i = 0; i < people; i++) {
    const band = ages[from(ages)], age = band[0] + Math.floor(roll() * 10), work = age >= 20 && age < 65;
    town.sex[i] = roll() < 0.5 ? 1 : 0; town.age[i] = age; town.birthday[i] = Math.floor(roll() * 365); town.visit[i] = Math.floor(roll() * 365); town.area[i] = from(AREAS);
    town.job[i] = age < 6 ? JOBS.length : age < 18 ? JOBS.length + 1 : age < 24 && roll() < 0.6 ? JOBS.length + 2 : !work && age >= 60 ? JOBS.length + 3 : roll() < 0.14 ? JOBS.length + 4 : from(JOBS);
    const most = age < 22 ? 0 : age < 28 ? 1.2 : age < 35 ? 2.4 : 3.4, n = most ? Math.floor(roll() * roll() * 1.35 * (most + 2)) : 0;
    town.children[i] = Math.min(7, n);
  }
  return town;
}
export const valueOf = (town: Town, person: number, f: Fact, level: number) => WIDER[f][level](town[f][person]);
/** Everyone who fits what was said about this person. */
export function matches(town: Town, person: number, levels: Levels): number[] {
  const wanted = FACTS.filter((f) => levels[f] < last(f)).map((f) => [f, WIDER[f][levels[f]], valueOf(town, person, f, levels[f])] as const), out: number[] = [];
  for (let i = 0; i < town.age.length; i++) if (wanted.every(([f, wide, v]) => wide(town[f][i]) === v)) out.push(i);
  return out;
}
