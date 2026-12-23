import type { Fault, Part } from "./machine.ts";
import { add, at, between, move, mul, scale, Solid, spin, sub, times, TONE, type M, type V } from "./solid.ts";

/** The crane as a set of solids, the joints that move them, and where each part belongs. */
export type Pose = { turn: number; luff: number; reach: number; rope: number; leg: number; tilt: number };
export const REST: Pose = { turn: 0, luff: 0.72, reach: 4.2, rope: 4.6, leg: 0, tilt: 0 };
/** How far the big pieces step apart so that you can see where a part sits. */
export type Split = { upper: number; boom: number; weight: number; hood: number; cabin: number };
export const CLOSED: Split = { upper: 0, boom: 0, weight: 0, hood: 0, cabin: 0 };
export const SPLITS: Record<Fault, Partial<Split>> = {
  hookStuck: { weight: 1.1, cabin: 0.5 }, hookDrops: { weight: 1.7 }, boomSinks: {}, boomShakes: { boom: 1 }, slow: { hood: 1.1 }, noTurn: { upper: 1.35 }, legSinks: {}, wrongLoad: { cabin: 0.9 },
};
export type Frame = "truck" | "hood" | "upper" | "weight" | "cabin" | "boom" | "boom2" | "boom3" | "hook" | "leg";
export type Frames = Record<Frame, M>;
const T = TONE, ALONG = spin("y", Math.PI / 2), UP = spin("x", -Math.PI / 2);
const PIVOT: V = [-0.95, 1.6, 0], AXIS: V = [-2.6, 1.72, 0];
export const TIP: V = [8.95, -0.1, 0];

export function frames(p: Pose, s: Split): Frames {
  // The leaking leg is the near one behind the cab. When it gives way, the crane leans to that corner and the other plates stay on the ground.
  const truck = times(move([0, p.tilt * 2.4, 0]), times(spin("x", p.tilt * 0.8), spin("z", -p.tilt * 0.35)));
  const upper = times(truck, times(move(add(AXIS, [0, s.upper, 0])), spin("y", p.turn))), boom = times(upper, times(move(PIVOT), spin("z", p.luff)));
  const boom2 = times(boom, move([p.reach / 2 - s.boom * 0.3, s.boom * 1.05, 0])), boom3 = times(boom, move([p.reach - s.boom * 0.6, s.boom * 2, 0]));
  return {
    truck, hood: times(truck, move([0, s.hood, 0])), upper, weight: times(upper, move([-s.weight, 0, 0])), cabin: times(upper, move([0, 0, s.cabin])), boom, boom2, boom3,
    hook: move(sub(at(boom3, TIP), [0, p.rope, 0])), leg: move([0, 0, 0]),
  };
}

type Body = { frame: Frame; solid: Solid };
const both = (f: (side: number) => void) => { f(1); f(-1); };
const beam = (k: number): [number, number][] => ([[-0.36, -0.3], [-0.2, -0.46], [0.2, -0.46], [0.36, -0.3], [0.36, 0.42], [-0.36, 0.42]] as [number, number][]).map(([x, y]) => [x * k, y * k]);

