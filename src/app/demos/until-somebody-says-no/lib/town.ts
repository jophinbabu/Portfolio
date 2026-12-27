import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Event, GapKind, Process } from "./process.ts";
import { DEAD, LOW, along, houseAt, long, smooth, spot, streets, way, type Point } from "./roads.ts";
import { svg } from "./signs.ts";

export type Mark = { id: string; x: number; y: number };
export type Town = {
  build: (p: Process, gaps: { kind: GapKind; step: number }[]) => void;
  play: (events: Event[], onEvent: (n: number) => void, onDay: (day: number) => void, onEnd: () => void, still?: boolean) => void;
  stop: () => void;
  size: (w: number, h: number) => void;
  /** Turns the page's shift in pixels into a new view, for phones. */
  pan: (dx: number) => void;
  visible: (on: boolean) => void;
  free: () => void;
};

const WALLS = ["#f0a25c", "#58b3a8", "#e58a9b", "#f4d065", "#8fa8dd", "#bcc56a", "#d98f6c", "#a98fcf"];
const ASPHALT = "#43474f", KERB = "#f3f3ee", INK = "#20242b";
const SPEED = 5.4, DAY = .62;

export function makeTown(canvas: HTMLCanvasElement, onMarks: (marks: Mark[]) => void): Town {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
  const sky = new THREE.HemisphereLight("#ffffff", "#c9c3b4", 2.1), sun = new THREE.DirectionalLight("#fff3dc", 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  scene.add(sky, sun, sun.target);

  const made: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => { made.push(x); return x; };
  const paints = new Map<string, THREE.MeshStandardMaterial>();
  const paint = (color: string) => { let m = paints.get(color); if (!m) { m = keep(new THREE.MeshStandardMaterial({ color, roughness: .85 })); paints.set(color, m); } return m; };
  const block = keep(new THREE.BoxGeometry(1, 1, 1)), soft = keep(new RoundedBoxGeometry(1, 1, 1, 3, .045)), tube = keep(new THREE.CylinderGeometry(1, 1, 1, 24)), ball = keep(new THREE.SphereGeometry(1, 20, 14)), cone = keep(new THREE.ConeGeometry(1, 1, 5));
  const mesh = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, flat = false) => {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(w, h, d); o.castShadow = !flat; o.receiveShadow = true; parent.add(o); return o;
  };

  const land = new THREE.Mesh(keep(new THREE.PlaneGeometry(400, 400)), keep(new THREE.ShadowMaterial({ opacity: .2 })));
  land.rotation.x = -Math.PI / 2; land.receiveShadow = true; scene.add(land);

  const lit = keep(new THREE.MeshBasicMaterial({ color: "#fff0b8" })), dark = paint("#39404c");
  const images = new Map<GapKind, THREE.Texture>();
  const board = (kind: GapKind) => {
    let t = images.get(kind);
    if (!t) {
      t = keep(new THREE.Texture()); t.colorSpace = THREE.SRGBColorSpace; images.set(kind, t);
      const img = new Image(), tex = t; img.onload = () => { tex.image = img; tex.needsUpdate = true; draw(); };
      img.src = `data:image/svg+xml,${encodeURIComponent(svg(kind))}`;
    }
    return t;
  };

  let town = new THREE.Group(); scene.add(town);
  let windows: THREE.Mesh[][] = [], shutters: THREE.Object3D[] = [], plan: Process = { name: "", start: "", steps: [] };
  let width = 1, height = 1, zoom = 40, view = 0, held = false, shown = true;

  /** A small house. Its windows are lit while somebody is there. */
  function house(parent: THREE.Object3D, x: number, z: number, color: string, kind: number, scale = 1) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(scale); parent.add(g);
    const wall = paint(color), white = paint("#fbfaf5"), panes: THREE.Mesh[] = [];
    const tall = [2.1, 1.65, 2.6, 1.8, 2.3][kind % 5], wide = [2.1, 2.4, 1.85, 2.3, 2][kind % 5];
    mesh(g, soft, wall, 0, tall / 2, 0, wide, tall, 1.8);
    mesh(g, soft, white, 0, tall + .05, 0, wide + .14, .16, 1.94);
    if (kind % 5 === 0) { mesh(g, soft, wall, -.45, tall + .5, -.3, .7, .95, .7); for (const s of [-.16, .16]) mesh(g, block, dark, -.45 + s, tall + .62, .06, .16, .5, .03, true); mesh(g, soft, white, -.45, tall + 1.0, -.3, .82, .1, .82); }
    if (kind % 5 === 1) mesh(g, tube, white, .6, tall + .32, -.35, .34, .5, .34);
    if (kind % 5 === 2) mesh(g, soft, white, .25, tall + .32, -.2, 1, .45, .8);
    if (kind % 5 === 3) { const dome = mesh(g, ball, white, 0, tall + .1, -.1, .62, .55, .62); dome.castShadow = true; }
    if (kind % 5 === 4) { mesh(g, soft, wall, .55, .55, .95, .8, 1.1, .5); mesh(g, soft, white, .55, 1.13, .95, .9, .1, .6); }
    const door = kind % 5 === 4 ? -.4 : 0;
    mesh(g, block, paint(INK), door, .47, .905, .46, .94, .03, true);
    mesh(g, soft, white, door, 1.06, 1.08, .86, .09, .4);
    for (let y = .75; y < tall - .3; y += .72) for (const s of [-1, 1]) {
      const px = s * (wide / 2 - .38); if (kind % 5 === 4 && y < 1.2 && s > 0) continue;
      panes.push(mesh(g, block, lit, px, y, .905, .36, .4, .03, true)); mesh(g, block, white, px, y - .25, .93, .46, .05, .08, true);
    }
    const shutter = new THREE.Group(); g.add(shutter); shutter.visible = false;
    for (let k = 0; k < 6; k++) mesh(shutter, block, paint(k % 2 ? "#9aa0a8" : "#b8bdc4"), door, .08 + k * .157, .94, .54, .15, .04, true);
    return { panes, shutter };
  }

  function palm(parent: THREE.Object3D, x: number, z: number, s: number) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = x * 3; parent.add(g);
    const trunk = mesh(g, tube, paint("#a77b52"), .05, .75, 0, .075, 1.5, .075); trunk.rotation.z = -.07;
    for (let k = 0; k < 7; k++) { const leaf = mesh(g, cone, paint(k % 2 ? "#5d9a57" : "#6fae5f"), 0, 0, 0, .15, 1.05, .05); const a = k / 7 * Math.PI * 2; leaf.position.set(.1 + Math.cos(a) * .42, 1.45 - .06, Math.sin(a) * .42); leaf.rotation.set(0, -a, -Math.PI / 2 - .5); leaf.rotation.order = "YXZ"; }
  }

  function sign(parent: THREE.Object3D, kind: GapKind, x: number, z: number, size = 1.15) {
    mesh(parent, tube, paint("#8d939b"), x, .75, z, .045, 1.5, .045);
    const m = keep(new THREE.SpriteMaterial({ map: board(kind), alphaTest: .4 })), s = new THREE.Sprite(m);
    s.position.set(x, 1.5 + size / 2 - .1, z); s.scale.setScalar(size); s.renderOrder = 3; parent.add(s);
  }

  /** The rider with the request on the back. Looks along +x. */
  const rider = new THREE.Group(); scene.add(rider);
  {
    const wheel = (x: number) => { const w = mesh(rider, tube, paint("#22252b"), x, .2, 0, .2, .12, .2); w.rotation.x = Math.PI / 2; const h = mesh(rider, tube, paint("#cfd3d8"), x, .2, 0, .09, .14, .09); h.rotation.x = Math.PI / 2; };
    wheel(-.42); wheel(.46);
    mesh(rider, soft, paint("#2f7f86"), -.02, .3, 0, .62, .1, .26);
    mesh(rider, soft, paint("#2f7f86"), -.32, .47, 0, .5, .26, .28);
    const shield = mesh(rider, soft, paint("#2f7f86"), .36, .56, 0, .09, .62, .32); shield.rotation.z = .25;
    const bar = mesh(rider, tube, paint("#22252b"), .27, .88, 0, .025, .52, .025); bar.rotation.x = Math.PI / 2;
    const leg = mesh(rider, soft, paint("#2c3550"), -.02, .56, 0, .42, .14, .26); leg.rotation.z = -.1;
    const body = mesh(rider, soft, paint("#f7f5ee"), -.17, .87, 0, .27, .52, .34); body.rotation.z = -.08;
    for (const s of [-.17, .17]) { const arm = mesh(rider, soft, paint("#f7f5ee"), .06, .93, s, .42, .1, .1); arm.rotation.z = -.22; }
    mesh(rider, ball, paint("#ffcc33"), -.13, 1.27, 0, .185, .19, .18); mesh(rider, soft, paint("#22252b"), 0, 1.26, 0, .1, .11, .25);
    mesh(rider, soft, paint("#ffcc33"), -.55, .86, 0, .48, .48, .48);
    mesh(rider, block, paint("#ffffff"), -.55, 1.12, 0, .34, .025, .42); for (const s of [-.1, 0, .1]) mesh(rider, block, paint("#8b93a1"), -.55, 1.135, s, .22, .012, .03, true);
    rider.scale.setScalar(1.12);
  }

  const look = new THREE.Vector3(-.21, .84, 1).normalize();
  // How high things stand in the picture: from the low road up to the roofs, and how much the main road climbs.
  const right = new THREE.Vector3(0, 1, 0).cross(look).normalize(), up = look.clone().cross(right);
  const high = (x: number, y: number, z: number) => x * up.x + y * up.y + z * up.z;
  const TOP = high(0, 4.35, -3.3), FOOT = high(0, 0, LOW + 1.1);
  const reach = () => ({ from: -2.6, to: houseAt(plan.steps.length) + 2.2 });
  function aim() {
    const follow = held ? view : width / zoom < reach().to - reach().from ? THREE.MathUtils.clamp(rider.position.x, reach().from + width / zoom / 2 - 1, reach().to - width / zoom / 2 + 1) : (reach().from + reach().to) / 2 - Math.max(0, width / zoom - (reach().to - reach().from) - 1.6) * .42;
    view = held || !going ? follow : view + (follow - view) * .12;
    const at = new THREE.Vector3(view, 0, 0).addScaledVector(up, (TOP + FOOT) / 2 + (width < 760 ? .5 : .55));
    camera.left = -width / 2 / zoom; camera.right = width / 2 / zoom; camera.top = height / 2 / zoom; camera.bottom = -height / 2 / zoom;
    camera.position.copy(at).addScaledVector(look, 60); camera.lookAt(at); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  const point = new THREE.Vector3();
  function mark(id: string, x: number, y: number, z: number): Mark { point.set(x, y, z).project(camera); return { id, x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * height }; }

  function light(hour: number) {
    // 0.5 is noon. The sun goes once around for each day of waiting.
    const a = (hour - .5) * Math.PI * 2, night = 1 - THREE.MathUtils.smoothstep(Math.cos(a), -.35, .35);
    const c = view, up = Math.max(0, Math.cos(a));
    sun.position.set(c - 11 * Math.sin(a + .55), 6 + 15 * up, 12); sun.target.position.set(c, 0, 1); sun.intensity = 2.6 * THREE.MathUtils.smoothstep(Math.cos(a), -.05, .5);
    sky.intensity = 2.1 - 1.25 * night; sky.color.set(night > .5 ? "#aab6ff" : "#ffffff");
    canvas.style.setProperty("--night", night.toFixed(3));
    const r = Math.min(26, width / zoom / 2 + 4), cam = sun.shadow.camera; cam.left = -r; cam.right = r; cam.top = 12; cam.bottom = -12; cam.near = 1; cam.far = 60; cam.updateProjectionMatrix();
  }

  let hour = .56;
  function draw() {
    if (!shown || width < 2) return;
    aim(); light(hour);
    renderer.render(scene, camera);
    const n = plan.steps.length;
    onMarks([mark("start", 0, 3, -2.3), ...plan.steps.map((s, i) => mark(`step${i}`, houseAt(i), s.who.trim() ? 3.3 : 2.95, -2.3)), mark("end", houseAt(n), 3, -2.3), mark("rider", rider.position.x - .1, 1.85, rider.position.z)]);
  }

  function build(p: Process, gaps: { kind: GapKind; step: number }[]) {
    scene.remove(town); town = new THREE.Group(); scene.add(town); windows = []; shutters = []; plan = p;
    const s = streets(p), n = p.steps.length;
    for (const r of s.roads) mesh(town, block, paint(KERB), r.x, .015, r.z, r.w + .3, .03, r.d + .3, true);
    for (const r of s.roads) mesh(town, block, paint(ASPHALT), r.x, .032, r.z, r.w, .02, r.d, true);
    const line = (x: number, z: number, w: number, d: number) => mesh(town, block, paint("#f7f6f0"), x, .046, z, w, .006, d, true);
    for (let x = -1.6; x < houseAt(n) + 1.8; x += 1.1) line(x, 0, .5, .07);
    if (s.low) for (let x = s.low[0] + 1.6; x < s.low[1] - 1.5; x += 1.1) line(x, LOW, .5, .07);
    for (const x of s.dead) {
      // The barrier at the end of a road that goes nowhere.
      for (const k of [-.55, .55]) mesh(town, soft, paint("#fbfaf5"), x + k, .3, DEAD, .12, .6, .12);
      for (let k = 0; k < 6; k++) mesh(town, block, paint(k % 2 ? "#fbfaf5" : "#c4202c"), x - .625 + k * .25, .52, DEAD + .02, .25, .24, .08);
    }
    const start = house(town, 0, -2.35, "#cfd4da", 3), end = house(town, houseAt(n), -2.35, "#fbfaf5", 1);
    windows.push(start.panes, end.panes);
    for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) mesh(town, block, paint(k % 2 ? "#fbfaf5" : INK), houseAt(n) + (k % 4) * .16 - .24, .047, .2 + Math.floor(k / 4) * .16 + (k % 4 % 2 ? 0 : 0), .16, .007, .16, true).material = paint((k + Math.floor(k / 4)) % 2 ? "#fbfaf5" : INK);
    const at: THREE.Mesh[][] = [];
    p.steps.forEach((step, i) => {
      const x = houseAt(i), color = WALLS[i % WALLS.length];
      if (!step.who.trim()) {
        // An empty plot with a fence.
        mesh(town, soft, paint("#c9b99b"), x, .03, -2.3, 2.5, .05, 2, true);
        for (let k = 0; k < 6; k++) for (const z of [-3.25, -1.35]) mesh(town, block, paint("#a98556"), x - 1.2 + k * .48, .25, z, .07, .5, .07);
        for (const z of [-3.25, -1.35]) mesh(town, block, paint("#a98556"), x, .36, z, 2.5, .07, .04);
        sign(town, "nobody", x, -2.2, 1.3); at.push([]); shutters.push(new THREE.Group()); return;
      }
      const h = house(town, x, -2.35, color, i); at.push(h.panes); shutters.push(h.shutter);
      if (step.days && step.backup.trim()) {
        const b = house(town, x + 1.95, -2.1, color, i + 1, .5); windows.push(b.panes);
        mesh(town, block, paint(KERB), x + 1.95, .02, -1.05, .3, .03, .6, true);
      }
      const mine = gaps.filter((g) => g.step === i).map((g) => g.kind);
      if (step.no === "none") sign(town, "no-way", x + 2.05, DEAD - .1);
      if ((step.no === "start" || step.no === "prev") && !step.rounds) sign(town, "circle", x + 2.05, 2.1);
      if (mine.includes("no-limit")) sign(town, "no-limit", x - 1.35, -1.15, 1); else if (mine.includes("no-backup")) sign(town, "no-backup", x - 1.35, -1.15, 1); else if (mine.includes("self")) sign(town, "self", x - 1.35, -1.15, 1);
    });
    people = at;
    for (let i = -1; i <= n; i++) { if ((i * 7 + 9) % 3) palm(town, houseAt(i) - 2.15, -2.9 - (i & 1) * .5, .95 + (i & 1) * .25); if ((i + 4) % 2) palm(town, houseAt(i) - .1, 2.6, .8); }
    const x = spot(p, { at: "start", step: -1 }); rider.position.set(x[0], .04, x[1]); rider.rotation.y = 0;
    everybodyIn(); fit(); draw();
  }

  let people: THREE.Mesh[][] = [];
  function everybodyIn(away = -1) { people.forEach((panes, i) => panes.forEach((w) => { w.material = i === away ? dark : lit; })); shutters.forEach((s, i) => { s.visible = i === away; }); }
  function fit() {
    const wide = reach().to - reach().from, all = Math.min((width - 24) / (wide * right.x + 1.6), height / (TOP - FOOT + wide * Math.abs(up.x) + 1.3));
    zoom = width < 760 ? Math.max(33, Math.min(46, height / (TOP - FOOT + 1))) : Math.min(64, all);
  }

  let going = 0, last = 0;
  const stop = () => { cancelAnimationFrame(going); going = 0; };
  function play(events: Event[], onEvent: (n: number) => void, onDay: (day: number) => void, onEnd: () => void, still = false) {
    stop(); held = false; hour = .56; everybodyIn();
    const legs = events.map((e, i) => { const path: Point[] = i ? smooth(way(plan, events[i - 1].place, e.place)) : [spot(plan, e.place)]; return { path, ride: i ? long(path) / SPEED : .25, wait: i === events.length - 1 && !e.stay ? .4 : e.away ? Math.min(e.stay, 6) * DAY : .75 }; });
    const put = (path: Point[], d: number) => { const at = along(path, d); rider.position.set(at.x, .04, at.z); rider.rotation.y = at.turn; };
    const awayAt = (e: Event) => (e.away ? e.place.step : -1);
    if (still) { const e = events[events.length - 1], leg = legs[legs.length - 1]; put(leg.path, 1e9); everybodyIn(awayAt(e)); onEvent(events.length - 1); onDay(e.day + e.stay); draw(); onEnd(); return; }
    let n = 0, t = 0, told = false; last = 0; everybodyIn(awayAt(events[1] ?? events[0]));
    const frame = (now: number) => {
      const dt = Math.min(.1, last ? (now - last) / 1000 : .016); last = now;
      if (shown) t += dt;
      const leg = legs[n], e = events[n];
      if (t < leg.ride) { const u = t / leg.ride, ease = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u); put(leg.path, ease * long(leg.path)); }
      else {
        if (!told) { told = true; put(leg.path, 1e9); onEvent(n); onDay(e.day); }
        const u = (t - leg.ride) / leg.wait;
        if (e.away) { hour = .56 + Math.min(1, u) * Math.min(e.stay, 6); onDay(e.day + Math.round(Math.min(1, u) * e.stay)); }
        if (u >= 1) { hour = .56; onDay(e.day + e.stay); n++; t = 0; told = false; if (n < events.length) everybodyIn(awayAt(events[n])); }
      }
      draw();
      if (n < events.length) going = requestAnimationFrame(frame); else { going = 0; if (awayAt(e) >= 0) { everybodyIn(awayAt(e)); draw(); } onEnd(); }
    };
    going = requestAnimationFrame(frame);
  }

  return {
    build, play, stop,
    size: (w, h) => { width = w; height = h; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false); fit(); draw(); },
    pan: (dx) => { const r = reach(), half = width / zoom / 2; if (half * 2 > r.to - r.from) return; held = true; view = THREE.MathUtils.clamp(view - dx / zoom, r.from + half - 1, r.to - half + 1); draw(); },
    visible: (on) => { shown = on; if (on) draw(); },
    free: () => { stop(); made.forEach((x) => x.dispose()); renderer.dispose(); },
  };
}
