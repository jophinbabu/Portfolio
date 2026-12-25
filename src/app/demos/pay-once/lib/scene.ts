import * as THREE from "three";
import { COIN, JARS, KEYS_PER_SECOND, coinsFor, pileTop, readFalls } from "./coins.ts";
import type { Falls } from "./coins.ts";
import { SELLERS } from "./types.ts";
import type { Money, Run, Side } from "./types.ts";

export type Frame = { left: number; top: number; width: number; height: number };
/** Where a job is: which run, how many payments are done, and if the run is over. */
export type Moment = { side: Side; run: number; sent: number; ended: boolean };
type Drop = { jar: number; coin: number; at: number };
type Track = { mesh: THREE.InstancedMesh; pose: Float32Array; seen: Uint8Array; owed: number; line: THREE.Mesh; x: number };

const SIDES: Side[] = ["quick", "careful"];
const GROUP = { quick: -2.72, careful: 2.72 };
const GAP = 0.024, SPEED = 1.2, LAND = 0.42;
const COPPER = new THREE.Color("#d8854a"), WRONG = new THREE.Color("#ff2f12");

const paint = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
};

function tiles() {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const size = 128, count = 8;
  const glaze: [number, number, number][] = [];
  const colour = paint(size * count, size * count, (c) => {
    c.fillStyle = "#075354"; c.fillRect(0, 0, size * count, size * count);
    for (let i = 0; i < count * count; i++) {
      const tone = [random(), random(), random()] as [number, number, number];
      glaze.push(tone);
      c.fillStyle = `hsl(${179 + tone[0] * 6} ${74 + tone[1] * 10}% ${19 + tone[2] * 3.4}%)`;
      c.beginPath(); c.roundRect((i % count) * size + 2.5, Math.floor(i / count) * size + 2.5, size - 5, size - 5, 5); c.fill();
    }
  });
  colour.colorSpace = THREE.SRGBColorSpace;
  const bump = paint(size * count, size * count, (c) => {
    c.fillStyle = "#000"; c.fillRect(0, 0, size * count, size * count);
    for (let i = 0; i < count * count; i++) {
      const x = (i % count) * size, y = Math.floor(i / count) * size;
      const g = c.createLinearGradient(x, y, x + size * (glaze[i][0] - 0.5), y + size);
      g.addColorStop(0, "#b8b8b8"); g.addColorStop(1, glaze[i][1] > 0.5 ? "#e8e8e8" : "#999");
      c.fillStyle = g;
      c.beginPath(); c.roundRect(x + 4, y + 4, size - 8, size - 8, 8); c.fill();
    }
  });
  for (const t of [colour, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 4.5); }
  return { colour, bump };
}

function coinShape() {
  const { r, t } = COIN, h = t / 2;
  const half: [number, number][] = [[0, h - 0.008], [r * 0.84, h - 0.008], [r * 0.87, h], [r * 0.95, h], [r, h - 0.012]];
  const points = [...half, ...half.map(([x, y]) => [x, -y] as [number, number]).reverse()].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(points.reverse(), 30);
  const place = geometry.attributes.position, uv = geometry.attributes.uv;
  // Each face is turned so that the number reads the right way round.
  for (let i = 0; i < place.count; i++) uv.setXY(i, 0.5 + place.getX(i) / r / 2, 0.5 - (Math.sign(place.getY(i)) * place.getZ(i)) / r / 2);
  geometry.computeVertexNormals();
  return geometry;
}

const coinFace = () => paint(256, 256, (c) => {
  c.fillStyle = "#555"; c.fillRect(0, 0, 256, 256);
  c.fillStyle = "#fff";
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; c.beginPath(); c.arc(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96, 3.6, 0, 7); c.fill(); }
  c.font = "104px 'Bowlby One', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("10", 128, 136);
});

/** Soft boxes around the counter, only seen as reflections. */
function studio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color("#28514f");
  const lamp = (colour: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z); mesh.lookAt(0, 0, 0); room.add(mesh);
  };
  lamp("#fff4e6", 9, 5, 3, -5, 6, 4);
  lamp("#ffffff", 5, 2, 7, 6, 3, 4);
  lamp("#ffd9c4", 3, 9, 2, 0, -5, 3);
  lamp("#e9fffb", 2.4, 8, 5, 0, 5, -5);
  const maker = new THREE.PMREMGenerator(renderer);
  const map = maker.fromScene(room, 0.035).texture;
  maker.dispose();
  return map;
}

