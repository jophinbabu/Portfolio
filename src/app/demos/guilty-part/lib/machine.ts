/**
 * An invented truck crane with 25 parts that can fail, 8 things it can do wrong and the questions that tell the parts apart.
 * The numbers are simplified guesses. They are for this demo only and not for a real crane.
 */
export const PARTS = [
  "hoistBrake", "hoistValve", "hoistMotor", "hoistGear", "topSwitch", "boomCylinder", "boomValve", "boomHose", "pads", "teleCylinder", "pump", "cooler", "filter",
  "engine", "turnBrake", "turnMotor", "turnRing", "legValve", "legCylinder", "ground", "loadSensor", "lengthReel", "computer", "slipRing", "joystick",
] as const;
export type Part = (typeof PARTS)[number];
export const FAULTS = ["hookStuck", "hookDrops", "boomSinks", "boomShakes", "slow", "noTurn", "legSinks", "wrongLoad"] as const;
export type Fault = (typeof FAULTS)[number];

/** How often each part is the cause when the crane does this. */
export const CAUSES: Record<Fault, Partial<Record<Part, number>>> = {
  hookStuck: { topSwitch: 4, computer: 3, hoistBrake: 2, hoistMotor: 2, joystick: 2, loadSensor: 1.5, pump: 1.5, slipRing: 1.5, filter: 1 },
  hookDrops: { hoistBrake: 5, hoistValve: 4, hoistMotor: 3, hoistGear: 1.5, joystick: 1 },
  boomSinks: { boomCylinder: 4, boomValve: 4, boomHose: 2, joystick: 1 },
  boomShakes: { pads: 5, teleCylinder: 3, filter: 1.2, pump: 1.2, lengthReel: 0.8 },
  slow: { pump: 4, cooler: 4, filter: 4, engine: 2, joystick: 0.6 },
  noTurn: { turnBrake: 4, turnMotor: 3, turnRing: 2, joystick: 1.5, slipRing: 1.2, pump: 1, computer: 1 },
  legSinks: { legValve: 4, legCylinder: 4, ground: 3 },
  wrongLoad: { loadSensor: 4, lengthReel: 3, computer: 2.5, slipRing: 2, boomCylinder: 1 },
};

