/*
  The building. One rectangle, one shader: for every pixel it follows the
  line of sight past the sill, the blind and the glass into the room.
  The wall itself never moves, so the buttons on top always fit.
*/
import { MURAL, paintMural } from "./murals.ts";
import { THINGS, paintThings } from "./things.ts";
import type { PersonId } from "./house.ts";

export const COLS = 6, ROWS = 8, CELL_H = 0.94;
/** Room around the windows: flat numbers on the left, labels below. */
export const PAD = { left: 0.66, right: 0.22, top: 0.34, bottom: 0.5 };
export const SIZE = { w: COLS + PAD.left + PAD.right, h: ROWS * CELL_H + PAD.top + PAD.bottom };
/** The window inside its cell, in cell units from the lower left. */
export const HOLE = { x0: 0.075, x1: 0.925, y0: 0.13, y1: 0.86 };

export type WindowState = { open: number; wrong: boolean; chosen: boolean };

const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;

const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform vec2 uPx; uniform vec3 uEye; uniform vec4 uLod; uniform int uSamples;
uniform sampler2D uState, uOld, uNew, uThings;
const float CH=${CELL_H}, W=${COLS}., H=${(ROWS * CELL_H).toFixed(3)};
const vec4 HOLE=vec4(${HOLE.x0},${HOLE.y0},${HOLE.x1},${HOLE.y1});
const vec3 WALL=vec3(.965,.958,.935), SHADE=vec3(.55,.60,.72), INK=vec3(.125,.149,.302), RED=vec3(.86,.16,.09);
const vec2 SUN=vec2(.62,-.95);
const float SILL=.10, BLIND=.07, GLASS=.13, THING=.34, BACK=.95;
float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
float inside(vec2 p, vec2 a, vec2 b){ vec2 s=step(a,p)*step(p,b); return s.x*s.y; }
vec3 lit(vec3 c, float shadow){ return mix(c, c*SHADE*1.18, shadow*.78); }

/* Where the line of sight is at depth d behind the wall. */
vec2 at(vec2 P, float d){ return P + (P-uEye.xy)*d/uEye.z; }