/** Everything that is never a suspect. */
export function bodies(): Body[] {
  const truck = new Solid(), hood = new Solid(), upper = new Solid(), weight = new Solid(), cabin = new Solid(), boom = new Solid(), boom2 = new Solid(), boom3 = new Solid(), hook = new Solid(), feet = new Solid();
  truck.box([-1, 1.14, 0], [10.4, 0.42, 1.4], T.ink).box([-2, 1.42, 0], [8.4, 0.16, 2.5], T.body).box([6.42, 0.86, 0], [0.16, 0.34, 2.4], T.ink).round(1, 1, 1.5, 1.7, T.ink, times(move([AXIS[0], 0, 0]), UP));
  truck.pull([[4.2, 0.78], [4.42, 0.78], [4.56, 1.14], [4.86, 1.38], [5.2, 1.44], [5.54, 1.38], [5.84, 1.14], [5.98, 0.78], [6.35, 0.78], [6.35, 1.72], [6, 2.78], [4.4, 2.78], [4.2, 2.5]], -1.22, 1.22, T.body);
  both((k) => {
    truck.pull([[4.75, 1.78], [6.1, 1.78], [5.86, 2.52], [4.75, 2.52]], k * 1.23 - 0.01, k * 1.23 + 0.01, T.glass).box([4.92, 1.62, k * 1.24], [0.26, 0.06, 0.05], T.ink);
    for (const x of [-4.95, -3.6, 3.05, 5.2]) truck.round(0.62, 0.62, 0, 0.42, T.ink, move([x, 0.62, k > 0 ? 0.88 : -1.3])).round(0.34, 0.3, 0, 0.05, T.cream, times(move([x, 0.62, k * 1.3]), spin("y", k > 0 ? 0 : Math.PI)));
    for (const x of [-6.05, 1.5]) { truck.box([x, 1.02, k * 1.75], [0.36, 0.32, 2.3], T.cream).round(0.17, 0.17, 0.62, 1.5, T.body, times(move([x, 0, k * 2.95]), UP), 16); if (x < 0 || k < 0) feet.round(0.09, 0.09, 0.06, 1.3, T.steel, times(move([x, 0, k * 2.95]), UP), 12).round(0.42, 0.42, 0, 0.08, T.ink, times(move([x, 0, k * 2.95]), UP)); }
  });
  truck.pull([[6.29, 1.95], [6.31, 1.95], [6.08, 2.62], [6.06, 2.62]], -1.02, 1.02, T.glass).round(0.3, 0.3, -0.7, 0.7, T.steel, times(move([0.1, 0.84, 1]), ALONG)).round(0.11, 0.11, -1.02, -0.98, T.cream, times(move([6.5 - 1, 1.1, 0]), ALONG), 12);
  both((k) => truck.round(0.13, 0.13, 6.5, 6.53, T.cream, times(move([0, 0.98, k * 0.95]), ALONG), 14));
  hood.box([3.15, 1.86, 0], [1.7, 0.72, 2.2], T.body); for (let i = 0; i < 4; i++) hood.box([2.65 + i * 0.33, 1.86, 1.105], [0.16, 0.42, 0.03], T.ink);
  upper.box([-0.2, 0.3, 0], [3.3, 0.2, 1.5], T.body); both((k) => upper.pull([[-1.85, 0.4], [1.25, 0.4], [1.25, 0.85], [-0.55, 1.95], [-1.25, 1.95], [-1.85, 1.1]], k * 0.6 - 0.07, k * 0.6 + 0.07, T.body).round(0.17, 0.17, 0, 0.05, T.ink, times(move([PIVOT[0], PIVOT[1], k * 0.67]), spin("y", k > 0 ? 0 : Math.PI)), 14));
  upper.round(0.34, 0.34, -0.46, 0.46, T.steel, move([-1.35, 0.95, 0])).round(0.48, 0.48, -0.5, -0.44, T.ink, move([-1.35, 0.95, 0])).round(0.48, 0.48, 0.44, 0.5, T.ink, move([-1.35, 0.95, 0]));
  weight.pull([[-3, 0.3], [-1.95, 0.3], [-1.95, 1.55], [-2.75, 1.55], [-3, 1.25]], -1.22, 1.22, T.ink).box([-2.45, 0.9, 1.225], [0.62, 0.5, 0.02], T.cream);
  cabin.pull([[0.2, 0.42], [1.5, 0.42], [1.72, 0.95], [1.45, 2.05], [0.2, 2.05]], 0.78, 1.6, T.cream).pull([[0.42, 0.98], [1.5, 0.98], [1.3, 1.86], [0.42, 1.86]], 1.6, 1.615, T.glass).pull([[1.71, 1.02], [1.73, 1.02], [1.52, 1.88], [1.5, 1.88]], 0.88, 1.5, T.glass);
  boom.pull(beam(1), -0.7, 7.7, T.body, ALONG).pull(beam(1.12), 7.45, 7.72, T.deep, ALONG).box([-0.1, -0.3, 0], [0.9, 0.5, 0.5], T.deep).box([3.55, -0.55, 0], [0.6, 0.24, 0.5], T.deep);
  boom2.pull(beam(0.86), 0.6, 8.15, T.body, ALONG).pull(beam(0.97), 7.95, 8.17, T.deep, ALONG);
  boom3.pull(beam(0.72), 1, 8.55, T.body, ALONG); both((k) => boom3.pull([[8.4, -0.32], [9, -0.34], [9.16, -0.05], [8.9, 0.3], [8.4, 0.3]], k * 0.27 - 0.03, k * 0.27 + 0.03, T.deep)); boom3.round(0.26, 0.26, -0.2, 0.2, T.steel, move([8.88, -0.02, 0]));
  hook.pull([[-0.24, -0.28], [0.24, -0.28], [0.3, 0.1], [0.16, 0.34], [-0.16, 0.34], [-0.3, 0.1]], -0.17, 0.17, T.red).round(0.2, 0.2, 0.17, 0.2, T.cream, undefined, 16).round(0.06, 0.06, -0.55, -0.25, T.ink, times(UP, move([0, 0, 0])), 10);
  hook.pipe([[0, -0.5, 0], [0.13, -0.62, 0], [0.16, -0.8, 0], [0.04, -0.95, 0], [-0.13, -0.92, 0], [-0.2, -0.78, 0]], 0.055, T.ink);
  hook.box([0, -2.55, 0], [1.9, 1.05, 1.3], T.cream); for (const x of [-0.62, 0, 0.62]) hook.box([x, -2.55, 0.655], [0.12, 1.05, 0.03], T.deep); hook.box([0, -3.1, 0], [2.05, 0.1, 1.42], T.ink);
  return [{ frame: "truck", solid: truck }, { frame: "hood", solid: hood }, { frame: "upper", solid: upper }, { frame: "weight", solid: weight }, { frame: "cabin", solid: cabin }, { frame: "boom", solid: boom }, { frame: "boom2", solid: boom2 }, { frame: "boom3", solid: boom3 }, { frame: "hook", solid: hook }, { frame: "leg", solid: feet }];
}

