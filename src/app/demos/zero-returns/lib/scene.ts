import * as THREE from "three";
import { SENT, STORY } from "./day.ts";
import { JUICES, MISSED, TAKEN, juiceAt } from "./juice.ts";

export type Spot = { x: number; y: number };
const PITCH = 1, TALL = 1.24, HIGH = 2.89 * TALL, STEP = 4.45, TAKES = 0.55;

/** The outline of the bottle, from the bottom up. */
const PROFILE: [number, number][] = [[0, 0], [0.3, 0], [0.365, 0.02], [0.4, 0.08], [0.405, 0.2], [0.405, 1.72], [0.395, 1.86], [0.35, 2.02], [0.26, 2.2], [0.19, 2.34], [0.165, 2.46], [0.165, 2.7]];
const lathe = (points: [number, number][], parts = 40) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y * TALL)), parts);

const VERTEX = `attribute vec3 tint; attribute float kind; attribute float seen;
  varying vec3 vN, vV, vP, vTint; varying float vKind, vSeen;
  void main(){
    vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.);
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-p.xyz); vP = vec3(position.x, position.y/1.24, position.z); vTint = tint; vKind = kind; vSeen = seen;
    gl_Position = projectionMatrix * p;
  }`;
const HEAD = `varying vec3 vN, vV, vP, vTint; varying float vKind, vSeen; uniform sampler2D print;
  float strip(float x, float a, float b, float soft){ return smoothstep(a-soft,a+soft,x)*(1.-smoothstep(b-soft,b+soft,x)); }`;

/** Juice with light coming through it from behind: bright in the middle, deep at the edge. */
const JUICE = `${HEAD}
  void main(){
    vec3 n = normalize(vN), v = normalize(vV); float f = clamp(dot(n,v),0.,1.), h = clamp(vP.y/2.2,0.,1.);
    vec3 deep = vTint*vTint*.6 + vTint*.14, bright = vTint*1.3 + .1*vTint.r*vec3(.35,.5,.3);
    vec3 c = mix(deep, vTint, smoothstep(.0,.55,f)); c = mix(c, bright, smoothstep(.55,1.,f)*(.35+.65*h));
    c += vTint*.34*strip(n.x,.28,.62,.16)*(.4+.6*h);
    c *= mix(.8,1.06,smoothstep(0.,.5,h));
    // White letters printed on the bottle, reading upwards.
    float side = vP.x/.405;
    if (vP.z > 0. && abs(side) < .62) { vec2 uv = vec2((vKind + .5 + side*.72)/5., clamp((vP.y-.14)/1.62,0.,1.)); c = mix(c, vec3(1.,.995,.98), texture2D(print, uv).r*.96); }
    gl_FragColor = vec4(c, vSeen);
    #include <colorspace_fragment>
  }`;
/** The glass around it. An empty bottle is only this. */
const GLASS = `${HEAD} uniform float empty; uniform vec3 edge;
  void main(){
    vec3 n = normalize(vN), v = normalize(vV), r = reflect(-v,n); float d = 1.-clamp(dot(n,v),0.,1.), f = mix(pow(d,2.2), .16*d + .84*pow(d,3.6), empty);
    float tall = smoothstep(.1,.35,vP.y)*(1.-smoothstep(1.72,2.0,vP.y));
    float shine = strip(r.x,-.86,-.6,.05)*tall*.85 + strip(r.x,.72,.8,.03)*tall*.4 + strip(r.x,-.75,-.35,.08)*smoothstep(1.9,2.05,vP.y)*.5;
    float base = ((1.-smoothstep(.0,.13,vP.y))*.8 + smoothstep(2.62,2.68,vP.y)*.7)*empty;
    float line = f*mix(.38,1.,empty) + base*.42 + .015*empty;
    float a = clamp(line + shine*mix(1.,.8,empty),0.,1.);
    gl_FragColor = vec4(mix(edge, vec3(1.), clamp(shine/(line+shine+.001),0.,1.)), a*vSeen);
    #include <colorspace_fragment>
  }`;
const CAP = `${HEAD}
  void main(){
    vec3 n = normalize(vN), v = normalize(vV), r = reflect(-v,n);
    vec3 c = vec3(.028,.003,.016)*(1.+1.5*max(0.,n.y)) + .35*strip(r.x,-.8,-.5,.1)*(1.-max(0.,n.y)) + .06*max(0.,n.y);
    gl_FragColor = vec4(c, vSeen);
    #include <colorspace_fragment>
  }`;