float cornice(vec2 p, float d){
  float k=(H+.12-p.y)/-SUN.y; // depth of shadow thrown by the roof edge
  return smoothstep(.0,.02,(.17+d)-k);
}
float sillShadow(vec2 p){
  vec2 c=floor(vec2(p.x,p.y/CH)); float best=0.;
  for(int i=0;i<2;i++){
    vec2 cc=c+vec2(0.,float(i));
    if(cc.x<0.||cc.x>=W||cc.y<0.||cc.y>=8.) continue;
    float yb=(cc.y)*CH+HOLE.y-.05, k=(yb-p.y)/-SUN.y;
    if(k>0.&&k<SILL){ float x=p.x-SUN.x*k-cc.x; best=max(best,smoothstep(0.,.012,x-HOLE.x+.03)*smoothstep(0.,.012,HOLE.z+.03-x)*smoothstep(0.,.02,SILL-k)); }
  }
  return best;
}
vec3 fabric(vec2 g, float which){
  vec2 m=vec2(g.x/W, 1.-g.y/H);
  return which<.5 ? textureLod(uOld,m,uLod.x).rgb : textureLod(uNew,m,uLod.x).rgb;
}
vec3 room(vec2 P, vec2 cell, float wrong){
  vec2 o=cell*vec2(1.,CH); float r=hash(cell+3.7);
  vec2 lo=o+HOLE.xy-vec2(.11,.10), hi=o+HOLE.zw+vec2(.11,.09);
  vec2 g=at(P,GLASS), dir=(P-uEye.xy)/uEye.z;
  vec2 far=mix(lo,hi,step(0.,dir)); vec2 t=(far-g)/(dir+vec2(1e-5)*sign(dir+1e-9));
  float tz=BACK-GLASS, tm=min(tz,min(t.x,t.y)); vec2 q=g+dir*tm; float z=(GLASS+tm)/BACK;
  vec3 paint = r<.2?vec3(.97,.82,.58): r<.4?vec3(.95,.74,.66): r<.6?vec3(.73,.85,.76): r<.8?vec3(.80,.78,.90): vec3(.98,.87,.70);
  vec3 c;
  if(tm==tz){ c=paint; float skirt=step(q.y,lo.y+.035); c=mix(c,vec3(.98),skirt*.8); }
  else if(t.y<t.x){ if(dir.y<0.){ float b=fract(q.x*7.+step(.5,fract(z*3.))*.5); c=mix(vec3(.66,.45,.29),vec3(.73,.51,.33),step(.5,b)); } else c=vec3(.97,.95,.90); }
  else c=paint*.86;
  // Light falls in from the window and from a lamp near the ceiling.
  float lamp=exp(-3.2*distance(q,vec2(.5*(lo.x+hi.x),hi.y-.12)));
  c*=mix(1.02,.70,z*z)+lamp*.34; c*=vec3(1.05,1.0,.90);
  // A piece of furniture at the back.
  float which=6.+floor(hash(cell+9.1)*3.99);
  vec2 f=at(P,.74); vec2 fc=o+vec2(.5+(hash(cell+1.3)-.5)*.42,.0)+vec2(0.,lo.y-o.y);
  vec2 fu=(f-fc)/vec2(.42)+vec2(.5,.0);
  if(inside(fu,vec2(.01),vec2(.99))>0.){ vec4 s=textureLod(uThings,vec2((which+fu.x)/${THINGS}.,1.-fu.y),uLod.z); c=mix(c,s.rgb/max(s.a,.01)*.86,s.a); }
  // The record itself.
  vec2 p=at(P,THING); float base=o.y+HOLE.y-.075; vec2 u=(p-vec2(o.x+.5,base))/vec2(.76)+vec2(.5,.0);
  float sh=smoothstep(.36,.0,length((p-vec2(o.x+.5,base+.02))*vec2(1.,5.)));
  c*=1.-sh*.35;
  if(inside(u,vec2(.01),vec2(.99))>0.){ vec4 s=textureLod(uThings,vec2((cell.x+u.x)/${THINGS}.,1.-u.y),uLod.y); c=mix(c,s.rgb/max(s.a,.01),s.a); }
  return mix(c, c*vec3(1.08,.80,.74)+vec3(.05,0.,0.), wrong*.55);
}
vec4 shade(vec2 P){
  if(P.x<-${PAD.left}||P.x>W+${PAD.right}||P.y<-${PAD.bottom}||P.y>H+${PAD.top}) return vec4(0.);
  // The roof edge stands out from the wall.
  vec2 f=at(P,-.17);
  if(f.y>H+.12) return vec4(mix(vec3(.985,.98,.96),vec3(.86,.87,.88),smoothstep(H+.17,H+.13,f.y)),1.);
  // Sills.
  vec2 s=at(P,-SILL); vec2 sc=floor(vec2(s.x,s.y/CH)); vec2 sl=vec2(s.x-sc.x,s.y-sc.y*CH);
  if(sc.x>=0.&&sc.x<W&&sc.y>=0.&&sc.y<8.&&sl.x>HOLE.x-.03&&sl.x<HOLE.z+.03&&sl.y>HOLE.y-.05&&sl.y<HOLE.y) return vec4(vec3(.93,.925,.91)-.05*smoothstep(HOLE.y-.02,HOLE.y-.05,sl.y),1.);
  { float ry=floor(P.y/CH); float cx=floor(P.x);
    if(cx>=0.&&cx<W&&ry>=0.&&ry<8.){
      float top=ry*CH+HOLE.y; float dy=P.y-uEye.y;
      float zt=(P.y-top)*uEye.z/dy, zb=(P.y-top+.05)*uEye.z/dy;
      if(uEye.y>top&&zt>0.&&zt<SILL){ float x=at(P,-zt).x-cx; if(x>HOLE.x-.03&&x<HOLE.z+.03) return vec4(vec3(1.,.995,.98),1.); }
      if(uEye.y<top-.05&&zb>0.&&zb<SILL){ float x=at(P,-zb).x-cx; if(x>HOLE.x-.03&&x<HOLE.z+.03) return vec4(vec3(.62,.66,.74),1.); }
    } }
  vec2 cell=floor(vec2(P.x,P.y/CH)); vec2 l=vec2(P.x-cell.x,P.y-cell.y*CH);
  bool grid=cell.x>=0.&&cell.x<W&&cell.y>=0.&&cell.y<8.;
  if(!grid||inside(l,HOLE.xy,HOLE.zw)<.5){
    float grain=hash(floor(P*90.))*.012+hash(floor(P*vec2(7.,2.)))*.010;
    float joint=smoothstep(.010,.004,abs(fract(P.y/CH+.5)-.5)*CH)*step(0.,P.y)*step(P.y,H);
    vec3 c=WALL-grain-joint*.07;
    c*=1.-.10*smoothstep(0.,-.5,P.y);
    float dark=max(sillShadow(P),cornice(P,0.));
    // Near the window a soft shade, as in a real corner.
    if(grid){ vec2 d=max(HOLE.xy-l,l-HOLE.zw); c*=1.-.05*smoothstep(.05,0.,max(d.x,d.y)); }
    return vec4(lit(c,dark),1.);
  }
  vec4 st=texelFetch(uState,ivec2(cell),0); float open=st.r, wrong=st.g, chosen=st.b, which=st.a;
  vec2 o=cell*vec2(1.,CH);
  vec2 b=at(P,BLIND)-o; float hem=HOLE.y+open*(HOLE.w-HOLE.y-.055);
  vec2 g=at(P,GLASS)-o;
  bool blind=inside(b,HOLE.xy,HOLE.zw)>.5&&b.y>hem;
  float deep=blind?BLIND:GLASS; vec2 e=blind?b:g;
  if(inside(e,HOLE.xy,HOLE.zw)<.5){
    // The side of the opening.
    vec3 c=WALL*.97;
    if(e.y<HOLE.y) return vec4(c*1.03,1.);
    if(e.y>HOLE.w) return vec4(c*vec3(.60,.64,.74),1.);
    return vec4(e.x>HOLE.z?c*.98:c*vec3(.70,.74,.82),1.);
  }
  float dark=max(smoothstep(.012,-.006,e.x-HOLE.x-SUN.x*deep),smoothstep(.012,-.006,HOLE.w+SUN.y*deep-e.y));
  dark=max(dark,cornice(P,deep));
  if(blind){
    float roll=smoothstep(HOLE.w-.05,HOLE.w-.046,b.y);
    vec3 c=fabric(o+vec2(b.x,b.y-(hem-HOLE.y)),which);
    c*=1.-.035*sin(b.x*21.+cell.y)*(1.-roll)-.05*smoothstep(HOLE.w-.16,HOLE.w-.05,b.y);
    c=mix(c,vec3(.90,.89,.86)*(.72+.36*sin((b.y-HOLE.w+.05)*62.)),roll);
    float bar=step(b.y,hem+.030); c=mix(c,vec3(.84,.80,.72)-.12*step(b.y,hem+.008),bar);
    return vec4(lit(c,dark),1.);
  }
  vec2 d=min(g-HOLE.xy,HOLE.zw-g); float edge=min(d.x,d.y);
  float fw=mix(.026,.052,max(wrong,chosen));
  if(edge<fw){
    vec3 c=mix(vec3(.93,.93,.92),INK,chosen);
    float hz=step(.5,fract((g.x+g.y)*7.)); c=mix(c,mix(RED,vec3(1.,.96,.9),hz*.92),wrong);
    return vec4(lit(c,dark*.8),1.);
  }
  vec3 c=room(P,cell,wrong);
  // Shadow of the blind and a little sky in the glass.
  c*=1.-.30*smoothstep(.09,0.,(o.y+hem)-P.y);
  float sheen=smoothstep(.10,.0,abs(fract((g.x*.9+g.y*.55)*.75+uEye.x*.045+cell.x*.13)-.5)-.05);
  c=mix(c,vec3(.80,.88,.94),.05+.09*sheen);
  // The pull cord.
  vec2 pull=b-vec2(.5,hem-.045); if(open<.96&&open>.02){ float k=length(pull); if(k<.017&&k>.008) c=INK; if(abs(pull.x)<.003&&pull.y>.012&&pull.y<.05) c=INK; }
  return vec4(c,1.);
}
void main(){
  vec2 P=vec2(-${PAD.left},-${PAD.bottom})+uv*vec2(${SIZE.w.toFixed(3)},${SIZE.h.toFixed(3)});
  vec4 a=vec4(0.);
  if(uSamples==1) a=shade(P);
  else { vec2 k=uPx; a=shade(P+k*vec2(-.125,-.375))+shade(P+k*vec2(.375,-.125))+shade(P+k*vec2(.125,.375))+shade(P+k*vec2(-.375,.125)); a*=.25; }
  o=vec4(a.rgb,a.a);
}`;

const ease = (t: number) => 1 - (1 - t) ** 3;
/** Rolls up a little too far, then settles. */
const settle = (t: number) => { const s = 1.4, u = t - 1; return 1 + (s + 1) * u ** 3 + s * u ** 2; };

export class Tower {
  private gl: WebGL2RenderingContext;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private prints = new Map<PersonId, WebGLTexture>();
  private state = new Uint8Array(COLS * ROWS * 4);
  private stateTex: WebGLTexture;
  private from: number[] = Array(COLS * ROWS).fill(0);
  private now: number[] = Array(COLS * ROWS).fill(0);
  private goal: WindowState[] = Array.from({ length: COLS * ROWS }, () => ({ open: 0, wrong: false, chosen: false }));
  private old: PersonId = "nobody";
  private who: PersonId = "nobody";
  private began = -1e9;
  private eye = { x: 3, y: 4.1, tx: 3, ty: 4.1 };
  private frame = 0;
  private still: boolean;
  private canvas: HTMLCanvasElement;
  private closing = true;
  onLost: () => void = () => undefined;

  constructor(canvas: HTMLCanvasElement, still: boolean) {
    this.canvas = canvas;
    this.still = still;
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "program");
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["uPx", "uEye", "uLod", "uSamples", "uState", "uOld", "uNew", "uThings"]) this.u[n] = gl.getUniformLocation(prog, n);
    this.stateTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.stateTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, COLS, ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.state);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE3);
    this.upload(paintThings(192), true);
    gl.uniform1i(this.u.uState, 0); gl.uniform1i(this.u.uOld, 1); gl.uniform1i(this.u.uNew, 2); gl.uniform1i(this.u.uThings, 3);
    canvas.addEventListener("webglcontextlost", this.lost);
  }

  private lost = (e: Event) => { e.preventDefault(); this.onLost(); };

  private upload(img: HTMLCanvasElement, alpha: boolean) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, alpha);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  private print(who: PersonId) {
    if (!this.prints.has(who)) { this.gl.activeTexture(this.gl.TEXTURE4); this.prints.set(who, this.upload(paintMural(who, 110), false)); }
    return this.prints.get(who)!;
  }

  /** New answers from the database. The windows are listed row by row from the top. */
  show(who: PersonId, windows: WindowState[]) {
    const change = who !== this.who;
    const same = !change && windows.every((w, i) => w.open === this.goal[i].open);
    this.goal = windows;
    if (!same) {
      if (change) { this.old = this.who; this.who = who; }
      this.from = [...this.now];
      this.closing = change;
      this.began = this.still ? -1e9 : performance.now();
    }
    this.draw();
  }

  look(x: number, y: number) {
    this.eye.tx = 3 + x * 3.6; this.eye.ty = 4.1 + y * 2.6;
    if (!this.still) this.draw();
  }

  resize(cssWidth: number, cssHeight: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(cssWidth * dpr)), h = Math.max(1, Math.round(cssHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.paint();
  }

  private draw() { if (!this.frame) this.frame = requestAnimationFrame(this.tick); }

  private tick = () => { this.frame = 0; if (this.paint()) this.draw(); };

  /** Draws one picture. True means something is still moving. */
  private paint(): boolean {
    const gl = this.gl;
    if (gl.isContextLost()) return false;
    const t = performance.now() - this.began;
    let moving = false;
    for (let i = 0; i < COLS * ROWS; i++) {
      const row = Math.floor(i / COLS), col = i % COLS, g = this.goal[i];
      const wait = row * 34 + col * 16;
      const down = this.closing ? Math.min(1, Math.max(0, (t - wait) / 300)) : 1;
      const upAt = this.closing ? 470 + wait : wait * 0.6;
      const up = Math.min(1, Math.max(0, (t - upAt) / 620));
      const base = this.closing ? this.from[i] * (1 - ease(down)) : this.from[i];
      this.now[i] = up > 0 ? base + (g.open - base) * settle(up) : base;
      if (up < 1) moving = true;
      const j = ((ROWS - 1 - row) * COLS + col) * 4;
      this.state[j] = Math.round(Math.min(1, Math.max(0, this.now[i])) * 255);
      this.state[j + 1] = g.wrong && up > 0.35 ? 255 : 0;
      this.state[j + 2] = g.chosen ? 255 : 0;
      this.state[j + 3] = this.closing && down < 1 && this.from[i] < 0.98 ? 0 : 255;
      // A blind that is already shut turns to the new print as the wave passes.
      if (this.closing && this.from[i] < 0.02) this.state[j + 3] = t > wait + 150 ? 255 : 0;
    }
    const e = this.eye;
    if (this.still) { e.x = 3; e.y = 4.1; } else {
      e.x += (e.tx - e.x) * 0.12; e.y += (e.ty - e.y) * 0.12;
      if (Math.abs(e.tx - e.x) + Math.abs(e.ty - e.y) > 0.004) moving = true;
    }
    const w = this.canvas.width, h = this.canvas.height, perUnit = w / SIZE.w;
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.print(this.old));
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.print(this.who));
    // print() may have used another unit while painting, so bind again.
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.prints.get(this.old)!);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.prints.get(this.who)!);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.stateTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, this.state);
    const lod = (texels: number) => Math.max(0, Math.log2(texels / perUnit));
    gl.uniform2f(this.u.uPx, SIZE.w / w, SIZE.h / h);
    gl.uniform3f(this.u.uEye, e.x, e.y, 9.5);
    gl.uniform4f(this.u.uLod, lod((110 * MURAL.w) / 6), lod(192 / 0.76), lod(192 / 0.42), 0);
    gl.uniform1i(this.u.uSamples, 4);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return moving;
  }

  stop() {
    cancelAnimationFrame(this.frame); this.frame = 0;
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.prints.forEach((t) => this.gl.deleteTexture(t));
  }
}
