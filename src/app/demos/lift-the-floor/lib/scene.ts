import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BOXES, DEVICES, DEVICE, effect, needs } from "./map.ts";
import type { BoxId, Device, Kind } from "./map.ts";
import type { Call } from "./find.ts";

export type Rect = { left: number; top: number; width: number; height: number };
export type Show = { calls: Call[]; p: Record<string, number>; solved: BoxId | null; focus: BoxId | null };

const W = 20, D = 14, HIGH = 12.6, LOW = 0.42;
const CORAL = new THREE.Color("#ff5b38"), PALE = new THREE.Color("#b9c8ff"), GOOD = new THREE.Color("#8df0c8");

/** Where each box stands under the floor. */
const COLUMNS = [-7.4, -2.5, 2.5, 7.4], ROWS = [4.4, 0, -4.4];
const GRID: BoxId[] = ["deskA", "print", "login", "deskB", "names", "checkin", "address", "phones", "gateA", "wifi", "screens", "gateB"];
export const spot = (box: BoxId) => {
  const i = GRID.indexOf(box);
  return new THREE.Vector3(COLUMNS[i % 4], 0, ROWS[Math.floor(i / 4)]);
};

/** Where a place is on the floor. */
export function standOf(place: string): [number, number] {
  const i = Number(place.slice(1)) - 1;
  if (place[0] === "D") return [-8 + 3.2 * (i % 6), i < 6 ? 3.9 : 0.7];
  return [-8.75 + 2.5 * i, -5.6];
}
const OFFSET: Record<Kind, [number, number, number]> = {
  computer: [-0.25, 1.28, 0], printer: [0.52, 1.02, 0.02], phone: [0.12, 0.98, 0.2], reader: [0.75, 1.0, 0.75], screen: [0, 2.75, -0.35], tablet: [1.25, 1.15, 0.65],
};
export const pointOf = (device: Device) => {
  const [x, z] = standOf(device.place), [a, b, c] = OFFSET[device.kind];
  return new THREE.Vector3(x + a, b, z + c);
};

const block = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

function plane() {
  const body = new THREE.CapsuleGeometry(0.95, 8.6, 6, 20).rotateX(Math.PI / 2).translate(0, 1.75, -5);
  const shape = (points: [number, number][], thick: number) => {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  };
  const wing = shape([[0, 0], [5.4, -2.7], [5.4, -3.6], [0, -2.4]], 0.14).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 1.4, -6.2);
  const other = shape([[0, 0], [-5.4, -2.7], [-5.4, -3.6], [0, -2.4]], 0.14).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 1.4, -6.2);
  const fin = shape([[0, 0], [1.9, 0], [2.7, 2.3], [1.8, 2.3]], 0.14).rotateY(Math.PI / 2).translate(-0.07, 2.4, -7.7);
  const engines = [-2.3, 2.3].map((x) => new THREE.CylinderGeometry(0.42, 0.36, 1.5, 16).rotateX(Math.PI / 2).translate(x, 0.95, -5.7));
  return mergeGeometries([body, wing, other, fin, ...engines].map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { g.deleteAttribute("uv"); return g; }))!;
}

const THREAD = {
  vertexShader: `attribute vec3 from; attribute vec3 to; attribute vec4 tint; attribute float fat; uniform float rise; varying vec4 c; varying vec3 n;
    void main(){
      float t = position.y; vec3 a = vec3(from.x, from.y + rise, from.z);
      vec3 p = mix(a, to, t); p.y -= sin(t*3.14159)*.5*min(1., rise*.2);
      vec3 dir = normalize(to - a), side = normalize(cross(dir, vec3(.3,.1,1.))), up = cross(side, dir);
      vec3 out_ = side*position.x + up*position.z;
      c = tint; n = normalize(normalMatrix*out_);
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p + out_*fat, 1.);
    }`,
  fragmentShader: `varying vec4 c; varying vec3 n; uniform float seen;
    void main(){ gl_FragColor = vec4(c.rgb*(.72+.28*max(0.,n.y+n.z*.6)), c.a*seen);
      #include <colorspace_fragment>
    }`,
};