type Table = { usual: number; yes: Partial<Record<Part, number>>; asks: Fault[] };
/** The chance of a yes for each part if that part is the broken one. `usual` is for all the others. */
export const QUESTIONS = {
  engineOff: { usual: 0.15, asks: ["hookDrops", "boomSinks", "legSinks"], yes: { hoistBrake: 0.9, hoistGear: 0.5, joystick: 0.04, boomCylinder: 0.92, boomValve: 0.9, boomHose: 0.85, legValve: 0.92, legCylinder: 0.92, ground: 0.9 } },
  drops: { usual: 0.07, asks: ["hookDrops", "boomSinks", "boomShakes", "slow", "noTurn", "legSinks"], yes: { boomHose: 0.95, boomCylinder: 0.4, legCylinder: 0.45, pump: 0.3, cooler: 0.4, hoistMotor: 0.3, turnMotor: 0.3, filter: 0.15, teleCylinder: 0.2 } },
  hot: { usual: 0.15, asks: ["hookStuck", "hookDrops", "boomSinks", "slow", "noTurn"], yes: { pump: 0.85, cooler: 0.95, hoistMotor: 0.75, turnMotor: 0.7, engine: 0.4, hoistValve: 0.3, boomCylinder: 0.5, filter: 0.25, computer: 0.3, hoistBrake: 0.45 } },
  others: { usual: 0.05, asks: ["hookStuck", "boomShakes", "noTurn"], yes: { pump: 0.92, filter: 0.9, slipRing: 0.35 } },
  whine: { usual: 0.07, asks: ["hookStuck", "boomShakes", "slow", "noTurn"], yes: { pump: 0.65, filter: 0.85, engine: 0.12 } },
  grind: { usual: 0.06, asks: ["hookDrops", "boomShakes", "noTurn"], yes: { turnRing: 0.88, hoistGear: 0.92, pads: 0.5, turnBrake: 0.3, hoistBrake: 0.3 } },
  alarm: { usual: 0.05, asks: ["hookStuck", "slow", "noTurn", "wrongLoad"], yes: { topSwitch: 0.88, computer: 0.75, loadSensor: 0.65, slipRing: 0.6, lengthReel: 0.6, cooler: 0.6, filter: 0.6, engine: 0.5 } },
  restart: { usual: 0.05, asks: ["hookStuck", "noTurn", "wrongLoad"], yes: { computer: 0.85, slipRing: 0.3, joystick: 0.2 } },
  turning: { usual: 0.05, asks: ["hookStuck", "wrongLoad", "noTurn"], yes: { slipRing: 0.94, turnRing: 0.3 } },
  twoLevers: { usual: 0.05, asks: ["hookStuck", "noTurn"], yes: { joystick: 0.95 } },
  overload: { usual: 0.05, asks: ["hookStuck"], yes: { loadSensor: 0.94, computer: 0.3 } },
  touched: { usual: 0.08, asks: ["hookStuck"], yes: { topSwitch: 0.94 } },
  notLevel: { usual: 0.05, asks: ["boomShakes"], yes: { lengthReel: 0.92 } },
  parked: { usual: 0.1, asks: ["wrongLoad"], yes: { boomCylinder: 0.9 } },
  longer: { usual: 0.06, asks: ["hookStuck", "boomShakes", "wrongLoad"], yes: { lengthReel: 0.93, pads: 0.75, teleCylinder: 0.5, loadSensor: 0.2, topSwitch: 0.3 } },
  byHand: { usual: 0.05, asks: ["hookStuck", "noTurn"], yes: { joystick: 0.93, topSwitch: 0.9, computer: 0.9, slipRing: 0.85, loadSensor: 0.9 } },
  unplug: { usual: 0.04, asks: ["hookDrops", "boomSinks", "slow"], yes: { joystick: 0.94 } },
  empty: { usual: 0.5, asks: ["hookDrops", "wrongLoad"], yes: { hoistBrake: 0.4, hoistValve: 0.35, hoistMotor: 0.15, hoistGear: 0.65, joystick: 0.92, loadSensor: 0.92, computer: 0.6, lengthReel: 0.12, slipRing: 0.5 } },
  filterNew: { usual: 0.78, asks: ["hookStuck", "boomShakes", "slow", "noTurn"], yes: { filter: 0.06, pump: 0.5 } },
  dust: { usual: 0.2, asks: ["slow"], yes: { cooler: 0.95 } },
  smoke: { usual: 0.05, asks: ["slow"], yes: { engine: 0.88 } },
  click: { usual: 0.88, asks: ["hookStuck", "noTurn"], yes: { hoistBrake: 0.1, turnBrake: 0.08, joystick: 0.12, topSwitch: 0.1, computer: 0.15, slipRing: 0.2, loadSensor: 0.15, pump: 0.6 } },
  hose: { usual: 0.05, asks: ["hookStuck", "hookDrops", "boomSinks", "boomShakes", "noTurn", "legSinks"], yes: { boomCylinder: 0.93, legCylinder: 0.94, teleCylinder: 0.92, hoistMotor: 0.93, turnMotor: 0.92 } },
  swap: { usual: 0.04, asks: ["legSinks"], yes: { legValve: 0.95 } },
  pressed: { usual: 0.1, asks: ["legSinks"], yes: { ground: 0.95 } },
  grease: { usual: 0.25, asks: ["boomShakes"], yes: { pads: 0.92 } },
  thin: { usual: 0.08, asks: ["hookDrops"], yes: { hoistBrake: 0.92 } },
} satisfies Record<string, Table>;
export type Question = keyof typeof QUESTIONS;
export const QUESTION_LIST = Object.keys(QUESTIONS) as Question[];
const table = (q: Question): Table => QUESTIONS[q];
export const chanceOfYes = (q: Question, part: Part) => table(q).yes[part] ?? table(q).usual;
export const fits = (q: Question, fault: Fault) => table(q).asks.includes(fault);

/** The spare for each part: how many, in which store and how many minutes by road. All invented. */
export const STORES = ["jebelAli", "abuDhabi", "sharjah", "alAin"] as const;
export type Store = (typeof STORES)[number];
export function spare(part: Part): { store: Store; left: number; minutes: number } {
  const i = PARTS.indexOf(part);
  return { store: STORES[(i * 7 + 2) % 4], left: 1 + ((i * 5) % 6), minutes: 45 + ((i * 25) % 110) };
}
