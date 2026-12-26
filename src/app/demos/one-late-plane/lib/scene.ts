import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { STANDS } from "./plan.ts";
import type { Flight, Move, Slot } from "./plan.ts";

export type Rect = { left: number; top: number; width: number; height: number };
export type Look = "plain" | "late" | "held" | "moved";
const X = [-15, -5.4, 3.4, 11, 19.6], PARK = 7.2, LANE = 16.5, HOLD = 21.5;
const SIZE = [0.62, 0.9, 1.08];
const INK = "#1c170c", RED = "#d4210b", BLUE = "#1338e8";
const side = (n: number) => (n % 2 ? -1 : 1);
const column = (n: number) => X[Math.floor((n - 1) / 2)];

const block = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const plain = (g: THREE.BufferGeometry) => { const r = g.index ? g.toNonIndexed() : g; r.deleteAttribute("uv"); return r; };
const join = (...g: THREE.BufferGeometry[]) => mergeGeometries(g.map(plain))!;

/** A jet with its nose at +z, about 8 long. Body and paint are separate, so the paint can change. */
function jet(engines: number) {
  const line = [[0, -4.15], [0.1, -4.1], [0.3, -3.5], [0.5, -2.5], [0.58, -1.6], [0.58, 2.8], [0.52, 3.4], [0.38, 3.8], [0.2, 4.02], [0, 4.1]].map(([r, z]) => new THREE.Vector2(r, z));
  const hull = new THREE.LatheGeometry(line, 24).rotateX(Math.PI / 2).scale(1, engines > 2 ? 1.22 : 1, 1).translate(0, 1.15, 0);
  const slab = (p: [number, number][], thick: number) => new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: false });
  const wing = (s: number, p: [number, number][], y: number, rise: number) => slab(p.map(([x, z]) => [x * s, z] as [number, number]), 0.09).rotateX(Math.PI / 2).rotateZ(s * rise).translate(0, y, 0);
  const main: [number, number][] = [[0.2, 1.35], [4.1, -1.15], [4.2, -1.65], [1.5, -0.75], [0.2, -0.75]], tail: [number, number][] = [[0.1, -2.9], [1.6, -3.75], [1.6, -4.1], [0.1, -3.75]];
  const body = join(hull, wing(1, main, 0.95, 0.07), wing(-1, main, 0.95, 0.07), wing(1, tail, 1.35, 0.05), wing(-1, tail, 1.35, 0.05));
  const at = engines > 2 ? [[1.35, 0.75], [2.6, -0.05]] : [[1.45, 0.65]];
  const fin = slab([[2.6, 0], [3.95, 0], [4.35, 1.75], [3.75, 1.75]], 0.1).rotateY(Math.PI / 2).translate(-0.05, 1.5, 0);
  const paint = join(fin, ...at.flatMap(([x, z]) => [x, -x].map((v) => new THREE.CylinderGeometry(0.25, 0.2, 0.95, 16).rotateX(Math.PI / 2).translate(v, 0.62, z))));
  return { body, paint, glass: block(0.66, 0.16, 0.3, 0, engines > 2 ? 1.5 : 1.42, 3.42) };
}

function painted(text: string, colour: string) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!; g.fillStyle = colour; g.font = "800 190px 'Overpass Variable', Overpass, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 128, 140, 250);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
}

type Pose = { x: number; z: number; turn: number } | null;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
function along(path: THREE.CatmullRomCurve3, t: number) {
  const u = Math.min(1, Math.max(0, t)), p = path.getPointAt(u), d = path.getTangentAt(u);
  return { x: p.x, z: p.z, turn: Math.atan2(d.x, d.z) };
}
const curve = (...p: [number, number][]) => new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");

const PATHS = new Map(STANDS.map(({ n }) => {
  const x = column(n), s = side(n);
  return [n, {
    direct: curve([74, s * LANE], [40, s * LANE], [x + 9, s * LANE], [x + 4, s * (LANE - 0.4)], [x + 0.7, s * (LANE - 3)], [x, s * 11], [x, s * PARK]),
    toHold: curve([74, s * HOLD], [40, s * HOLD], [x + 7, s * HOLD]),
    fromHold: curve([x + 7, s * HOLD], [x + 4, s * (HOLD - 0.5)], [x + 0.8, s * (HOLD - 4)], [x, s * 12], [x, s * PARK]),
    push: curve([x, s * PARK], [x, s * 12], [x + 2, s * (LANE - 1)], [x + 6, s * LANE]),
  }];
}));