export class Airport {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  private floor = new THREE.Group();
  private things = new Map<string, THREE.Mesh>();
  private cabinets = new Map<BoxId, THREE.Mesh>();
  private threads: THREE.InstancedMesh | THREE.Mesh;
  private web: THREE.Mesh;
  private people: THREE.InstancedMesh;
  private planes: THREE.Mesh[];
  private crowd: { place: string; extra: boolean; x: number; z: number; size: number; goal: number }[] = [];
  private uniforms = { rise: { value: 0 }, seen: { value: 0 } };
  private paint = {
    ok: new THREE.MeshStandardMaterial({ color: "#26357e", roughness: 0.5 }),
    bad: new THREE.MeshStandardMaterial({ color: "#ff5b38", roughness: 0.6, emissive: "#ff3a14", emissiveIntensity: 0.55 }),
    good: new THREE.MeshStandardMaterial({ color: "#8df0c8", roughness: 0.6, emissive: "#46d6a0", emissiveIntensity: 0.35 }),
  };
  private lift = 0;
  private goal = 0;
  private until = 0;
  private last = 0;
  private request = 0;
  private area: Rect = { left: 0, top: 0, width: 1, height: 1 };
  private size = { w: 1, h: 1 };
  private now: Show = { calls: [], p: {}, solved: null, focus: null };
  private tags: { el: HTMLElement; at: () => THREE.Vector3 }[] = [];

  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.setClearColor(0x000000, 0);
    const { scene } = this;