/** The rope from the drum over the boom to the hook, and the slings below it. */
export function ropes(f: Frames): V[][] {
  const head = at(f.boom3, [8.88, 0.26, 0]), tip = at(f.boom3, TIP), hook = (p: V) => at(f.hook, p), sling = (x: number, z: number): V[] => [hook([0, -0.93, 0]), hook([x, -2.03, z])];
  return [[at(f.upper, [-1.35, 1.29, 0]), at(f.boom, [0.2, 0.62, 0]), at(f.boom, [7.6, 0.62, 0]), head], [add(tip, [0.12, 0, 0]), hook([0.12, 0.2, 0])], [add(tip, [-0.12, 0, 0]), hook([-0.12, 0.2, 0])], sling(0.9, 0.6), sling(-0.9, 0.6), sling(0.9, -0.6), sling(-0.9, -0.6)];
}

const S = () => new Solid();
/** Each part in its own size, about one unit wide, so that it can be shown big. `k` is its size on the crane. */
type Shape = { solid: Solid; frame: Frame; place: M; k: number; big?: number; high?: number };
const put = (p: V, m?: M) => (m ? times(move(p), m) : move(p));
export const SHAPES: Record<Part, () => Shape> = {
  hoistBrake: () => ({ solid: S().round(0.5, 0.5, -0.3, -0.2).round(0.44, 0.44, -0.12, -0.04, T.ink).round(0.5, 0.5, 0.04, 0.14).round(0.44, 0.44, 0.22, 0.3, T.ink).round(0.13, 0.13, -0.46, 0.46, T.steel, undefined, 14), frame: "upper", place: put([-1.35, 0.95, 0.62]), k: 0.55 }),
  hoistValve: () => ({ solid: S().box([0, 0, 0], [0.8, 0.5, 0.5]).round(0.16, 0.16, 0.4, 0.72, T.steel, ALONG, 6).round(0.13, 0.13, 0.25, 0.42, T.ink, times(move([-0.18, 0, 0]), UP), 12).round(0.13, 0.13, 0.25, 0.42, T.ink, times(move([0.18, 0, 0]), UP), 12), frame: "upper", place: put([-1.35, 0.5, -0.4]), k: 0.45 }),
  hoistMotor: () => ({ solid: S().round(0.34, 0.34, -0.35, 0.3).round(0.46, 0.46, 0.3, 0.42).round(0.22, 0.2, -0.6, -0.35, T.steel).round(0.1, 0.1, 0.42, 0.7, T.steel, undefined, 12).round(0.1, 0.1, 0.3, 0.46, T.ink, times(move([0, 0, -0.1]), UP), 12), frame: "upper", place: put([-1.35, 0.95, -0.78]), k: 0.55 }),
  hoistGear: () => ({ solid: S().gear(0.58, 14, -0.14, 0.14).round(0.24, 0.24, 0.14, 0.2, T.ink).round(0.12, 0.12, -0.26, 0.3, T.steel, undefined, 12), frame: "upper", place: put([-1.35, 0.95, 0.3]), k: 0.5 }),
  topSwitch: () => ({ solid: S().box([0, 0.3, 0], [0.42, 0.42, 0.3]).box([0.28, 0.32, 0], [0.2, 0.08, 0.08], T.steel).round(0.025, 0.025, -0.32, 0.32, T.ink, times(move([0.38, 0, 0]), UP), 6).round(0.17, 0.12, -0.55, -0.28, T.red, times(move([0.38, 0, 0]), UP), 14), frame: "boom3", place: put([8.5, -0.4, 0.2]), k: 0.7 }),
  boomCylinder: () => ({ solid: S().round(0.2, 0.2, -1.6, 0.3, 0, ALONG, 20).round(0.12, 0.12, 0.3, 1.6, T.steel, ALONG, 16).round(0.22, 0.22, -0.1, 0.1, T.ink, move([-1.65, 0, 0]), 16).round(0.17, 0.17, -0.1, 0.1, T.ink, move([1.65, 0, 0]), 14), frame: "upper", place: move([0.95, 0.75, 0]), k: 1, big: 0.72, high: 0.6 }),
  boomValve: () => ({ solid: S().box([0, 0, 0], [0.5, 0.7, 0.44]).round(0.13, 0.13, 0.35, 0.6, T.steel, UP, 6).round(0.12, 0.12, 0.22, 0.4, T.ink, move([0, 0.15, 0]), 12).round(0.12, 0.12, 0.22, 0.4, T.ink, move([0, -0.17, 0]), 12), frame: "upper", place: put([0.95, 0.95, 0.35]), k: 0.45 }),
  boomHose: () => ({ solid: S().pipe([[-0.6, -0.4, 0], [-0.5, 0, 0], [-0.25, 0.28, 0.05], [0.1, 0.32, 0.1], [0.36, 0.1, 0.1], [0.5, -0.2, 0.05], [0.62, -0.42, 0]], 0.09).round(0.13, 0.13, -0.56, -0.36, T.steel, times(move([-0.6, 0, 0]), UP), 6).round(0.13, 0.13, -0.58, -0.38, T.steel, times(move([0.62, 0, 0]), UP), 6), frame: "upper", place: put([0.6, 1.1, 0.3]), k: 0.7 }),
  pads: () => { const s = S(); both((k) => { s.box([k * 0.34, 0.36, 0], [0.5, 0.14, 0.42]); s.box([k * 0.5, -0.12, 0], [0.13, 0.5, 0.42]); }); return { solid: s, frame: "boom", place: put([7.4, 0, 0], ALONG), k: 0.85 }; },
  teleCylinder: () => ({ solid: S().round(0.15, 0.15, -1.7, 0.5, 0, ALONG, 18).round(0.085, 0.085, 0.5, 1.7, T.steel, ALONG, 14).round(0.19, 0.19, 0.38, 0.54, T.ink, ALONG, 18).box([-1.75, 0, 0], [0.16, 0.36, 0.3], T.ink), frame: "boom", place: put([4, 0, 0]), k: 1.4, big: 0.7, high: 0.6 }),
  pump: () => ({ solid: S().round(0.36, 0.42, -0.4, 0.1).round(0.5, 0.5, 0.1, 0.22).round(0.11, 0.11, 0.22, 0.6, T.steel, undefined, 12).box([0, 0.4, -0.18], [0.34, 0.24, 0.3], T.ink).box([0, -0.4, -0.18], [0.34, 0.24, 0.3], T.ink), frame: "truck", place: put([2, 1.75, 0.4]), k: 0.55 }),
  cooler: () => { const s = S().box([0, 0, 0], [1.1, 0.95, 0.2]).ring(0.3, 0.4, 0.1, 0.2, T.ink).round(0.09, 0.09, 0.1, 0.2, T.ink, undefined, 12); for (let i = 0; i < 4; i++) s.box([0, 0, 0.13], [0.62, 0.1, 0.03], T.steel, spin("z", i * Math.PI / 4)); return { solid: s, frame: "truck", place: put([3.85, 1.85, 0], ALONG), k: 0.75 }; },
  filter: () => ({ solid: S().round(0.3, 0.3, -0.5, 0.28, 0, UP).round(0.36, 0.36, 0.28, 0.46, T.ink, UP).round(0.12, 0.12, 0.46, 0.58, T.steel, UP, 6).round(0.305, 0.305, -0.2, -0.05, T.cream, UP), frame: "truck", place: put([2.05, 1.95, -0.5]), k: 0.5 }),
  engine: () => { const s = S().box([0, -0.05, 0], [1.1, 0.5, 0.5]).pull([[-0.5, 0.2], [0.5, 0.2], [0.42, 0.42], [-0.42, 0.42]], -0.16, 0.16, T.ink).round(0.3, 0.3, 0.56, 0.62, T.steel, ALONG).box([0, -0.38, 0], [0.8, 0.16, 0.36], T.ink); for (let i = 0; i < 4; i++) s.round(0.06, 0.06, 0.25, 0.42, T.steel, move([-0.38 + i * 0.25, 0.02, 0]), 10); return { solid: s, frame: "truck", place: put([3.05, 1.8, 0]), k: 1 }; },
  turnBrake: () => ({ solid: S().round(0.4, 0.4, -0.4, -0.28, 0, UP).round(0.35, 0.35, -0.22, -0.16, T.ink, UP).round(0.4, 0.4, -0.1, -0.02, 0, UP).round(0.35, 0.35, 0.04, 0.1, T.ink, UP).round(0.4, 0.26, 0.16, 0.44, 0, UP).round(0.1, 0.1, -0.55, 0.52, T.steel, UP, 12), frame: "upper", place: put([0.62, 0.55, -0.3]), k: 0.5 }),
  turnMotor: () => ({ solid: S().round(0.28, 0.28, -0.15, 0.55, 0, UP).round(0.4, 0.4, -0.25, -0.15, 0, UP).gear(0.26, 9, -0.6, -0.32, T.steel, UP).round(0.09, 0.09, 0.24, 0.42, T.ink, move([0.1, 0.32, 0]), 12).round(0.09, 0.09, 0.24, 0.42, T.ink, move([-0.12, 0.32, 0]), 12), frame: "upper", place: put([0.62, 0.62, 0.25]), k: 0.55 }),
  turnRing: () => ({ solid: S().ring(0.62, 0.86, 0, 0.17, 0, UP).ring(0.54, 0.62, 0.03, 0.14, T.steel, UP).gear(0.93, 40, 0.05, 0.12, T.ink, UP), frame: "upper", place: put([0, 0, 0]), k: 1, big: 0.85, high: 0.6 }),
  legValve: () => ({ solid: S().box([0, 0, 0], [0.9, 0.42, 0.42]).round(0.14, 0.14, 0.45, 0.68, T.steel, ALONG, 6).round(0.14, 0.14, -0.68, -0.45, T.steel, ALONG, 6).round(0.11, 0.11, 0.21, 0.36, T.ink, times(move([-0.2, 0, 0]), UP), 12).round(0.11, 0.11, 0.21, 0.36, T.ink, times(move([0.2, 0, 0]), UP), 12), frame: "truck", place: put([1.5, 1.62, 2.95]), k: 0.42 }),
  legCylinder: () => ({ solid: S().round(0.19, 0.19, 0, 0.9, 0, UP, 18).round(0.11, 0.11, -0.8, 0, T.steel, UP, 14).round(0.22, 0.22, 0.9, 1, T.ink, UP, 18), frame: "leg", place: put([1.5, 0.75, 2.95]), k: 0.72, big: 0.9, high: 1.2 }),
  ground: () => ({ solid: S().round(0.62, 0.62, 0, 0.1, 0, UP).round(0.2, 0.16, 0.1, 0.3, T.ink, UP, 16).pull([[-0.8, -0.38], [0.72, -0.44], [0.82, -0.12], [-0.72, -0.08]], -0.6, 0.6, T.deep), frame: "leg", place: put([1.5, 0, 2.95]), k: 0.7 }),
  loadSensor: () => ({ solid: S().round(0.24, 0.24, -0.1, 0.4, 0, UP, 6).round(0.16, 0.16, -0.42, -0.1, T.steel, UP, 14).round(0.13, 0.13, 0.4, 0.52, T.ink, UP, 12).pipe([[0, 0.5, 0], [0.05, 0.68, 0], [0.24, 0.76, 0], [0.42, 0.62, 0]], 0.045, T.ink), frame: "upper", place: put([1.05, 0.62, -0.3]), k: 0.42 }),
  lengthReel: () => ({ solid: S().round(0.5, 0.5, -0.2, -0.12).round(0.34, 0.34, -0.12, 0.12, T.ink).round(0.5, 0.5, 0.12, 0.2).round(0.12, 0.12, 0.2, 0.28, T.steel, undefined, 6).pipe([[0.32, 0.1, 0], [0.62, 0.34, 0], [0.86, 0.52, 0]], 0.03, T.ink), frame: "boom", place: put([1.4, 0.1, 0.46]), k: 0.5 }),
  computer: () => ({ solid: S().box([0, 0, 0], [0.95, 0.7, 0.22]).box([-0.1, 0.06, 0.115], [0.58, 0.42, 0.02], T.glass).box([0.34, 0.14, 0.125], [0.1, 0.1, 0.04], T.red).box([0.34, -0.04, 0.125], [0.1, 0.1, 0.04], T.ink).box([0, -0.45, -0.02], [0.2, 0.22, 0.12], T.ink), frame: "cabin", place: put([1.3, 1.2, 1.05], spin("y", -Math.PI / 2)), k: 0.38 }),
  slipRing: () => { const s = S().round(0.12, 0.12, -0.55, 0.6, T.steel, UP, 14); for (let i = 0; i < 4; i++) s.round(0.34, 0.34, -0.4 + i * 0.23, -0.28 + i * 0.23, i % 2 ? T.ink : T.part, UP); return { solid: s.box([0.42, -0.02, 0], [0.1, 0.8, 0.16], T.ink), frame: "upper", place: put([0, 0.5, 0]), k: 0.5 }; },
  joystick: () => ({ solid: S().box([0, -0.38, 0], [0.7, 0.16, 0.6]).round(0.26, 0.12, -0.3, -0.08, T.ink, UP, 18).round(0.055, 0.055, -0.1, 0.3, T.steel, UP, 10).round(0.15, 0.12, 0.28, 0.58, 0, UP, 14).round(0.05, 0.05, 0.58, 0.63, T.red, UP, 10), frame: "cabin", place: put([0.9, 0.95, 1.2]), k: 0.35 }),
};
/** The boom cylinder is as long as the boom angle needs. */
export function cylinderHome(f: Frames): M {
  const a = at(f.upper, [0.95, 0.75, 0]), b = at(f.boom, [3.55, -0.62, 0]), middle = mul(add(a, b), 0.5), d = Math.hypot(...sub(b, a)), m = times(between(a, b), scale(1)), o = new Float32Array(m);
  for (let i = 0; i < 3; i++) o[i] = m[i] * (d / 3.3);
  o.set(middle, 12);
  return o;
}