/** Where a plane is at a minute of the evening. */
export function pose(slot: Slot, t: number): Pose {
  const p = PATHS.get(slot.stand)!, x = column(slot.stand), s = side(slot.stand);
  if (slot.wait) {
    if (t < slot.arr - 8) return null;
    if (t < slot.arr) return along(p.toHold, 1 - (1 - (t - slot.arr + 8) / 8) ** 2);
    if (t < slot.on - 5) return { x: x + 7, z: s * HOLD, turn: -Math.PI / 2 };
    if (t < slot.on) return along(p.fromHold, ease((t - slot.on + 5) / 5));
  } else {
    if (t < slot.on - 9) return null;
    if (t < slot.on) return along(p.direct, 1 - (1 - (t - slot.on + 9) / 9) ** 1.8);
  }
  if (t <= slot.off) return { x, z: s * PARK, turn: s > 0 ? Math.PI : 0 };
  if (t < slot.off + 4) {
    const u = ease((t - slot.off) / 4), at = along(p.push, u);
    return { x: at.x, z: at.z, turn: s > 0 ? mix(Math.PI, 1.5 * Math.PI, ease(u)) : mix(0, -Math.PI / 2, ease(u)) };
  }
  if (t < slot.off + 12) return { x: x + 6 - 100 * ((t - slot.off - 4) / 8) ** 2, z: s * LANE, turn: -Math.PI / 2 };
  return null;
}