    const sun = new THREE.DirectionalLight("#fff6ea", 2.5);
    sun.position.set(-9, 24, 13); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 60 });
    scene.add(sun, new THREE.HemisphereLight("#ffffff", "#6f86ff", 1.75));

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: "#0a1c78", opacity: 0.5 }));
    ground.receiveShadow = true; scene.add(ground);
    // The room under the floor.
    const pit = new THREE.Mesh(block(W, 0.06, D, 0, 0.03, 0), new THREE.MeshStandardMaterial({ color: "#1531a8", roughness: 1 }));
    pit.receiveShadow = true; scene.add(pit);

    const white = new THREE.MeshStandardMaterial({ color: "#f7f9ff", roughness: 0.85 });
    const jet = plane();
    this.planes = [0.4, 8.1].map((x) => {
      const mesh = new THREE.Mesh(jet, white);
      mesh.position.set(x, 0, -8.2); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
      return mesh;
    });

    // The floor and what stands on it.
    const slab = new THREE.Mesh(block(W + 0.5, 0.36, D + 0.5, 0, -0.18, 0), white);
    slab.castShadow = slab.receiveShadow = true;
    const carpet = new THREE.Mesh(mergeGeometries([block(W - 0.6, 0.02, 6, 0, 0.01, 3.4), block(W - 0.6, 0.02, 5.4, 0, 0.01, -3.9)]), new THREE.MeshStandardMaterial({ color: "#d6e0ff", roughness: 1 }));
    carpet.receiveShadow = true;
    this.floor.add(slab, carpet);

    const solid: THREE.BufferGeometry[] = [], seats: THREE.BufferGeometry[] = [];
    for (let i = 1; i <= 12; i++) {
      const [x, z] = standOf(`D${i}`);
      solid.push(block(1.9, 0.92, 0.62, x, 0.46, z), block(0.5, 0.36, 1.3, x + 1.28, 0.18, z + 0.1));
    }
    for (let i = 1; i <= 8; i++) {
      const [x, z] = standOf(`G${i}`);
      solid.push(block(1, 1, 0.5, x, 0.5, z), block(0.07, 2.5, 0.07, x - 0.6, 1.25, z - 0.35), block(0.07, 2.5, 0.07, x + 0.6, 1.25, z - 0.35), block(0.16, 0.9, 0.16, x + 0.75, 0.45, z + 0.75));
      for (let s = 0; s < 4; s++) seats.push(block(0.42, 0.42, 0.42, x - 0.8 + s * 0.52, 0.25, z + 2.7), block(0.42, 0.5, 0.1, x - 0.8 + s * 0.52, 0.6, z + 2.92));
    }
    // A low wall between check-in and gates, with two gaps for security.
    solid.push(block(7.4, 1.1, 0.16, -6.2, 0.55, -1.05), block(4.4, 1.1, 0.16, 1.4, 0.55, -1.05), block(4.4, 1.1, 0.16, 7.7, 0.55, -1.05));
    const furniture = new THREE.Mesh(mergeGeometries(solid), white);
    const chairs = new THREE.Mesh(mergeGeometries(seats), new THREE.MeshStandardMaterial({ color: "#7f97f5", roughness: 0.9 }));
    for (const m of [furniture, chairs]) { m.castShadow = m.receiveShadow = true; this.floor.add(m); }
    const window_ = new THREE.Mesh(block(W, 2.1, 0.06, 0, 1.05, -6.85), new THREE.MeshStandardMaterial({ color: "#cfe0ff", transparent: true, opacity: 0.28, roughness: 0.1 }));
    this.floor.add(window_);

    const shape: Record<Kind, THREE.BufferGeometry> = {
      computer: mergeGeometries([block(0.72, 0.46, 0.06, 0, 0, 0), block(0.1, 0.16, 0.06, 0, -0.29, 0)]),
      printer: block(0.42, 0.22, 0.36, 0, 0, 0), phone: block(0.17, 0.12, 0.26, 0, 0, 0),
      reader: block(0.36, 0.14, 0.36, 0, 0, 0), screen: block(1.5, 0.62, 0.1, 0, 0, 0), tablet: block(0.34, 0.05, 0.46, 0, 0, 0).rotateX(0.5),
    };
    for (const d of DEVICES) {
      const mesh = new THREE.Mesh(shape[d.kind], this.paint.ok);
      mesh.position.copy(pointOf(d)); mesh.castShadow = true;
      this.things.set(d.id, mesh); this.floor.add(mesh);
    }

    // People. The ones marked extra only come when something is broken.
    let seed = 5;
    const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 1; i <= 12; i++) {
      const [x, z] = standOf(`D${i}`);
      this.crowd.push({ place: `D${i}`, extra: false, x: x - 0.2, z: z - 0.62, size: 1, goal: 1 });
      for (let k = 0; k < 6; k++) this.crowd.push({ place: `D${i}`, extra: k > (i % 3 === 0 ? 0 : 1), x: x - 0.1 + (roll() - 0.5) * 0.3 + (k > 3 ? 0.75 : 0), z: z + 0.78 + (k % 4) * 0.52, size: k > (i % 3 === 0 ? 0 : 1) ? 0 : 1, goal: 0 });
    }
    for (let i = 1; i <= 8; i++) {
      const [x, z] = standOf(`G${i}`);
      this.crowd.push({ place: `G${i}`, extra: false, x: x - 0.25, z: z - 0.4, size: 1, goal: 1 });
      for (let k = 0; k < 7; k++) this.crowd.push({ place: `G${i}`, extra: k > 1, x: x + 0.1 + (roll() - 0.5) * 0.25 + (k > 3 ? -0.7 : 0.25), z: z + 0.85 + (k % 4) * 0.46, size: k > 1 ? 0 : 1, goal: 0 });
    }
    for (const d of DEVICES) if (d.kind === "tablet") { const p = pointOf(d); this.crowd.push({ place: d.place, extra: false, x: p.x, z: p.z - 0.32, size: 1, goal: 1 }); }
    const body = mergeGeometries([new THREE.CapsuleGeometry(0.17, 0.5, 4, 12).translate(0, 0.44, 0), new THREE.SphereGeometry(0.15, 14, 10).translate(0, 1.03, 0)].map((g) => g.toNonIndexed()));
    this.people = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ roughness: 0.9 }), this.crowd.length);
    this.people.castShadow = true; this.people.frustumCulled = false;
    const clothes = ["#ffffff", "#0f1f6b", "#8ea4ff", "#c9d4ff", "#3a54d6", "#ffffff"].map((c) => new THREE.Color(c));
    this.crowd.forEach((p, i) => { p.goal = p.size; this.people.setColorAt(i, clothes[Math.floor(roll() * clothes.length)]); });
    this.floor.add(this.people);
    scene.add(this.floor);

    // The boxes.
    const cabinet = mergeGeometries([block(2.1, 1.5, 1.3, 0, 0.81, 0), block(2.3, 0.1, 1.5, 0, 0.08, 0)]);
    const lamps = mergeGeometries(Array.from({ length: 12 }, (_, i) => block(0.2, 0.05, 0.03, -0.72 + (i % 6) * 0.29, 0.62 + Math.floor(i / 6) * 0.42, 0.66)));
    for (const { id } of BOXES) {
      const box = new THREE.Mesh(cabinet, new THREE.MeshStandardMaterial({ color: "#eef2ff", roughness: 0.6 }));
      box.position.copy(spot(id)); box.castShadow = box.receiveShadow = true;
      box.add(new THREE.Mesh(lamps, new THREE.MeshBasicMaterial({ color: "#2c49cf" })));
      this.cabinets.set(id, box); scene.add(box);
    }

    // Every thing on the floor hangs on some boxes. These are the quiet threads.
    const pairs = DEVICES.flatMap((d) => needs(d).map((b) => [d, b] as const));
    this.web = this.makeThreads(pairs.length);
    pairs.forEach(([d, b], i) => this.setThread(this.web, i, d, b, PALE, 0.2, 0.012));
    this.threads = this.makeThreads(90);
    this.threads.renderOrder = 3;
    scene.add(this.web, this.threads);
  }

  private makeThreads(count: number) {
    const tube = new THREE.CylinderGeometry(1, 1, 1, 6, 22, true).translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = tube.index; g.setAttribute("position", tube.attributes.position);
    g.setAttribute("from", new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("to", new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("tint", new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4));
    g.setAttribute("fat", new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
    g.instanceCount = count;
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...THREAD, uniforms: this.uniforms, transparent: true, depthWrite: false }));
    mesh.frustumCulled = false;
    return mesh;
  }

  private setThread(mesh: THREE.Mesh, i: number, d: Device, box: BoxId, colour: THREE.Color, alpha: number, fat: number) {
    const g = mesh.geometry, p = pointOf(d), q = spot(box);
    const spread = ((i * 7) % 11) / 11 - 0.5;
    g.attributes.from.setXYZ(i, p.x, 0, p.z); g.attributes.to.setXYZ(i, q.x + spread * 1.5, 1.56, q.z + (((i * 5) % 7) / 7 - 0.5) * 0.8);
    g.attributes.tint.setXYZW(i, colour.r, colour.g, colour.b, alpha); g.attributes.fat.setX(i, fat);
    for (const name of ["from", "to", "tint", "fat"]) g.attributes[name].needsUpdate = true;
  }

  /** HTML labels that follow a point in the scene. */
  follow(el: HTMLElement, what: { box: BoxId } | { device: string }) {
    const point = "box" in what ? spot(what.box) : pointOf(DEVICE[what.device]);
    const tag = { el, at: () => ("box" in what ? point.clone().setY(1.9) : point.clone().add(new THREE.Vector3(0, this.floor.position.y + 0.45, 0))) };
    this.tags.push(tag);
    this.draw();
    return () => { this.tags = this.tags.filter((t) => t !== tag); };
  }

  layout(w: number, h: number, area: Rect) {
    this.size = { w, h }; this.area = area;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.75));
    this.renderer.setSize(w, h, false);
    this.draw();
  }

  setLift(up: boolean, still: boolean) {
    this.goal = up ? 1 : 0;
    if (still) this.lift = this.goal;
    this.wake(still ? 0.05 : 2.4);
  }

  show(next: Show, still: boolean) {
    this.now = next;
    const { calls, p, solved, focus } = next;
    for (const d of DEVICES) this.things.get(d.id)!.material = this.paint.ok;
    for (const c of calls) this.things.get(c.device)!.material = solved ? this.paint.good : this.paint.bad;
    let i = 0;
    const g = this.threads.geometry as THREE.InstancedBufferGeometry;
    if (focus) for (const d of DEVICES) if (needs(d).includes(focus) && i < 90) this.setThread(this.threads, i++, d, focus, new THREE.Color("#ffffff"), 0.9, 0.03);
    for (const c of calls) {
      const d = DEVICE[c.device];
      for (const { id } of BOXES) {
        if (i >= 90 || !effect(id, d).some(([sign]) => sign === c.sign)) continue;
        const weight = p[id] ?? 0;
        if (solved) { if (id === solved) this.setThread(this.threads, i++, d, id, GOOD, 0.95, 0.07); }
        else this.setThread(this.threads, i++, d, id, CORAL, 0.3 + 0.7 * Math.min(1, weight * 1.6), 0.035 + 0.06 * weight);
      }
    }
    g.instanceCount = i;
    for (const [id, box] of this.cabinets) {
      const m = box.material as THREE.MeshStandardMaterial, w = p[id] ?? 0;
      const colour = solved === id ? GOOD : CORAL, share = solved ? (solved === id ? 1 : 0) : Math.min(1, w * 1.15);
      m.color.set("#eef2ff").lerp(colour, share); m.emissive.copy(colour).multiplyScalar(share * 0.45);
    }
    const waiting = new Set(calls.map((c) => DEVICE[c.device].place));
    for (const person of this.crowd) if (person.extra) person.goal = !solved && waiting.has(person.place) ? 1 : 0;
    if (still) for (const person of this.crowd) person.size = person.goal;
    this.wake(still ? 0.05 : 1.6);
  }

  private wake(seconds: number) {
    this.until = Math.max(this.until, performance.now() + seconds * 1000);
    if (this.request) return;
    this.last = 0;
    const tick = (now: number) => {
      this.step(this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016);
      this.last = now;
      this.draw();
      this.request = now < this.until || Math.abs(this.lift - this.goal) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    this.request = requestAnimationFrame(tick);
  }

  step(seconds: number) {
    const move = this.goal - this.lift;
    this.lift += Math.sign(move) * Math.min(Math.abs(move), seconds / 1.5);
    this.crowd.forEach((p, i) => {
      const gap = p.goal - p.size;
      if (gap) p.size += Math.sign(gap) * Math.min(Math.abs(gap), seconds * (1.4 + (i % 5) * 0.3));
    });
  }

  draw() {
    const { w, h } = this.size, { area, camera } = this;
    const smooth = this.lift * this.lift * (3 - 2 * this.lift);
    const y = LOW + smooth * HIGH;
    this.floor.position.y = y;
    this.uniforms.rise.value = y; this.uniforms.seen.value = Math.min(1, smooth * 1.8);
    // The boxes stand up when there is room, and the planes make place.
    for (const box of this.cabinets.values()) { box.scale.y = Math.max(0.001, Math.min(1, (y - 0.5) / 1.8)); box.visible = y > 0.6; }
    for (const p of this.planes) { p.scale.setScalar(Math.max(0.001, 1 - smooth * 1.6)); p.visible = smooth < 0.62; }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3();
    this.crowd.forEach((p, i) => { const s = Math.max(0.0001, p.size); this.people.setMatrixAt(i, m.compose(at.set(p.x, 0.02, p.z), q, size.set(s, s * (1 + ((i * 13) % 7) / 50), s))); });
    this.people.instanceMatrix.needsUpdate = true;

    // Fit the model into its part of the page, from the flat to the lifted view.
    const from = new THREE.Vector3(-0.62, 0.72, 1).normalize();
    camera.position.copy(from).multiplyScalar(50); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    const view = camera.matrixWorldInverse;
    const corners = [[-W / 2, D / 2], [W / 2, D / 2], [W / 2, -D / 2], [-W / 2, -D / 2]].flatMap(([x, z]) => [new THREE.Vector3(x, 0, z), new THREE.Vector3(x, y + 2.2, z)]);
    if (smooth < 1) for (const [x, y_, z] of [[8.1, 5, -16], [0.4, 5, -16], [-5, 1.4, -11]]) corners.push(new THREE.Vector3(x, y_ * (1 - smooth), z * (1 - smooth) - 6 * smooth));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const c of corners) { c.applyMatrix4(view); x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y); }
    const unit = Math.max((x1 - x0) / area.width, (y1 - y0) / area.height);
    const cx = (x0 + x1) / 2 - (area.left + area.width / 2 - w / 2) * unit, cy = (y0 + y1) / 2 + (area.top + area.height / 2 - h / 2) * unit;
    camera.left = cx - (w / 2) * unit; camera.right = cx + (w / 2) * unit; camera.top = cy + (h / 2) * unit; camera.bottom = cy - (h / 2) * unit;
    camera.updateProjectionMatrix();
    this.renderer.render(this.scene, camera);
    for (const { el, at } of this.tags) {
      const v = at().project(camera);
      el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`;
    }
  }

  dispose() {
    cancelAnimationFrame(this.request); this.request = 0;
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose(); } });
    this.renderer.dispose();
  }
}