/** The coloured light that each bottle throws on the shelf and the wall. */
const LIGHT = (wall: boolean) => `varying vec2 at; uniform vec3 tints[20]; uniform float lit[20]; uniform float from, count;
  void main(){
    vec3 sum = vec3(0.); float all = 0., dark = 0.;
    for (int i=0;i<20;i++){
      float k = float(i)-from; if (k<0.||k>=count) continue;
      float x = k-(count-1.)*.5; float dx = at.x-x;
      ${wall
    ? "float g = exp(-dx*dx*1.5)*exp(-pow((at.y-1.5)/1.35,2.))*(1.-smoothstep(3.,4.1,at.y))*.6;"
    : "float z = at.y; float w = .3+max(0.,z)*.1; float g = exp(-dx*dx/(w*w)*.9)*smoothstep(-.25,.35,z)*exp(-max(0.,z-.3)*.4); g += .55*exp(-dx*dx/(.012+z*.004))*smoothstep(.35,.7,z)*exp(-max(0.,z-.4)*.7); dark += lit[i]*exp(-(dx*dx+z*z)/.2);"}
      g *= lit[i]; sum += tints[i]*g; all += g;
    }
    float a = clamp(all,0.,.93); vec3 c = sum/max(all,.0001);
    ${wall ? "" : "c = mix(c, vec3(.03,.004,.02), clamp(dark*.5,0.,.5)); a = max(a, clamp(dark*.5,0.,.5)); float shelf = .7*smoothstep(-.9,-.86,at.y)*(1.-a); c = (c*a + vec3(1.)*shelf)/max(a+shelf,.0001); a += shelf;"}
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }`;