export class Apron {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 260);
  private shapes = [jet(2), jet(2), jet(4)];
  private planes = new Map<number, { all: THREE.Group; body: THREE.Mesh; paint: THREE.Mesh; size: number }>();
  private pads = new Map<number, THREE.MeshStandardMaterial>();
  private bridges = new Map<number, THREE.Group>();
  private arcs = new THREE.Group();
  private white = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.55 });
  private ink = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.7 });
  private red = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.6, emissive: RED, emissiveIntensity: 0.25 });
  private blue = new THREE.MeshStandardMaterial({ color: BLUE, roughness: 0.6, emissive: BLUE, emissiveIntensity: 0.25 });
  private slots: Slot[] = [];
  private tags = new Map<number, HTMLElement>();
  private size = { w: 1, h: 1 };
  private area: Rect = { left: 0, top: 0, width: 1, height: 1 };
  private at = 0;
  private queued = 0;

  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0, 0);
    const { scene } = this;
    const sun = new THREE.DirectionalLight("#fff3d6", 2.7);
    sun.position.set(-34, 46, 26); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3; sun.shadow.normalBias = 0.05;
    Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 40, bottom: -40, near: 1, far: 140 });
    scene.add(sun, new THREE.HemisphereLight("#ffffff", "#ffcf4a", 1.7));
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(260, 200).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.ShadowMaterial({ color: "#6b3c00", opacity: 0.42 }));
    shade.receiveShadow = true; scene.add(shade);

    // The painted ground.
    const flat = (g: THREE.BufferGeometry, colour: string, y: number) => scene.add(new THREE.Mesh(g.translate(0, y, 0), new THREE.MeshBasicMaterial({ color: colour })));
    const strip = (w: number, d: number, x: number, z: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0, z);
    flat(join(strip(260, 5.4, 0, LANE), strip(260, 5.4, 0, -LANE)), "#f0ae00", 0.005);
    const lines: THREE.BufferGeometry[] = [], dashes: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) for (let x = -90; x < 90; x += 2.4) dashes.push(strip(1.3, 0.16, x, s * LANE));
    for (const { n, max, bus } of STANDS) {
      const x = column(n), s = side(n), w = [6, 8.2, 9.2][max];
      lines.push(strip(0.16, 11.5, x, s * 8.8));
      const pad = new THREE.MeshStandardMaterial({ color: "#ffd84f", roughness: 1 });
      this.pads.set(n, pad); scene.add(new THREE.Mesh(strip(w - 0.5, 9.2, x, s * PARK).translate(0, 0.01, 0), pad));
      const number = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), painted(String(n), INK));
      number.position.set(x - w / 2 + 1.35, 0.045, s * PARK + 3.4); number.renderOrder = 1; scene.add(number);
      if (bus) {
        const coach = new THREE.Mesh(block(1.05, 1, 3, 0, 0.72, 0), this.white);
        coach.add(new THREE.Mesh(block(1.08, 0.36, 2.7, 0, 0.9, 0), this.ink));
        coach.position.set(x + 4.9, 0, s * 5.6); coach.castShadow = true; scene.add(coach);
      } else {
        // The bridge, which is only there when a plane is.
        const g = new THREE.Group();
        const walk = new THREE.Mesh(join(block(0.62, 0.62, 3.1, 0, 1.4, 0), block(1, 0.85, 0.85, 0, 1.4, s * 1.65), block(0.16, 1.1, 0.16, 0, 0.55, s * 1.3)), this.ink);
        walk.position.set(x + 1.05 * SIZE[max] + 0.35, 0, s * 3.1); walk.castShadow = true; g.add(walk); scene.add(g); this.bridges.set(n, g);
      }
    }
    flat(join(...lines), INK, 0.035); flat(join(...dashes), "#ffffff", 0.036);

    // The pier.
    const roof = new THREE.Mesh(join(block(37.5, 1.7, 3.4, -2.6, 1.55, 0), block(38.1, 0.22, 4, -2.6, 2.5, 0), block(9, 3.2, 7, -25, 1.6, 0)), this.ink);
    const glass = new THREE.Mesh(block(37.6, 0.75, 3.5, -2.6, 1.65, 0), new THREE.MeshStandardMaterial({ color: "#fff1b8", emissive: "#ffdf7a", emissiveIntensity: 0.7 }));
    const ribs = new THREE.Mesh(join(...Array.from({ length: 24 }, (_, i) => block(0.14, 0.8, 3.56, -20.8 + i * 1.58, 1.65, 0)), ...Array.from({ length: 9 }, (_, i) => block(2.4, 0.16, 1.5, -19 + i * 4, 2.68, 0))), this.ink);
    for (const m of [roof, glass, ribs]) { m.castShadow = m.receiveShadow = true; scene.add(m); }
    scene.add(new THREE.Mesh(join(...Array.from({ length: 9 }, (_, i) => block(2.1, 0.05, 1.2, -19 + i * 4, 2.8, 0))), this.white));

    // Carts and trucks beside the stands.
    const carts: THREE.BufferGeometry[] = [], cabs: THREE.BufferGeometry[] = [];
    for (const { n, max } of STANDS) {
      const x = column(n), s = side(n), k = SIZE[max];
      for (let i = 0; i < 3; i++) carts.push(block(0.55, 0.45, 0.8, x - 2.1 * k - 0.2, 0.34, s * (5.1 + i * 0.95)));
      carts.push(block(0.8, 0.95, 1.7, x + 2.5 * k, 0.62, s * 10.4)); cabs.push(block(0.8, 0.7, 0.55, x + 2.5 * k, 0.5, s * 11.6));
    }
    for (const [g, m] of [[carts, this.white], [cabs, this.ink]] as const) { const mesh = new THREE.Mesh(join(...g), m); mesh.castShadow = true; scene.add(mesh); }
    scene.add(this.arcs);
  }

  setFlights(flights: Flight[]) {
    for (const p of this.planes.values()) this.scene.remove(p.all);
    this.planes.clear();
    for (const f of flights) {
      const g = this.shapes[f.size], all = new THREE.Group(), body = new THREE.Mesh(g.body, this.white), paint = new THREE.Mesh(g.paint, this.ink);
      body.castShadow = paint.castShadow = body.receiveShadow = true;
      all.add(body, paint, new THREE.Mesh(g.glass, this.ink)); all.scale.setScalar(SIZE[f.size]); all.visible = false;
      this.planes.set(f.id, { all, body, paint, size: SIZE[f.size] }); this.scene.add(all);
    }
  }

  show(slots: Slot[], looks: Record<number, Look>, moves: Move[], blocked: number[], closed: number[]) {
    this.slots = slots;
    for (const [id, p] of this.planes) {
      const l = looks[id] ?? "plain";
      p.body.material = l === "late" ? this.red : this.white;
      p.paint.material = l === "late" ? this.white : l === "held" ? this.red : l === "moved" ? this.blue : this.ink;
    }
    const goes = new Set(moves.map((m) => m.to));
    for (const [n, m] of this.pads) m.color.set(closed.includes(n) ? "#6d5a26" : blocked.includes(n) ? "#ff7a4d" : goes.has(n) ? "#8fa5ff" : "#ffd84f");
    for (const a of [...this.arcs.children] as THREE.Mesh[]) { a.geometry.dispose(); this.arcs.remove(a); }
    for (const m of moves) {
      const a = new THREE.Vector3(column(m.from), 0.3, side(m.from) * 9.5), b = new THREE.Vector3(column(m.to), 0.9, side(m.to) * 9.5), high = 4 + a.distanceTo(b) * 0.32;
      const line = new THREE.CubicBezierCurve3(a, a.clone().setY(high), b.clone().setY(high), b);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(line, 40, 0.17, 8), this.blue), tip = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 16).rotateX(Math.PI).translate(b.x, 0.7, b.z), this.blue);
      tube.castShadow = true; this.arcs.add(tube, tip);
    }
    this.draw();
  }

  setTags(tags: Map<number, HTMLElement>) { this.tags = tags; this.draw(); }
  setTime(t: number) { this.at = t; this.draw(); }
  layout(w: number, h: number, area: Rect) {
    this.size = { w, h }; this.area = area;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.6)); this.renderer.setSize(w, h, false);
    this.render();
  }
  private draw() { if (!this.queued) this.queued = requestAnimationFrame(() => { this.queued = 0; this.render(); }); }

  render() {
    const { camera, area } = this, { w, h } = this.size, t = this.at, there = new Set<number>();
    for (const p of this.planes.values()) p.all.visible = false;
    for (const s of this.slots) {
      const p = this.planes.get(s.id), at = pose(s, t);
      if (!p || !at) continue;
      p.all.visible = true; p.all.position.set(at.x, 0, at.z); p.all.rotation.y = at.turn;
      if (t >= s.on && t <= s.off) there.add(s.stand);
    }
    for (const [n, g] of this.bridges) g.visible = there.has(n);

    camera.position.set(-0.3, 1.02, 1).normalize().multiplyScalar(110); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y, z] of [[-22, 0, 14], [-22, 0, -13], [24, 0, 14], [24, 0, -13], [-15, 4, -10]]) {
      const c = new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y);
    }
    const unit = Math.max((x1 - x0) / area.width, (y1 - y0) / area.height);
    const cx = (x0 + x1) / 2 - (area.left + area.width / 2 - w / 2) * unit, cy = (y0 + y1) / 2 + (area.top + area.height / 2 - h / 2) * unit;
    camera.left = cx - (w / 2) * unit; camera.right = cx + (w / 2) * unit; camera.top = cy + (h / 2) * unit; camera.bottom = cy - (h / 2) * unit;
    camera.updateProjectionMatrix();
    this.renderer.render(this.scene, camera);
    for (const [id, el] of this.tags) {
      const p = this.planes.get(id);
      if (!p?.all.visible) { el.style.visibility = "hidden"; continue; }
      const v = p.all.position.clone().setY(2.7 * p.size).project(camera), px = ((v.x + 1) / 2) * w, py = ((1 - v.y) / 2) * h;
      el.style.visibility = px < area.left - 10 || px > area.left + area.width + 10 ? "hidden" : "visible";
      el.style.transform = `translate(${px}px, ${py}px) translate(-50%, -100%)`;
    }
  }

  dispose() {
    cancelAnimationFrame(this.queued);
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose(); } } });
    this.renderer.dispose();
  }
}