const glass = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: `varying vec3 n; varying vec3 v; varying float y;
    void main(){ vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-p.xyz); y = position.y; gl_Position = projectionMatrix*p; }`,
  fragmentShader: `varying vec3 n; varying vec3 v; varying float y;
    void main(){
      vec3 N = normalize(n); if(!gl_FrontFacing) N = -N;
      float edge = 1. - abs(dot(N, normalize(v)));
      float rim = pow(edge, 3.2);
      float shine = smoothstep(.055,.02,abs(N.x+.56))*.62 + smoothstep(.02,.004,abs(N.x+.42))*.4 + smoothstep(.04,.01,abs(N.x-.74))*.38;
      shine *= gl_FrontFacing ? smoothstep(.02,.2,y) : .12;
      gl_FragColor = vec4(mix(vec3(.80,.97,.94), vec3(1.), shine), .055 + rim*.62 + shine);
      #include <colorspace_fragment>
    }`,
});

function jarShape(r: number, h: number) {
  const out = r + 0.06;
  return new THREE.LatheGeometry([
    [0, 0.005], [out - 0.05, 0.005], [out, 0.05], [out, h - 0.02], [out + 0.03, h + 0.01], [out + 0.03, h + 0.05], [r + 0.01, h + 0.05], [r, h], [r, 0.09], [r - 0.05, 0.06], [0, 0.06],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 64);
}

function label(text: string, r: number, width: number) {
  const height = 0.3, wide = width / (r + 0.075);
  const map = paint(1024, Math.round((1024 * height) / width), (c) => {
    const { width: w, height: h } = c.canvas;
    c.fillStyle = "#fffdf8"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#0b7f7a"; c.lineWidth = 12; c.strokeRect(20, 20, w - 40, h - 40);
    c.fillStyle = "#06494a"; c.textAlign = "center"; c.textBaseline = "middle";
    let size = h * 0.52; c.font = `${size}px 'Bowlby One', sans-serif`;
    const room = w - 110, full = c.measureText(text).width;
    if (full > room) { size *= room / full; c.font = `${size}px 'Bowlby One', sans-serif`; }
    c.fillText(text, w / 2, h / 2 + size * 0.04);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r + 0.075, r + 0.075, height, 40, 1, true, -wide / 2, wide),
    new THREE.MeshStandardMaterial({ map, roughness: 0.75, side: THREE.DoubleSide }),
  );
  mesh.position.y = 0.33;
  return mesh;
}

export class Shop {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private tracks: Record<Side, Track[]>;
  private groups = { quick: new THREE.Group(), careful: new THREE.Group() };
  private falls: Falls[] = [];
  private drops: Record<Side, Drop[]> = { quick: [], careful: [] };
  private moments: (Moment & { at: number })[] = [];
  private clock = -1;
  private last = 0;
  private end = 0;
  private request = 0;
  private frames: Frame[] = [];
  private cut = 0;
  private mouth = 9;
  private size = { w: 1, h: 1 };
  private a = new THREE.Vector3();
  private qa = new THREE.Quaternion();
  private qb = new THREE.Quaternion();
  private m = new THREE.Matrix4();
  private one = new THREE.Vector3(1, 1, 1);
  private none = new THREE.Matrix4().makeScale(0, 0, 0);
  onMoment: (moment: Moment) => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    const r = this.renderer;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.06;
    this.scene.environment = studio(r);
    this.scene.environmentIntensity = 0.55;

    const { colour, bump } = tiles();
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(38, 19), new THREE.MeshStandardMaterial({ map: colour, bumpMap: bump, bumpScale: 0.7, roughness: 0.3, metalness: 0 }));
    wall.position.set(0, 6, -1.4); wall.receiveShadow = true;
    const marble = new THREE.MeshStandardMaterial({ color: "#eef3f0", roughness: 0.34 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(38, 0.16, 2.72), marble);
    top.position.set(0, -0.08, -0.08); top.receiveShadow = true; top.castShadow = true;
    const front = new THREE.Mesh(new THREE.BoxGeometry(38, 6, 0.1), new THREE.MeshStandardMaterial({ color: "#dfe9e5", roughness: 0.8 }));
    front.position.set(0, -3.16, 1.1); front.receiveShadow = true;
    const divider = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 2.58), marble);
    divider.position.set(0, 0.36, -0.1); divider.castShadow = divider.receiveShadow = true;
    this.scene.add(wall, top, front, divider);

    const key = new THREE.DirectionalLight("#fff3e2", 2.9);
    key.position.set(-5, 9, 7.5); key.castShadow = true;
    key.shadow.mapSize.set(2048, 1024); key.shadow.radius = 4; key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -8, right: 8, top: 5, bottom: -4, near: 1, far: 24 });
    this.scene.add(key, new THREE.HemisphereLight("#e8fffb", "#7fa6a0", 0.75));

    const shape = coinShape();
    const copper = new THREE.MeshStandardMaterial({ color: "#ffffff", metalness: 0.94, roughness: 0.27, bumpMap: coinFace(), bumpScale: 3 });
    const clear = glass(), back = glass();
    back.side = THREE.BackSide;
    const build = (side: Side) => JARS.map((jar, j): Track => {
      const x = GROUP[side] + jar.x;
      const mesh = new THREE.InstancedMesh(shape, copper, jar.n);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.position.x = x;
      const body = jarShape(jar.r, jar.h);
      const inner = new THREE.Mesh(body, back), outer = new THREE.Mesh(body, clear);
      inner.position.x = outer.position.x = x; inner.renderOrder = 1; outer.renderOrder = 3;
      const paper = label(SELLERS[j], jar.r, jar.r * 1.62);
      paper.position.x = x; paper.renderOrder = 2;
      const line = new THREE.Mesh(new THREE.TorusGeometry(jar.r + 0.075, 0.017, 8, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
      line.position.set(x, 0.5, 0); line.renderOrder = 4;
      this.groups[side].add(mesh, inner, outer, paper, line);
      return { mesh, pose: new Float32Array(jar.n * 7), seen: new Uint8Array(jar.n), owed: 0, line, x };
    });
    this.tracks = { quick: build("quick"), careful: build("careful") };
    this.scene.add(this.groups.quick, this.groups.careful);
    this.clear();
  }

  async load(url: string) {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error("the coins did not load");
    this.falls = readFalls(await answer.arrayBuffer());
  }

  /** One frame per side. The camera shows each group of jars inside its frame. */
  layout(w: number, h: number, frames: Frame[], cut: number) {
    this.size = { w, h }; this.frames = frames; this.cut = cut;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.75));
    this.renderer.setSize(w, h, false);
    this.draw();
  }

  private clear() {
    for (const side of SIDES) for (const track of this.tracks[side]) {
      track.seen.fill(0);
      for (let i = 0; i < track.seen.length; i++) track.mesh.setMatrixAt(i, this.none);
      track.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  play(stories: Record<Side, Run[]>, wanted: Money, still: boolean) {
    cancelAnimationFrame(this.request);
    this.clear();
    this.moments = [];
    this.end = 0;
    for (const side of SIDES) {
      const drops: Drop[] = [], count = [0, 0, 0], money = [0, 0, 0];
      let at = 0.15;
      stories[side].forEach((run, index) => {
        this.moments.push({ side, run: index, sent: 0, ended: false, at });
        run.sent.forEach(([seller, amount], n) => {
          const jar = SELLERS.indexOf(seller);
          money[jar] += amount;
          const until = coinsFor(money[jar], jar);
          for (; count[jar] < until; count[jar]++, at += GAP) drops.push({ jar, coin: count[jar], at });
          this.moments.push({ side, run: index, sent: n + 1, ended: false, at: at + LAND });
          at += 0.12;
        });
        at += run.sent.length ? 0.6 : 0.5;
        this.moments.push({ side, run: index, sent: run.sent.length, ended: true, at });
        at += run.end === "cut" ? 1.3 : run.end === "stopped" ? 1.6 : 0.8;
      });
      this.drops[side] = drops;
      this.end = Math.max(this.end, at + 3.6);
      this.tracks[side].forEach((track, j) => {
        track.owed = coinsFor(wanted[SELLERS[j]], j);
        track.line.position.y = pileTop(j, track.owed);
        for (let i = 0; i < track.seen.length; i++) {
          const shade = 0.86 + ((i * 37) % 23) / 80;
          track.mesh.setColorAt(i, i < track.owed ? COPPER.clone().multiplyScalar(shade) : WRONG);
        }
        track.mesh.instanceColor!.needsUpdate = true;
      });
    }
    this.moments.sort((p, q) => p.at - q.at);
    this.clock = 0; this.last = 0;
    if (still) { this.step(this.end); this.draw(); return; }
    const tick = (now: number) => {
      this.step(this.last ? Math.min(0.05, (now - this.last) / 1000) : 0);
      this.last = now;
      this.draw();
      if (this.clock < this.end) this.request = requestAnimationFrame(tick);
    };
    this.request = requestAnimationFrame(tick);
  }

  private read(data: Int16Array, at: number, into: THREE.Vector3, turn: THREE.Quaternion) {
    into.set(data[at] / 8000, data[at + 1] / 8000, data[at + 2] / 8000);
    turn.set(data[at + 3], data[at + 4], data[at + 5], data[at + 6]).normalize();
  }

  private put(track: Track, coin: number, size = 1) {
    // Coins come out from behind the board, and vanish below the counter.
    this.one.setScalar(this.a.y < -3.4 || this.a.y > this.mouth ? 0 : size);
    track.mesh.setMatrixAt(coin, this.m.compose(this.a, this.qa, this.one));
  }

  step(seconds: number) {
    const before = this.clock;
    this.clock += seconds;
    const now = this.clock;
    const b = new THREE.Vector3();
    for (const side of SIDES) {
      for (const { jar, coin, at } of this.drops[side]) {
        const age = now - at;
        if (age < 0) break;
        const track = this.tracks[side][jar], { data, falls } = this.falls[jar], fall = falls[coin];
        const key = age * SPEED * KEYS_PER_SECOND;
        const finished = track.seen[coin] === 2;
        if (!finished) {
          const k = Math.min(Math.floor(key), fall.keys - 1), next = Math.min(k + 1, fall.keys - 1);
          this.read(data, fall.from + k * 7, this.a, this.qa);
          this.read(data, fall.from + next * 7, b, this.qb);
          const f = Math.min(1, key - k);
          this.a.lerp(b, f); this.qa.slerp(this.qb, f);
          this.put(track, coin);
          track.seen[coin] = key >= fall.keys - 1 ? 2 : 1;
        }
        // The coins it pushed aside when it landed.
        const was = before - at;
        if (was < LAND + 0.1 && age >= LAND) {
          for (const move of fall.moved) {
            if (track.seen[move.coin] === 1) track.seen[move.coin] = 2;
            this.read(data, move.at, this.a, this.qa);
            this.put(track, move.coin);
          }
        }
        track.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    while (this.moments.length && this.moments[0].at <= now) this.onMoment(this.moments.shift()!);
  }

  draw() {
    const { w, h } = this.size, r = this.renderer;
    if (!this.frames.length) return;
    r.setScissorTest(true);
    const stacked = this.frames.length === 2 && this.frames[1].top > this.frames[0].top + 10;
    const looks: { frame: Frame; x: number; wide: number; clip: [number, number]; only?: Side }[] = stacked
      ? this.frames.map((frame, i) => {
          return { frame, x: GROUP[SIDES[i]], wide: 4.75, clip: i === 0 ? [0, this.cut] : [this.cut, h], only: SIDES[i] };
        })
      : [{ frame: { left: this.frames[0].left, top: this.frames[0].top, height: this.frames[0].height, width: this.frames[1].left + this.frames[1].width - this.frames[0].left }, x: 0, wide: 10.6, clip: [0, h] }];
    for (const { frame, x, wide, clip, only } of looks) {
      for (const side of SIDES) this.groups[side].visible = !only || only === side;
      r.shadowMap.needsUpdate = true;
      const far = 17, camera = new THREE.PerspectiveCamera(30, frame.width / frame.height, 1, 60);
      camera.fov = (Math.atan(wide / 2 / (frame.width / frame.height) / far) * 360) / Math.PI;
      camera.position.set(x, 3.1, far);
      // The counter's front edge sits at the bottom of the frame.
      const tall = wide / (frame.width / frame.height);
      this.mouth = tall - 0.1;
      camera.lookAt(x, tall / 2 - 0.36, 0);
      camera.setViewOffset(frame.width, frame.height, -frame.left, -frame.top, w, h);
      r.setScissor(0, h - clip[1], w, clip[1] - clip[0]);
      r.setViewport(0, 0, w, h);
      r.render(this.scene, camera);
    }
  }

  dispose() {
    cancelAnimationFrame(this.request);
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose(); }
    });
    this.renderer.dispose();
  }
}