/** The five names, side by side, written from the bottom to the top. */
function letters(font: string) {
  const c = document.createElement("canvas"); c.width = 1280; c.height = 768;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "left";
  JUICES.forEach(({ name }, i) => {
    g.save(); g.translate(256 * i + 128, 760); g.rotate(-Math.PI / 2);
    let size = 190; do { g.font = `800 ${size}px ${font}`; size -= 4; } while (g.measureText(name).width > 730);
    g.fillText(name, 0, 6); g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export class Shelf {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(16, 1, 1, 200);
  private world = new THREE.Group();
  private print: THREE.Texture;
  private parts: { full: THREE.InstancedMesh[]; empty: THREE.InstancedMesh };
  private lights: THREE.Mesh[] = [];
  private lit = { value: new Array<number>(SENT).fill(1) };
  private rows = 1;
  private size = { w: 0, h: 0 };
  private now = { hour: 7, late: false };
  private frame = 0;

  constructor(canvas: HTMLCanvasElement, font: string) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }));
    r.setClearColor(0x000000, 0);
    this.print = letters(font);
    const inner = PROFILE.filter(([, y]) => y <= 2.2).map(([x, y]) => [Math.max(0, x - 0.022), y + 0.03] as [number, number]).concat([[0.2, 2.27], [0, 2.27]]);
    const cap: [number, number][] = [[0, 2.62], [0.2, 2.62], [0.205, 2.66], [0.205, 2.84], [0.19, 2.88], [0, 2.89]];
    const paint = (fragmentShader: string, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, transparent: true, uniforms: { print: { value: this.print }, ...extra } });
    const make = (points: [number, number][], m: THREE.Material, order: number) => {
      const g = lathe(points), tint = new Float32Array(SENT * 3), kind = new Float32Array(SENT), seen = new Float32Array(SENT).fill(1), c = new THREE.Color();
      for (let i = 0; i < SENT; i++) { kind[i] = juiceAt(i); c.set(JUICES[kind[i]].color).toArray(tint, i * 3); }
      g.setAttribute("tint", new THREE.InstancedBufferAttribute(tint, 3)); g.setAttribute("kind", new THREE.InstancedBufferAttribute(kind, 1)); g.setAttribute("seen", new THREE.InstancedBufferAttribute(seen, 1));
      const mesh = new THREE.InstancedMesh(g, m, SENT); mesh.frustumCulled = false; mesh.renderOrder = order; this.world.add(mesh);
      return mesh;
    };
    const edge = { value: new THREE.Color("#3f4f86") };
    this.parts = {
      full: [make(inner, paint(JUICE), 2), make(cap, paint(CAP), 3), make(PROFILE, paint(GLASS, { empty: { value: 0 }, edge }), 4)],
      empty: make(PROFILE, paint(GLASS, { empty: { value: 1 }, edge: { value: new THREE.Color("#4c2a63") } }), 5),
    };
    this.scene.add(this.world);
  }

  private place(slot: number) {
    const count = SENT / this.rows, row = Math.floor(slot / count);
    return { x: ((slot % count) - (count - 1) / 2) * PITCH, y: (this.rows - 1 - row) * STEP };
  }

  /** Fits the shelf to its box, and tells where the front of each place is. */
  layout(w: number, h: number): Spot[] {
    const rows = w < 720 ? 2 : 1;
    if (w !== this.size.w || h !== this.size.h) { this.size = { w, h }; this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); this.renderer.setSize(w, h, false); }
    if (rows !== this.rows || !this.lights.length) {
      this.rows = rows;
      for (const l of this.lights) { l.removeFromParent(); l.geometry.dispose(); (l.material as THREE.Material).dispose(); }
      const count = SENT / rows, front = rows === 1 ? 14 : 2.2;
      this.lights = Array.from({ length: rows * 2 }, (_, i) => {
        const wall = i % 2 === 0, row = i >> 1;
        const tints = Array.from({ length: SENT }, (_, s) => new THREE.Color(JUICES[juiceAt(s)].light));
        const m = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, uniforms: { tints: { value: tints }, lit: this.lit, from: { value: row * count }, count: { value: count } },
          vertexShader: `varying vec2 at; void main(){ at = ${wall ? "position.xy" : "position.xz"}; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
          fragmentShader: LIGHT(wall),
        });
        const g = wall ? new THREE.PlaneGeometry(60, 5).translate(0, 1.6, 0) : new THREE.PlaneGeometry(80, front + 0.9).rotateX(-Math.PI / 2).translate(0, 0, (front - 0.9) / 2);
        const mesh = new THREE.Mesh(g, m);
        mesh.position.set(0, (rows - 1 - row) * STEP, wall ? -0.9 : 0); mesh.renderOrder = wall ? 0 : 1; this.world.add(mesh);
        return mesh;
      });
    }
    const wide = (SENT / rows) * PITCH + (rows === 1 ? 0.7 : 0.35), cam = this.camera, half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), tilt = rows === 1 ? 0.24 : 0.19;
    cam.aspect = w / h;
    const top = (rows - 1) * STEP + HIGH, foot = rows === 1 ? 1.15 : 0.85, tall = top * Math.cos(tilt) + foot + 0.35;
    const need = Math.max(wide / (2 * half * cam.aspect), tall / (2 * half));
    // The bottles stand near the lower edge. What is left over stays free above them.
    const look = new THREE.Vector3(0, (need * half - foot) / Math.cos(tilt), 0);
    cam.position.set(0, look.y + Math.sin(tilt) * need, Math.cos(tilt) * need); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.draw();
    return Array.from({ length: SENT }, (_, slot) => {
      const { x, y } = this.place(slot), p = new THREE.Vector3(x, y, 0.42).project(cam);
      return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h + (rows === 1 ? 17 : 11) };
    });
  }

  show(hour: number, late: boolean) {
    this.now = { hour, late };
    if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.draw(); });
  }

  private draw() {
    if (!this.size.w) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), ease = (t: number) => t * t * (3 - 2 * t);
    const { hour, late } = this.now, { full, empty } = this.parts;
    for (let i = 0; i < SENT; i++) {
      const slot = TAKEN[i], { x, y } = this.place(slot), p = ease(Math.min(Math.max((hour - STORY[i]) / TAKES, 0), 1)), seen = 1 - Math.min(1, Math.max(0, p - 0.45) / 0.55);
      // Somebody takes it: up a little, then towards us.
      m.compose(new THREE.Vector3(x + p * 0.25, y + Math.sin(Math.min(1, p * 1.6) * Math.PI / 2) * 0.42, p * 3.2), q.setFromEuler(e.set(p * 0.16, 0, -p * 0.1)), one);
      this.lit.value[slot] = 1 - p;
      for (const part of full) { part.setMatrixAt(slot, seen > 0 ? m : m.makeScale(0, 0, 0)); (part.geometry.getAttribute("seen") as THREE.InstancedBufferAttribute).setX(slot, seen); }
    }
    for (let slot = 0; slot < SENT; slot++) {
      const n = MISSED.indexOf(slot), at = n < 0 ? 99 : STORY[SENT + n], p = late ? ease(Math.min(Math.max((hour - at) / TAKES, 0), 1)) : 0, { x, y } = this.place(slot);
      empty.setMatrixAt(slot, p > 0 ? m.compose(new THREE.Vector3(x, y + (1 - p) * 0.3, (1 - p) * 1.6), q.identity(), one) : m.makeScale(0, 0, 0));
      (empty.geometry.getAttribute("seen") as THREE.InstancedBufferAttribute).setX(slot, p);
    }
    for (const part of [...full, empty]) { part.instanceMatrix.needsUpdate = true; part.geometry.getAttribute("seen").needsUpdate = true; }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    this.print.dispose(); this.renderer.dispose();
  }
}
