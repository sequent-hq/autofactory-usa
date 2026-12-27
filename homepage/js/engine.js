// AutoFactory drawing engine.
// Takes 3D geometry and draws it the way a drafter would: faces hide what is behind them,
// creases and silhouettes become ink lines, hidden edges stay faint and dashed.
// The same model can turn from drawing to solid material inside a moving "lens".

/* ---------- vectors and matrices (column major) ---------- */
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => mul(a, 1 / (len(a) || 1));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

export const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export const basis = (x, y, z, o = [0, 0, 0]) => [...x, 0, ...y, 0, ...z, 0, ...o, 1];
export const rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
export const rotY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
export function mm(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
export const at = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const dir = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
export function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
}
export function lookAt(eye, target, up = [0, 1, 0]) {
  const z = unit(sub(eye, target)), x = unit(cross(up, z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}

/* ---------- geometry: triangles in, faces and ink edges out ---------- */
export class Part {
  constructor() { this.f = []; this.e = []; }           // f: pos3 normal3 material, e: a3 b3 na3 nb3 kind seed start length (of the whole stroke)
  join(p, m) {
    if (!m) { for (const v of p.f) this.f.push(v); for (const v of p.e) this.e.push(v); return this; }
    for (let i = 0; i < p.f.length; i += 7) this.f.push(...at(m, [p.f[i], p.f[i + 1], p.f[i + 2]]), ...dir(m, [p.f[i + 3], p.f[i + 4], p.f[i + 5]]), p.f[i + 6]);
    for (let i = 0; i < p.e.length; i += 16) this.e.push(...at(m, p.e.slice(i, i + 3)), ...at(m, p.e.slice(i + 3, i + 6)), ...dir(m, p.e.slice(i + 6, i + 9)), ...dir(m, p.e.slice(i + 9, i + 12)), p.e[i + 12], p.e[i + 13], p.e[i + 14], p.e[i + 15]);
    return this;
  }
  // ink drawn on a surface: seams, sockets, tick marks, logos
  ink(pts, n = [0, 0, 1], closed = false, kind = 2) {
    const c = pts.length - (closed ? 0 : 1), L = [], g = rnd(); let sum = 0, s = 0; for (let i = 0; i < c; i++) sum += L[i] = len(sub(pts[(i + 1) % pts.length], pts[i]));
    for (let i = 0; i < c; i++) { this.e.push(...pts[i], ...pts[(i + 1) % pts.length], ...n, ...n, kind, g, s, sum); s += L[i]; }
    return this;
  }
  flat() { for (let i = 12; i < this.e.length; i += 16) { this.e[i] = 1.4; if (this.e[i + 1] < 2) this.e[i + 1] += 2; } return this; } // lettering: outlined on paper, plain paint on the finished machine
  tiny() { for (let i = 13; i < this.e.length; i += 16) if (this.e[i] < 2) this.e[i] += 2; return this; } // too small to be worth drawing where it is hidden
}
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function solid(T, mat = 0, crease = .90) {
  const nt = T.length / 9, fn = new Array(nt), ids = new Int32Array(nt * 3), map = new Map(), at3 = [];
  const key = (x, y, z) => (Math.round(x * 2e3) + 5e4) * 1e10 + (Math.round(y * 2e3) + 5e4) * 1e5 + Math.round(z * 2e3) + 5e4;
  for (let t = 0; t < nt; t++) {
    const o = t * 9, a = [T[o], T[o + 1], T[o + 2]], b = [T[o + 3], T[o + 4], T[o + 5]], c = [T[o + 6], T[o + 7], T[o + 8]], n = cross(sub(b, a), sub(c, a));
    fn[t] = len(n) < 1e-10 ? null : unit(n);
    [a, b, c].forEach((p, i) => { const k = key(...p); let id = map.get(k); if (id === undefined) { id = at3.length; map.set(k, id); at3.push({ p, f: [] }); } ids[t * 3 + i] = id; if (fn[t]) at3[id].f.push(t); });
  }
  const P = new Part(), E = new Map();
  for (let t = 0; t < nt; t++) {
    const n = fn[t]; if (!n) continue;
    for (let i = 0; i < 3; i++) {
      const v = at3[ids[t * 3 + i]]; let s = [0, 0, 0];
      for (const q of v.f) if (dot(fn[q], n) > .80) s = add(s, fn[q]);
      P.f.push(...v.p, ...unit(s), mat);
      const u = ids[t * 3 + i], w = ids[t * 3 + (i + 1) % 3]; if (u === w) continue;
      const k = u < w ? u * 1e6 + w : w * 1e6 + u, h = E.get(k); if (h) h.push(t); else E.set(k, [t]);
    }
  }
  const mid = (t) => mul(add(add(at3[ids[t * 3]].p, at3[ids[t * 3 + 1]].p), at3[ids[t * 3 + 2]].p), 1 / 3);
  const list = [], meet = new Map();
  for (const [k, fs] of E) {
    const u = Math.floor(k / 1e6), w = k % 1e6, na = fn[fs[0]], nb = fs.length > 1 ? fn[fs[1]] : na, d = fs.length > 1 ? dot(na, nb) : -1;
    if (d > .9996) continue;
    const out = fs.length < 2 || dot(nb, sub(mid(fs[1]), mid(fs[0]))) > 0, kind = d < crease ? (out ? 1 : 1.25) : 0; if (kind) for (const v of [u, w]) { const l = meet.get(v); l ? l.push(list.length) : meet.set(v, [list.length]); } list.push({ u, w, na, nb, kind });
  }
  // join creases end to end, so a pen can run along them and dashes stay even
  const done = new Uint8Array(list.length), next = (i, v) => { const l = meet.get(v); return !l || l.length !== 2 ? -1 : l[0] === i ? l[1] : l[0]; }, other = (e, v) => e.u === v ? e.w : e.u;
  for (let i = 0; i < list.length; i++) {
    if (done[i]) continue; let j = i, v = list[i].u; if (list[i].kind) for (;;) { const n = next(j, v); if (n < 0 || n === i || done[n]) break; j = n; v = other(list[n], v); }
    const run = []; let sum = 0; for (;;) { const e = list[j], z = other(e, v), l = len(sub(at3[z].p, at3[v].p)); const q = run[run.length - 1]; if (q && dot(unit(sub(at3[z].p, at3[v].p)), unit(sub(at3[q[2]].p, at3[q[1]].p))) > .99999 && dot(q[0].na, e.na) + dot(q[0].nb, e.nb) > 1.9999 && q[0].kind === e.kind) q[2] = z; else run.push([e, v, z, sum]); sum += l; done[j] = 1; v = z; const n = e.kind ? next(j, v) : -1; if (n < 0 || done[n]) break; j = n; }
    const g = rnd(); for (const [e, a, z, at0] of run) P.e.push(...at3[a].p, ...at3[z].p, ...e.na, ...e.nb, e.kind, g, at0, sum);
  }
  return P;
}
const quad = (T, a, b, c, d) => T.push(...a, ...b, ...c, ...a, ...c, ...d);

// Cut long edges so light stored at the corners has somewhere to live. Neighbors share their cuts, so no gaps open up.
function cells(T, h) {
  const mix = (a, b) => a.map((x, i) => (x + b[i]) / 2), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > h;
  for (let pass = 0; pass < 7; pass++) {
    const out = []; let any = false;
    for (let i = 0; i < T.length; i += 9) {
      const v = [0, 1, 2].map((k) => T.slice(i + k * 3, i + k * 3 + 3)), c = [0, 1, 2].map((k) => far(v[k], v[(k + 1) % 3])), n = c[0] + c[1] + c[2], put = (...q) => { for (const w of q) for (const x of w) out.push(x); };
      if (!n) { put(...v); continue; } any = true;
      if (n === 3) { const a = mix(v[0], v[1]), b = mix(v[1], v[2]), d = mix(v[2], v[0]); put(v[0], a, d, a, v[1], b, d, b, v[2], a, b, d); }
      else if (n === 2) { const k = (c.indexOf(false) + 1) % 3, A = v[k], B = v[(k + 1) % 3], C = v[(k + 2) % 3], a = mix(A, B), b = mix(B, C); put(a, B, b, A, a, b, A, b, C); }
      else { const k = c.indexOf(true), A = v[k], B = v[(k + 1) % 3], C = v[(k + 2) % 3], a = mix(A, B); put(A, a, C, a, B, C); }
    }
    T = out; if (!any) break;
  }
  return T;
}
// Skin a stack of loops that all have the same number of points.
export function loft(loops, { mat = 0, capA = true, capB = true, wrap = false, crease } = {}) {
  const T = [], n = loops[0].length;
  for (let i = 0; i < loops.length - (wrap ? 0 : 1); i++) { const A = loops[i], B = loops[(i + 1) % loops.length]; for (let j = 0; j < n; j++) { const k = (j + 1) % n; quad(T, A[j], A[k], B[k], B[j]); } }
  const cap = (L, flip) => { const c = mul(L.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / n); for (let j = 0; j < n; j++) { const k = (j + 1) % n; flip ? T.push(...c, ...L[k], ...L[j]) : T.push(...c, ...L[j], ...L[k]); } };
  if (!wrap && capA) cap(loops[0], true); if (!wrap && capB) cap(loops[loops.length - 1], false);
  return solid(!FINE && !wrap && n < 40 && len(sub(loops[0][0], loops[0][n >> 1])) > 1.2 ? cells(T, CELL) : T, mat, crease);
}
export const circleX = (x, r, n = 96, c = [0, 0]) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [x, c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; });
// rounded rectangle in the YZ plane at x (w along z, h along y)
export function rrectX(x, w, h, r, q = 5, c = [0, 0]) {
  const p = []; for (const [sy, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= q; i++) {
    const a = (a0 + i / q) * Math.PI / 2, dy = Math.cos(a), dz = Math.sin(a); p.push([x, c[0] + sy * (h / 2 - r) + dy * r, c[1] + sz * (w / 2 - r) + dz * r]);
  } return p;
}
export function cyl(a, b, r, mat = 0, { n = 32, r2 = r, bore = 0 } = {}) {
  const R0 = Math.max(r, r2), N = n < 10 ? n : Math.round((R0 > .3 ? 72 : R0 > .12 ? 48 : R0 > .05 ? 28 : 16) * DETAIL / 4) * 4, ax = unit(sub(b, a)), u = unit(cross(ax, Math.abs(ax[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(ax, u), opt = { mat, crease: N < 10 ? .9 : Math.min(.9, Math.cos(Math.PI * 2 / N) - .03) };
  const ring = (c, R) => Array.from({ length: N }, (_, i) => { const t = i / N * Math.PI * 2; return add(add(c, u, R * Math.cos(t)), v, R * Math.sin(t)); });
  const cuts = !FINE && R0 > .04 ? Math.ceil(len(sub(b, a)) / CELL) : 1, P = bore ? loft([ring(a, r), ring(b, r2), ring(b, bore), ring(a, bore)], { ...opt, wrap: true }) : loft(Array.from({ length: cuts + 1 }, (_, i) => ring(lerp3(a, b, i / cuts), lerp(r, r2, i / cuts))), opt); return R0 < .056 ? P.tiny() : P;
}
export const FINE = !!globalThis.afFine, DETAIL = FINE ? 2 : 1; // the film is drawn with twice the sides
const CELL = .3; // largest gap between corners that carry baked light, in meters
export function box(x, y, z, w, h, d, mat = 0) { // centre x, z and bottom y
  const X = [x - w / 2, x + w / 2], Y = [y, y + h], Z = [z - d / 2, z + d / 2], T = [], p = (i, j, k) => [X[i], Y[j], Z[k]], cut = (l) => FINE || Math.min(w, h, d) < .03 ? 1 : Math.ceil(l / CELL);
  const face = (a, b, c, e) => { const n = cut(len(sub(b, a))), m = cut(len(sub(e, a))), at = (u, v) => lerp3(lerp3(a, b, u / n), lerp3(e, c, u / n), v / m); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) quad(T, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)); };
  face(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)); face(p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)); face(p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0));
  face(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)); face(p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)); face(p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0));
  const P = solid(T, mat); return Math.hypot(w, h, d) < .24 ? P.tiny() : P;
}
// flat polygons laid on a surface (logo plates)
export function sheet(polys, mat = 0) { const T = []; for (const q of polys) for (let i = 1; i < q.length - 1; i++) T.push(...q[0], ...q[i], ...q[i + 1]); return solid(T, mat); }

/* ---------- shaders ---------- */
// An item can stand between two heights only, so one thing can be built up through another. Nothing is cut while the upper height is 0.
const BAND = `uniform vec2 uBand; bool outside(float y){ return uBand.y>0.&&(y<uBand.x||y>uBand.y); }`, WHOLE = [0, 0];
const LENS = `
uniform vec4 uLens,uPlane; uniform vec2 uSolid; // lens: centre x z, radii; plane: normal, distance; solid: lens strength, whole item
float side(vec3 p){ return uPlane.w-dot(uPlane.xyz,p); }
float solidAt(vec3 p){ float d=length((p.xz-uLens.xy)/uLens.zw); return max(uSolid.y, max(uSolid.x*(1.-smoothstep(.93,1.,d)), dot(uPlane.xyz,uPlane.xyz)>0.?smoothstep(0.,.015,side(p)):0.)); }`;
// Faces step back a little from the lines drawn on them, more where they turn away from the eye. Worked out from each corner's own direction, so the smallest triangles of the lettering agree with the panel they are painted on.
const SETTLE = `uniform vec3 uEye; uniform float uPush; vec4 settle(vec3 w,vec3 n){ vec3 v=w-uEye; float c=abs(dot(n,v))/length(v); return vec4(w+v*uPush*(.4+min(sqrt(max(1.-c*c,0.))/max(c,.001),12.)),1.); }`;
const FACE_VS = `#version 300 es
precision highp float; invariant gl_Position; layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in float m; layout(location=3) in float a;
uniform mat4 M,VP; ${SETTLE} out vec3 vW,vN,vL; out float vA; flat out int vM;
void main(){ vA=a; vec4 w=M*vec4(p,1.); vW=w.xyz; vN=mat3(M)*n; vL=p; vM=int(m+.5); gl_Position=VP*settle(w.xyz,normalize(mat3(M)*n)); }`;
const AO = 16; // directions of soft sky light
// Finished parts are lit like a product shoot: sixteen soft sky directions, one key light, and a studio of light panels to reflect.
// On the page, the soft part is measured once per corner and stored; only the key light and the floor are live, so it runs on a laptop's built-in graphics.
// For the film ("fine") the soft part is worked out for every frame at half size, smoothed, and read back along the true edges of every face.
const LAMPS = `
precision highp sampler2DShadow; precision highp sampler2DArrayShadow; precision highp usampler2D;
uniform sampler2DArrayShadow uSky; uniform sampler2DShadow uKey; uniform mat4 uSkyM[${AO}],uKeyM; uniform vec3 uSkyD[${AO}],uSun; uniform float uTexel,uLamps,uSoft;
uvec2 octo(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); vec2 o=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return uvec2(round((o*.5+.5)*255.)); }
float sky(vec3 p,vec3 n,vec2 j){ float a=0.,w=0.; p+=n*.022; vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))), b=cross(n,t);
  for(int i=0;i<${AO};i++){ float c=dot(n,uSkyD[i]); if(c<=.02) continue; j=vec2(-.7374*j.x-.6755*j.y,.6755*j.x-.7374*j.y); vec3 q=(uSkyM[i]*vec4(p+t*j.x+b*j.y,1.)).xyz*.5+.5; a+=c*((q.x<0.||q.x>1.||q.y<0.||q.y>1.)?1.:textureGrad(uSky,vec4(q.xy,float(i),q.z-.0024),vec2(0.),vec2(0.))); w+=c; } return w>0.?a/w:.35; }
float sun(vec3 p,vec3 n,vec2 j){ if(dot(n,uSun)<=0.) return 0.; vec3 q=(uKeyM*vec4(p+n*.018,1.)).xyz*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 1.; float a=0.; for(int i=0;i<4;i++){ a+=textureLod(uKey,vec3(q.xy+j*uTexel,q.z-.0010),0.); j=vec2(-j.y,j.x)*(i==1?.55:1.); } return a*.25; }`;
const STUDIO = LAMPS + (FINE ? `
uniform usampler2D uLB; uniform float uLK; uniform vec3 uBounce;
vec2 lamps(vec3 p,vec3 n,float d,bool deep){ // soft light at this pixel: sky, key
  if(uLamps<.5) return vec2(1.); vec2 q=gl_FragCoord.xy*uLK-.5; ivec2 b=ivec2(floor(q)); vec2 f=q-vec2(b), a=vec2(0.); ivec2 on=ivec2(octo(n)); float w=0., D=d*1024.;
  for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1); uvec4 g=texelFetch(uLB,b+o,0); ivec2 e=abs(ivec2(int(g.a&255u),int(g.a>>8))-on); float k=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)+.004; k*=step(abs(float(g.b)-D),D*.02)*step(float(max(e.x,e.y)),44.); a+=vec2(g.rg)*k; w+=k; }
  if(w>.02) return a/(w*65535.); return deep?vec2(sky(p,n,vec2(0.)),sun(p,n,vec2(1.2,.6))):vec2(.55,.7); }
` : `
uniform sampler2D uFloor,uFloorKey; uniform vec3 uFloorAt; uniform vec3 uBounce; uniform float uCast;
vec2 lamps(vec3 p,vec3 n,float a,bool face){ if(uLamps<.5) return vec2(1.); if(!face){ vec2 q=(p.xz-uFloorAt.xy)/uFloorAt.z*.5+.5; return mix(vec2(texture(uFloor,q).r,texture(uFloorKey,q).r),vec2(1.),smoothstep(.42,.5,max(abs(q.x-.5),abs(q.y-.5)))); }
  if(uCast<.5) return vec2(a,1.); if(dot(n,uSun)<=0.) return vec2(a,0.); vec3 q=(uKeyM*vec4(p+n*.018,1.)).xyz*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return vec2(a,1.); q.z-=.0010; vec2 j=vec2(1.15,.48)*uTexel; float s=textureLod(uKey,vec3(q.xy+j,q.z),0.)+textureLod(uKey,vec3(q.xy-j,q.z),0.)+textureLod(uKey,vec3(q.x-j.y,q.y+j.x,q.z),0.)+textureLod(uKey,vec3(q.x+j.y,q.y-j.x,q.z),0.); return vec2(a,s*.25); }
`) + `
float box(vec2 p,vec2 c,vec2 h,float b){ vec2 d=smoothstep(h+b,h-b,abs(p-c)); return d.x*d.y; }
vec3 room(vec3 d,float r){ // what a surface sees in reflection
  vec3 c=mix(vec3(.24,.29,.38),vec3(.56,.62,.72),smoothstep(-.05,.85,d.y)); c=mix(c,vec3(.58,.62,.69),smoothstep(.02,-.25,d.y));
  if(d.y>.04){ vec2 q=d.xz/d.y; float b=.05+r*1.1; c+=1.7*(box(q,vec2(.2,.75),vec2(3.2,.22),b)+box(q,vec2(.2,-.55),vec2(3.2,.16),b)); }
  float h=inversesqrt(max(d.x*d.x+d.z*d.z,1e-5)), e=smoothstep(.78+r*.3,.45-r*.2,abs(d.y-.12)), w0=.34+r*.5, w1=.20-r*.1, w2=.26+r*.5, w3=.14-r*.1;
  c+=e*(.80*smoothstep(1.-.5*w0*w0,1.-.5*w1*w1,(d.x*.8134+d.z*.5817)*h)+.75*smoothstep(1.-.5*w2*w2,1.-.5*w3*w3,(d.z*.6967-d.x*.7174)*h)-.16*(1.-r)*smoothstep(.9352,.9928,(d.x*.1197+d.z*.9928)*h)); return max(c,0.);
}
vec3 film(vec3 c){ c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
vec3 lit(vec2 L,vec3 N,vec3 V,vec3 al,float metal,float rough){
  vec3 F0=mix(vec3(.045),al,metal); float nv=max(dot(N,V),.001), a=L.x, nl=max(dot(N,uSun),0.), s=L.y;
  vec3 up=mix(vec3(.58,.61,.66),vec3(.96,.99,1.05),.5+.5*N.y)*a*mix(a,1.,.45); vec3 dif=al*(1.-metal)*(up*.80+vec3(.985,1.,1.03)*nl*s*.72);
  dif+=al*(1.-metal)*uBounce*(1.-a)*.34; vec3 R=reflect(-V,N), H=normalize(V+uSun); float occ=mix(a,1.,.25)*smoothstep(-.35,.15,R.y+a*.4), g=1.-nv, fr=g*g*g*g*g*(1.-rough*.6); vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*fr;
  vec3 sp=mix(uBounce*.5,(metal>.5||rough<.33)?room(R,rough):mix(vec3(.58,.62,.69),mix(vec3(.62,.66,.74),vec3(1.05,1.08,1.12),smoothstep(.1,.9,R.y)),smoothstep(-.3,.1,R.y)),occ)*F; float m=mix(420.,16.,sqrt(rough)); sp+=F0*pow(max(dot(N,H),0.),m)*(m+8.)*.030*nl*s; return dif+sp;
}`;
// the bright edge where the drawing turns into the finished machine
const SCAN = `
uniform vec3 uScan; uniform float uR;
vec3 scan(vec3 c,vec3 p){
  if(uPlane.x!=0.&&uSolid.y<.99){ float q=side(p), w=fwidth(q)*uR; c=mix(c,uScan,(1.-smoothstep(w*.75,w*1.25,abs(q)))+.22*exp(-abs(q)*5.)*step(q,0.)); }
  if(uSolid.x>0.){ float k=length((p.xz-uLens.xy)/uLens.zw)-.965, w=fwidth(k)*uR; c=mix(c,uScan,uSolid.x*(1.-smoothstep(w*.6,w*1.1,abs(k)))); } return c; }`;
const BITE = 'length(P-uCut.xyz)+.012*sin(P.x*47.)+.010*sin(P.y*61.+2.)+.012*sin(P.z*53.)'; // the ragged edge of an unfinished corner
const FACE_FS = `#version 300 es
precision highp float; in vec3 vW,vN,vL; in float vA; flat in int vM; out vec4 o;
uniform vec3 uEye,uPaper,uLift; uniform vec2 uFog; uniform vec3 uPal[9],uTone[9]; uniform vec4 uCut; uniform vec4 uFlat; uniform float uFade,uMirror,uGloss,uPhase; ${LENS} ${SCAN} ${STUDIO} ${BAND}
const vec2 MAT[9]=vec2[9](vec2(0.,.34),vec2(.15,.46),vec2(.10,.42),vec2(0.,.24),vec2(.92,.30),vec2(0.,.62),vec2(.2,.10),vec2(0.,.30),vec2(0.,.5));
void main(){
  if(uFlat.a>0.){ o=vec4(uFlat.rgb,1.); float f=smoothstep(uFog.x,uFog.y,distance(vW,uEye)); o.rgb=mix(o.rgb,uPaper,f); return; }
  if(outside(vW.y)) discard;
  float edge=0.; if(uCut.w>0.){ vec3 P=vL; float k=${BITE}; if(k<uCut.w) discard; edge=1.-smoothstep(uCut.w,uCut.w+.012,k); }
  float far=distance(uEye,vW); vec3 V=(uEye-vW)/far, N=normalize(vN); if(dot(N,V)<0.) N=-N; float nv=dot(N,V), s=solidAt(vW), f=smoothstep(uFog.x,uFog.y,far); if(uMirror>0.&&(s<.5||vW.y<0.)) discard; if(uPhase>1.5&&s<=.001) discard; if(uPhase>.5&&uPhase<1.5) s=0.;
  vec3 pc=mix(uPaper,uLift,.10+.55*pow(1.-nv,2.)+.18*max(N.y,0.)), c=pc;
  if(s>.001){ vec2 mt=MAT[vM], L=uMirror>0.?vec2(.82,.9):lamps(vW,N,${FINE ? 'far' : 'vA'},true); c=film(lit(L,N,V,uTone[vM],mt.x,mt.y)*(vM==8?1.18:uGloss)); if(vM==8) c=mix(uPal[vM],c,.55); }
  o=vec4(mix(pc,c,s),1.); o.rgb=mix(o.rgb,vec3(1.),edge);
  if(uBand.y>0.){ float d=uBand.y-vW.y, e=uBand.x!=0.?vW.y-uBand.x:9.; o.rgb=mix(o.rgb,vec3(.57,.90,1.),max(.85*exp(-d*26.),.9*exp(-e*22.))); o.rgb=mix(o.rgb,vec3(1.),exp(-d*d*2.2e4)); } // fresh off the light, or about to go
  o.rgb=mix(scan(o.rgb,vW),uPaper,max(f,uFade));
}`;
// Plain paper faces: worked out at the corners, so they cost next to nothing.
const PAPER_VS = `#version 300 es
precision highp float; invariant gl_Position; layout(location=0) in vec3 p; layout(location=1) in vec3 n; uniform mat4 M,VP; ${SETTLE} uniform vec2 uFog; uniform float uFade; out vec3 vW; out vec2 vT;
void main(){ vec4 w=M*vec4(p,1.); vW=w.xyz; vec3 v=uEye-w.xyz; float d=length(v); vec3 N=normalize(mat3(M)*n); float e=1.-abs(dot(N,v))/d; vT=vec2(.10+.55*e*e+.18*max(N.y,0.),max(smoothstep(uFog.x,uFog.y,d),uFade)); gl_Position=VP*settle(w.xyz,normalize(mat3(M)*n)); }`;
const PAPER_FS = `#version 300 es
precision highp float; in vec3 vW; in vec2 vT; out vec4 o; uniform vec3 uPaper,uLift; ${LENS} ${SCAN}
void main(){ o=vec4(mix(scan(mix(uPaper,uLift,vT.x),vW),uPaper,vT.y),1.); }`;
// The machines upside down in the polished floor: color and light only.
const MIRROR_FS = `#version 300 es
precision highp float; in vec3 vW,vN; flat in int vM; out vec4 o; uniform vec3 uTone[9],uSun; ${LENS} ${BAND}
void main(){ if(vW.y<0.||solidAt(vW)<.5||outside(vW.y)) discard; vec3 N=normalize(vN); o=vec4(sqrt(clamp(uTone[vM]*(.74+.22*N.y+.36*max(dot(N,uSun),0.)),0.,1.)),1.); }`;
// The floor: paper under the drawing, polished under the finished machines.
const GROUND_FS = `#version 300 es
precision highp float; in vec3 vW,vN,vL; flat in int vM; out vec4 o; uniform vec3 uEye,uPaper,uShade; uniform vec2 uFog; ${LENS} ${STUDIO}
void main(){ float far=distance(vW,uEye), f=smoothstep(uFog.x,uFog.y,far), s=solidAt(vW); vec3 V=(uEye-vW)/far; vec2 L=lamps(vW,vec3(0.,1.,0.),far,false); float a=L.x, k=L.y;
  float d=mix((1.-k)*.62, clamp((1.-a)*1.15+(1.-k)*.42,0.,1.), s); vec3 c=mix(uPaper,uShade,d); o=vec4(mix(c,uPaper,f), 1.-s*(1.-f)*(.075+.20*pow(1.-max(V.y,0.),3.))); }`;
// Soft light, first pass: every pixel in a 4x4 block looks a slightly different way. Holds sky, key, distance and facing.
const SOFT_FS = `#version 300 es
precision highp float; in vec3 vW,vN,vL; flat in int vM; out uvec4 o; uniform vec3 uEye; uniform vec4 uCut; ${LENS} ${LAMPS}
const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main(){
  if(uCut.w>0.){ vec3 P=vL; if(${BITE}<uCut.w) discard; }
  float d=distance(uEye,vW); vec3 N=normalize(vN); if(dot(N,uEye-vW)<0.) N=-N; uvec2 n=octo(N); uint D=uint(min(d*1024.,65535.)); float s=solidAt(vW);
  float k=B[(int(gl_FragCoord.x)&3)+(int(gl_FragCoord.y)&3)*4]; vec2 j=vec2(cos(k*2.39996),sin(k*2.39996))*sqrt((k+.5)/16.); vec2 L=vec2(1.);
  if(s>.001||uSolid.x<0.) L=vec2(sky(vW,N,j*uSoft),sun(vW,N,j*3.4)); o=uvec4(uvec2(L*65535.),D,n.x|(n.y<<8));
}`;
const MELT_FS = `#version 300 es
precision highp float; precision highp usampler2D; uniform usampler2D uG; out uvec4 o;
void main(){ ivec2 c=ivec2(gl_FragCoord.xy); uvec4 z=texelFetch(uG,c,0); if(z.b==0u){ o=z; return; } ivec2 n=ivec2(int(z.a&255u),int(z.a>>8)); float d=float(z.b), w=0.; vec2 a=vec2(0.);
  for(int y=-1;y<3;y++) for(int x=-1;x<3;x++){ uvec4 q=texelFetch(uG,c+ivec2(x,y),0); ivec2 e=abs(ivec2(int(q.a&255u),int(q.a>>8))-n); float k=step(abs(float(q.b)-d),d*.012)*step(float(max(e.x,e.y)),30.); a+=vec2(q.rg)*k; w+=k; } o=uvec4(uvec2(a/w),z.ba); }`;
// Each corner of the model looks up in sixteen directions, a little spread, and keeps a running share of open sky.
const PROBE_VS = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=3) in float a; uniform mat4 M; uniform float uShare; out float oA; ${LAMPS}
void main(){ vec3 P=(M*vec4(p,1.)).xyz, N=normalize(mat3(M)*n); float v=0.; for(int i=0;i<4;i++){ float t=float(i)*1.5708+.6; v+=sky(P,N,vec2(cos(t),sin(t))*uSoft); } oA=mix(a,v*.25,uShare); gl_Position=vec4(0.); }`;
const FLOORMAP_FS = `#version 300 es
precision highp float; out vec4 o; uniform vec3 uFloorAt; uniform float uSize; ${LAMPS}
void main(){ vec2 u=gl_FragCoord.xy/uSize*2.-1.; ivec2 g=ivec2(gl_FragCoord.xy)&3; float k=float((g.x*5+g.y*10+(g.x&g.y)*3)&15); vec2 j=vec2(cos(k*2.39996),sin(k*2.39996))*sqrt((k+.5)/16.)*uSoft; o=vec4(sky(vec3(uFloorAt.x+u.x*uFloorAt.z,0.,uFloorAt.y+u.y*uFloorAt.z),vec3(0.,1.,0.),j)); }`;
const FLOORKEY_FS = `#version 300 es
precision highp float; out vec4 o; uniform vec3 uFloorAt; uniform float uSize; ${LAMPS}
void main(){ vec2 u=gl_FragCoord.xy/uSize*2.-1.; o=vec4(sun(vec3(uFloorAt.x+u.x*uFloorAt.z,0.,uFloorAt.y+u.y*uFloorAt.z),vec3(0.,1.,0.),vec2(1.7,.7))); }`;
const SMOOTH_FS = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uT; uniform float uSize;
void main(){ vec2 u=(gl_FragCoord.xy+.5)/uSize, d=vec2(1.,-1.)/uSize; o=.25*(texture(uT,u+d.xx)+texture(uT,u+d.xy)+texture(uT,u+d.yx)+texture(uT,u+d.yy)); }`;
const DEPTH_VS = `#version 300 es
precision highp float; layout(location=0) in vec3 p; uniform mat4 M,VP; void main(){ gl_Position=VP*(M*vec4(p,1.)); }`;
const DEPTH_FS = `#version 300 es
precision mediump float; void main(){}`;
// a part that is only half built throws half a shadow
const PARTLY_VS = `#version 300 es
precision highp float; layout(location=0) in vec3 p; uniform mat4 M,VP; out float vY; void main(){ vec4 w=M*vec4(p,1.); vY=w.y; gl_Position=VP*w; }`, PARTLY_FS = `#version 300 es
precision highp float; in float vY; ${BAND} void main(){ if(outside(vY)) discard; }`;
const LINE_VS = `#version 300 es
precision highp float; layout(location=0) in vec2 q; layout(location=1) in vec3 a; layout(location=2) in vec3 b; layout(location=3) in vec3 na; layout(location=4) in vec3 nb; layout(location=5) in vec4 k; // k: kind, seed, start, stroke length
uniform mat4 M,VP; uniform vec3 uEye; uniform vec2 uRes; uniform float uW,uDraw,uHid,uPx; out float vA,vD,vHw; flat out float vK,vG; flat out vec2 vE; out vec3 vP,vLc;
void main(){
  gl_Position=vec4(2.,2.,2.,1.); vA=0.; vD=0.; vHw=1.; vG=1.; vK=k.x; vP=a; vLc=mix(a,b,q.x); vec3 en=normalize(mat3(M)*(na+nb)+vec3(0.,1e-4,0.)); vE=vec2(k.x>.5&&k.x<1.1?1.:0.,.35+.65*max(en.y,0.));
  if(uHid>0.&&(k.y>=2.||k.x>1.5)) return;                          // hidden: only the large, structural edges
  float g=clamp((uDraw-fract(k.y)*.62)/.38,0.,1.), l=distance(a,b), t=g>=1.?1.:clamp((g*k.w-k.z)/l,0.,1.); if(t<=0.) return; // the pen runs along the whole stroke
  vec3 A=(M*vec4(a,1.)).xyz, B=(M*vec4(b,1.)).xyz; if(t<1.) B=mix(A,B,t);
  vec3 mid=(A+B)*.5, v=uEye-mid; mat3 R=mat3(M);
  if(k.x<.5 && dot(R*na,v)*dot(R*nb,v)>0.) return;               // inside a smooth surface, not on its outline
  if(k.x>1.5){ vG=smoothstep(.05,.20,dot(R*na,normalize(v))); if(vG<=0.) return; } // ink fades as its surface turns away
  vP=mix(A,B,q.x); A=mix(A,uEye,.0009); B=mix(B,uEye,.0009);       // lift the ink just off the surface
  vec4 ca=VP*vec4(A,1.), cb=VP*vec4(B,1.); float n=.03; if(ca.w<n&&cb.w<n) return;
  if(ca.w<n) ca=mix(ca,cb,(n-ca.w)/(cb.w-ca.w)); else if(cb.w<n) cb=mix(cb,ca,(n-cb.w)/(ca.w-cb.w));
  vec2 pa=ca.xy/ca.w*uRes*.5, pb=cb.xy/cb.w*uRes*.5, d=pb-pa; float L=length(d); vec2 h=L>1e-3?d/L:vec2(1.,0.), nr=vec2(-h.y,h.x);
  float w=uW*(k.x<.5?1.30:k.x>1.5?.74:1.); vHw=w*.5+1.; vec4 c=mix(ca,cb,q.x); c.xy+=(nr*q.y*vHw+h*(q.x*2.-1.)*(uHid>0.?.1:w*.34*smoothstep(12.,44.,L)))/(uRes*.5)*c.w; // long strokes meet at corners and need a little overlap; the short ones of a curve would show it as beads
  vA=q.y; vD=(k.z+q.x*l*t)*uPx; gl_Position=c;
}`;
const LINE_FS = `#version 300 es
precision highp float; in float vA,vD,vHw; flat in float vK,vG; flat in vec2 vE; in vec3 vP,vLc; out vec4 o; uniform float uStudio;
uniform vec3 uInk,uInkS,uEye; uniform vec2 uFog; uniform vec4 uCut; uniform float uAlpha,uAlphaS,uDash,uDashT,uLead; ${LENS} ${BAND}
void main(){
  if(outside(vP.y)) discard;
  if(uCut.w!=0.){ vec3 P=vLc; float k=${BITE}; if(uCut.w>0.?k<uCut.w:k>-uCut.w) discard; }
  float a=clamp(vHw-.5-abs(vA)*vHw,0.,1.)*vG*(vK>1.5?.72:1.), s=uBand.y>0.&&vP.y>uBand.y-uLead?0.:solidAt(vP); if(uDash>0.){ float m=mod(vD-uDashT,uDash); a*=clamp(min(m,uDash*.55-m)+.5,0.,1.); }
  float f=smoothstep(uFog.x,uFog.y,distance(vP,uEye)); vec3 is=uInkS; float as=uAlphaS; if(uStudio>0.){ is=vE.x>.5?vec3(1.):uInkS; as*=vE.x>.5?1.3*vE.y:vK<.5?.42:vK>1.5?.95:vK>1.3?0.:.6; } o=vec4(mix(uInk,is,s),a*mix(uAlpha,as,s)*(1.-f)); if(o.a<.004) discard;
}`;
const DOT_VS = `#version 300 es
precision highp float; layout(location=0) in vec2 p; uniform mat4 M,VP; uniform float uS,uT,uIn,uLift; uniform vec3 uEye; uniform vec4 uHub[14]; out float vB; flat out float vR;
void main(){ vec4 w=M*vec4(p.x,0.,p.y,1.); float b=0.; for(int i=0;i<14;i++){ if(uHub[i].w<=0.) continue; float d=distance(p,uHub[i].xy), r=(uT-uHub[i].z)*1.35; b+=uHub[i].w*exp(-pow((d-r)/.16,2.))*exp(-max(r,0.)*.42)*step(0.,r); b+=uHub[i].w*.9*exp(-pow(d/.10,2.))*step(0.,uT-uHub[i].z); }
  float appear=clamp(uIn*2.2-length(p-uHub[0].xy)*.20,0.,1.); vB=clamp(b,0.,1.4); gl_Position=VP*w; float z=gl_Position.w; vR=uS/z*(1.+.9*min(vB,1.))*appear; gl_PointSize=max(vR,.01); if(uLift>0.){ vec4 q=VP*vec4(w.xyz+normalize(uEye-w.xyz)*uLift,1.); gl_Position.z=q.z/q.w*z; } if(appear<=0.) gl_Position=vec4(2.); }`; // lifted a touch toward the eye, so the ground it lies on never cuts a dot
const DOT_FS = `#version 300 es
precision highp float; in float vB; flat in float vR; uniform vec3 uInk; uniform float uAlpha,uLie; out vec4 o;
void main(){ vec2 c=(gl_PointCoord-.5)*2.; c.y/=uLie; float d=length(c), a=1.-smoothstep(1.-2./max(vR*sqrt(uLie),2.),1.,d); o=vec4(uInk,a*uAlpha*(.34+.66*min(vB,1.))); if(o.a<.01) discard; }`;

const FLOOR_VS = `#version 300 es
precision highp float; out vec2 u; void main(){ vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*2.; u=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
// Pen lines traced from the plant footage. Every corner carries its own path through the shot, so the lines ride on the picture and stay sharp at any size.
const TRACE_VS = `#version 300 es
precision highp float; precision highp int; layout(location=0) in vec2 q; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; layout(location=3) in vec4 b0; layout(location=4) in vec4 b1; layout(location=5) in vec2 sa; layout(location=6) in vec2 wa; layout(location=7) in vec2 sb; layout(location=8) in uint see;
uniform vec2 uRes,uBox,uMid,uTurn; uniform float uT,uW,uR,uPen,uTime; uniform int uThird; out vec2 vP; flat out vec4 vE; flat out vec4 vI; flat out vec4 vS;
vec2 path(vec4 p,vec4 d){ return (p.xy+uT*(p.zw+uT*(d.xy+uT*d.zw)))*1.36529-.5; }
void main(){ gl_Position=vec4(2.,2.,2.,1.); if(wa.x<=0.||uThird>=0&&(see&(1u<<uint(uThird)))==0u) return; float len=sa.y/16., s0=sa.x/16., s1=sb.x/16., sd=wa.y; if(s1<=s0) return;
  vec2 A=path(a0,a1), B=path(b0,b1); float order=clamp(a0.x*.8+a0.y*.45,0.,1.)*.55+sd*.45, pen=clamp(uPen*2.2-order*1.2,0.,1.), on=min(pen,clamp(uTurn.x*2.-sd,0.,1.)), off=clamp(uTurn.y*2.-sd,0.,1.); // drawn in from one end, handed over from the other
  float t0=max(off*len,s0), t1=min(on*len,s1); if(t1<=t0) return; vec2 a=mix(A,B,(t0-s0)/(s1-s0))*uBox+uMid, b=mix(A,B,(t1-s0)/(s1-s0))*uBox+uMid; vec2 e=uRes*.5+20.; if(min(a.x,b.x)>e.x||max(a.x,b.x)<-e.x||min(a.y,b.y)>e.y||max(a.y,b.y)<-e.y) return;
  float h=-1e4; if(pen<1.) h=pen*len; else if(len>150.&&sd>.42) h=mod(uTime*340.+sd*9973.,len+1500.*sd+500.); float near=clamp(h,t0,t1), g=near<=h?exp((near-h)/70.):exp((h-near)/5.); if(g<.03) g=0.;  // a point of light runs along the long lines
  float w=uW*mix(.80,1.12,wa.x)*.5, r=w+1.+g*7.*uR; vec2 d=b-a; float L=max(length(d),1e-4); d/=L; vec2 n=vec2(-d.y,d.x), p=mix(a-d*r,b+d*r,q.x)+n*q.y*r; vP=p; vE=vec4(a,b); vI=vec4(w,min(1.,wa.x*.75+.33),g*7.*uR,L); vS=vec4(t0,t1,h,g); gl_Position=vec4(p.x/uRes.x*2.,-p.y/uRes.y*2.,0.,1.); }`;
const TRACE_FS = `#version 300 es
precision highp float; in vec2 vP; flat in vec4 vE; flat in vec4 vI; flat in vec4 vS; out vec4 o;
void main(){ vec2 d=(vE.zw-vE.xy)/vI.w, p=vP-vE.xy; float t=clamp(dot(p,d),0.,vI.w), r=length(p-d*t), g=0.; if(vS.w>0.){ float s=mix(vS.x,vS.y,t/vI.w); g=s<=vS.z?exp((s-vS.z)/70.):exp((vS.z-s)/5.); } o=vec4(clamp(vI.x*(1.+.7*g)+.5-r,0.,1.)*mix(vI.y,1.,g),vI.z>0.?g*exp(-r*r/(vI.z*vI.z*.22)):0.,0.,1.); }`;
// The plant and its drawing on one screen. A sweep at the angle of the Forge mark turns one into the other.
const FLOOR_FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D T,uLines,uNext; uniform vec2 uRes,uBox,uMid,uVp,uNv; uniform vec4 uWipe,uPtr,uHall; uniform vec3 uPaper,uInk,uTint,uGo; uniform float uOut,uZ,uT,uR,uFine;
vec3 day(vec2 q){ return texture(T,uHall.x>0.?vec2(clamp((q.x-uHall.z)*uHall.w,.0006,.9994),clamp(q.y,uHall.y,1.-uHall.y)*.5):q).rgb; } vec3 night(vec2 q){ return texture(T,vec2(clamp((q.x-uHall.z)*uHall.w,.0006,.9994),clamp(q.y,uHall.y,1.-uHall.y)*.5+.5)).rgb; }
float slat(float d,float w,float aa){ if(d<=0.) return 0.; float k=fract(d/w), g=clamp(d*1.9,0.,1.); return g>=1.?1.:clamp((k<g?min(k,g-k):-min(k-g,1.-k))/aa+.5,0.,1.); }
// a plane of light that runs from the far wall to the camera: what lies behind it (off), and the light it throws
vec4 plane(vec2 q,float z,out float off){
  vec2 d=(q-uVp)*vec2(16./9.,1.); float k=max(abs(d.x)/6.1,d.y>0.?d.y/3.1:-d.y/4.7), Z=min(1./max(k,.004),46.), e=log(Z/z), w=fwidth(k)/max(k,.004), live=smoothstep(46.,30.,z)*smoothstep(.95,1.7,z); off=smoothstep(-w,w,e);
  vec2 g=abs(d.x)/6.1>=(d.y>0.?d.y/3.1:-d.y/4.7)?vec2(d.y*Z,Z):vec2(d.x*Z,Z), h=abs(fract(g*vec2(.8,.5))-.5); return vec4(vec3(.50,.72,1.)*(exp(-e*e/(w*w*2.2+1e-6))*.95+exp(-abs(e)*(e>0.?5.5:15.))*.17+smoothstep(.47,.5,max(h.x,h.y))*exp(-max(e,0.)*3.2)*step(0.,e)*.20)*live,.75*exp(-max(e,0.)*2.6)*live); }
// the digital view: the hall goes dark, every edge of it glows, and the products stay lit on the belts
vec3 digital(vec2 q,vec2 l){
  vec3 n=night(q), b=vec3(0.); for(int i=0;i<8;i++){ float a=float(i)*.7854; b+=night(q+vec2(cos(a),sin(a)*16./9.)*uFine)*.125; } const vec3 Y=vec3(.30,.59,.11); float d=max(dot(n-b,Y),0.), g=dot(b,Y), s=0., L=log2(uR); vec2 uv=gl_FragCoord.xy/uRes; for(int i=0;i<4;i++){ vec2 w=(vec2(float(i&1),float(i>>1))-.5)*uR/uRes; s+=textureLod(uLines,uv+w*4.,1.5+L).r*.34+textureLod(uLines,uv+w*13.,3.2+L).r*.72; }
  return vec3(.008,.020,.062)+g*g*g*vec3(.09,.22,.86)+d*vec3(2.2,2.8,3.6)+max(d-.010,0.)*vec3(4.1,3.4,2.4)*smoothstep(.34,.62,g)+vec3(.07,.25,.94)*s*.78+vec3(.36,.62,1.)*l.r*.80+vec3(.75,.93,1.)*l.g*.9; }
void main(){
  vec2 px=vec2(u.x,1.-u.y)*uRes; vec2 q=clamp((px-uRes*.5-uMid)/uBox+.5,.0006,.9994); vec3 real=1.-pow(1.-day(q),vec3(1.10)); vec2 l=texelFetch(uLines,ivec2(gl_FragCoord.xy),0).rg;
  float a=px.x/uRes.y+.551*px.y/uRes.y, span=uRes.x/uRes.y+.551, w=.105, aa=1.142/(uRes.y*w); // distance along the sweep, at the mark's slope
  float lay=slat(uWipe.x*(span+1.1)-a,w,aa), rl=slat(uWipe.y*(span+1.1)-a,w,aa), off;
  float dark=step(.5,uInk.r); vec3 dr=mix(uPaper,uInk,l.r*.94); dr=mix(dr,dark>0.?vec3(.86,.95,1.):vec3(.36,.60,1.),l.g*.62); vec3 mid=lay>0.&&rl<1.&&uHall.x>0.?digital(q,l):uTint; // drawn on blue, then the digital view, then the plant itself
  real*=mix(vec3(.945,.980,1.02),vec3(1.),smoothstep(.72,1.,uWipe.y)); // beside this much blue, neutral grey reads as cream until the sweep is over
  vec3 c=mix(mix(dr,mid,lay),real,rl);
  if(uHall.x>0.&&uPtr.w>0.){ // the pointer carries the digital view with it, inside a ring like the one the cameras use
    vec2 p=px-uPtr.xy; float r=length(p), R=uPtr.z, A=uPtr.w, an=atan(p.y,p.x), t=1.5*uR; c*=1.-.42*A*exp(-max(r-R,0.)/(15.*uR));
    if(r<R+1.){ vec3 v=digital(q,l); float y=p.y/R*.5+.5, k=fract(uT*.27)*1.5-.25; v+=vec3(.16,.42,1.)*exp(-abs(y-k)*46.)*.55+vec3(.05,.16,.48)*smoothstep(.16,0.,k-y)*step(y,k); v*=1.-.30*smoothstep(.55,1.,r/R); c=mix(c,v,A*clamp(R-r+.5,0.,1.)); }
    float ring=clamp(t-abs(r-R)+.5,0.,1.), arc=step(fract(an/3.14159265+uT*.05),.66)*clamp(.8*uR-abs(r-R*1.085)+.5,0.,1.), tick=step(abs(fract(an/1.5707963+.5)-.5)*r,2.2*uR/1.5707963)*step(R*1.03,r)*step(r,R*1.14);
    c=mix(c,uTint,A*max(arc*.9,tick)); c=mix(c,vec3(.93,.98,1.),A*ring); c+=vec3(.12,.32,1.)*A*exp(-abs(r-R)/(6.*uR))*.45*step(r,R); }
  if(uHall.x>0.&&uZ<46.){ vec4 L=plane(q,uZ,off); c=mix(c,night(q)*(1.+L.w),off)+L.rgb; } // the lights go out and every product is lit
  if(uGo.x<46.){ vec4 L=plane(q,uGo.x,off); vec2 v=uRes*.5+uMid+(uVp-.5)*uBox; c=mix(c,texture(uNext,(px-v)/uGo.yz+uNv).rgb*(1.+L.w*.45),off)+L.rgb; } // then they come on in the plant you can walk through
  o=vec4(mix(c,uPaper,uOut),1.);
}`;

// Clears the drawing away from wherever the page has words.
const VEIL_FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform vec4 uArea,uSoft; uniform vec3 uPaper; uniform float uK;
void main(){ vec2 p=vec2(u.x,1.-u.y); vec4 d=vec4(uArea.x-p.x,uArea.y-p.y,p.x-uArea.z,p.y-uArea.w)/uSoft; vec4 s=smoothstep(0.,1.,d); o=vec4(uPaper,uK*(1.-(1.-s.x)*(1.-s.y)*(1.-s.z)*(1.-s.w))); }`;

/* ---------- renderer ---------- */
// How long the graphics chip really takes for a frame, where the browser is willing to say.
class Meter {
  constructor(gl) { this.gl = gl; this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.wait = []; this.ms = 0; }
  start() { if (!this.x || this.on || this.wait.length > 4) return; this.on = this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.on); }
  stop() { const { gl, x } = this; this.fresh = false; if (this.on) { gl.endQuery(x.TIME_ELAPSED_EXT); this.wait.push(this.on); this.on = null; } while (this.wait.length && gl.getQueryParameter(this.wait[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.wait.shift(); if (!gl.getParameter(x.GPU_DISJOINT_EXT)) { this.ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.fresh = true; } gl.deleteQuery(q); } }
}
const middle = (p) => { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < p.e.length; i += 16) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], p.e[i + j]); hi[j] = Math.max(hi[j], p.e[i + j]); } return p.e.length ? lerp3(lo, hi, .5) : [0, 0, 0]; };
export class Drafter {
  constructor(canvas, aa = true) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: aa, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2'); this.canvas = canvas; this.w = this.h = this.W = this.H = this.full = this.ratio = this.q = 1; this.meter = new Meter(gl);
    const prog = (v, f, keep) => { const p = gl.createProgram(); if (keep) gl.transformFeedbackVaryings(p, [keep], gl.SEPARATE_ATTRIBS); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; };
    this.face = prog(FACE_VS, FACE_FS); this.line = prog(LINE_VS, LINE_FS); this.dot = prog(DOT_VS, DOT_FS); this.floor = prog(FLOOR_VS, FLOOR_FS); this.pen = prog(TRACE_VS, TRACE_FS); this.mist = prog(FLOOR_VS, VEIL_FS);
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.pal = new Float32Array(27); this.ground = prog(FACE_VS, GROUND_FS); this.depth = prog(DEPTH_VS, DEPTH_FS); this.partly = prog(PARTLY_VS, PARTLY_FS); this.paper = prog(PAPER_VS, PAPER_FS); if (FINE) { this.soft = prog(FACE_VS, SOFT_FS); this.melt = prog(FLOOR_VS, MELT_FS); } else { this.probe = prog(PROBE_VS, DEPTH_FS, 'oA'); this.floormap = prog(FLOOR_VS, FLOORMAP_FS); this.floorkey = prog(FLOOR_VS, FLOORKEY_FS); this.mirror = prog(FACE_VS, MIRROR_FS); this.smooth = prog(FLOOR_VS, SMOOTH_FS); gl.vertexAttrib1f(3, 1); } this.makeLights(); this.band = [0, 0, 1, 1];
    const T = [], S = 60; T.push(-S, 0, -S, 0, 1, 0, 0, -S, 0, S, 0, 1, 0, 0, S, 0, S, 0, 1, 0, 0, -S, 0, -S, 0, 1, 0, 0, S, 0, S, 0, 1, 0, 0, S, 0, -S, 0, 1, 0, 0); this.floorG = this.upload({ f: T, e: [] });
  }
  makeLights() {
    const gl = this.gl, depth = (target, size, layers) => { const t = gl.createTexture(); gl.bindTexture(target, t); layers ? gl.texStorage3D(target, 1, gl.DEPTH_COMPONENT16, size, size, layers) : gl.texStorage2D(target, 1, gl.DEPTH_COMPONENT24, size, size); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(target, k, v); return t; };
    const small = Math.min(innerWidth, innerHeight) < 600, A = small ? 512 : 1024, K = small ? 1024 : 2048; this.L = { skyS: A, keyS: K, sky: depth(gl.TEXTURE_2D_ARRAY, A, AO), key: depth(gl.TEXTURE_2D, K), fb: gl.createFramebuffer(), step: 0, fresh: true, dirs: new Float32Array(AO * 3), mats: new Float32Array(AO * 16), keyM: new Float32Array(16), sun: unit([.42, .80, .50]) };
    if (!FINE) this.F = { size: 384, tex: [], fb: [] }; if (!FINE) for (let i = 0; i < 3; i++) { const t = gl.createTexture(), f = gl.createFramebuffer(), Z = i < 2 ? 384 : 1024; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, Z, Z); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); this.F.tex.push(t); this.F.fb.push(f); } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.L.blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.L.blank); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16UI, 1, 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.bindTexture(gl.TEXTURE_2D, null);
    for (let i = 0; i < AO; i++) { const u = (i + .5) / AO, y = Math.sqrt(1 - u * .93), r = Math.sqrt(1 - y * y), a = i * 2.39996 + .4; this.L.dirs.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); }
  }
  // two half-size buffers: the light as first measured, then smoothed
  buffers() {
    const gl = this.gl, k = this.full >= 1.4 ? .5 : 1, W = Math.ceil(this.canvas.width * k), H = Math.ceil(this.canvas.height * k); if (this.B?.fw === W && this.B.fh === H) { this.B.W = Math.ceil(this.W * k); this.B.H = Math.ceil(this.H * k); return this.B; }
    if (this.B) { for (const t of this.B.tex) gl.deleteTexture(t); for (const f of this.B.fb) gl.deleteFramebuffer(f); gl.deleteRenderbuffer(this.B.z); }
    const B = this.B = { fw: W, fh: H, W: Math.ceil(this.W * k), H: Math.ceil(this.H * k), k, tex: [], fb: [], z: gl.createRenderbuffer() }; gl.bindRenderbuffer(gl.RENDERBUFFER, B.z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
    for (let i = 0; i < 2; i++) { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16UI, W, H); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (!i) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, B.z); B.tex.push(t); B.fb.push(f); }
    gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); return B;
  }
  glowing(items, st) { // measure the soft light over everything in view, then melt the pattern away
    const gl = this.gl, v = this.v, B = this.buffers(), S = this.soft.u, [x0, y0, x1, y1] = this.band, none = [0, 0, 0, 0]; gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb[0]); gl.viewport(0, 0, B.W, B.H); gl.scissor(0, Math.floor(y0 * B.H), B.W, Math.ceil((y1 - y0) * B.H) + 1); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearBufferuiv(gl.COLOR, 0, [65535, 65535, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    this.common(this.soft); this.lamps(this.soft); gl.uniform1f(S.uSoft, st.soft || .085);
    for (const i of items) if (i.faces !== false) { gl.uniform2f(S.uSolid, v.solid, i.solid ?? v.solidAll ?? 0); gl.uniform4fv(S.uCut, i.cut || none); gl.uniformMatrix4fv(S.M, false, i.m); gl.bindVertexArray(i.g.vf); gl.drawArrays(gl.TRIANGLES, 0, i.g.nf); }
    if (st.floor) { gl.uniform2f(S.uSolid, -1, 0); gl.uniform4fv(S.uCut, none); gl.uniformMatrix4fv(S.M, false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, st.at[0], 0, st.at[2], 1]); gl.bindVertexArray(this.floorG.vf); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb[1]); gl.useProgram(this.melt.p); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, B.tex[0]); gl.uniform1i(this.melt.u.uG, 3); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty ||= gl.createVertexArray()); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D, B.tex[1]); gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); this.reclip(); gl.bindVertexArray(null);
  }
  // depth seen from the key light every frame, and from a quarter of the sky directions in turn
  light(items, c, R, floor) {
    const gl = this.gl, L = this.L, solid = items.filter((i) => i.faces !== false && i.shadow !== false), pass = this.casters(solid), k = this.lookFrom(L.sun, c, R); L.keyM.set(k); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, L.key, 0); pass(k, L.keyS); L.texel = 1 / L.keyS;
    const n = L.fresh ? AO : FINE ? 4 : floor ? 1 : 0; for (let j = 0; j < n; j++) this.skyward(L.step++ % AO, c, R, pass); if (n) L.fresh = !!this.still;
    if (floor && !FINE) { // the light on the floor, kept in two small maps: open sky every other frame, the key shadow every frame
      const F = this.F, S = this.smooth, turn = this.turn = (this.turn || 0) + 1, quad = (fb, P, Z) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, Z, Z); gl.useProgram(P.p); }; gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty ||= gl.createVertexArray());
      if (F.at && (turn & 1) && Math.abs(F.at[0] - c[0]) + Math.abs(F.at[1] - c[2]) + Math.abs(F.at[2] - R) < 1e-4) { /* still good */ } else { F.at = [c[0], c[2], R]; const P = this.floormap; quad(F.fb[0], P, 384); this.lamps(P); gl.uniform3fv(P.u.uFloorAt, F.at); gl.uniform1f(P.u.uSize, 384); gl.uniform1f(P.u.uSoft, .20); gl.drawArrays(gl.TRIANGLES, 0, 3); quad(F.fb[1], S, 384); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, F.tex[0]); gl.uniform1i(S.u.uT, 3); gl.uniform1f(S.u.uSize, 384); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0); }
      const K = this.floorkey; quad(F.fb[2], K, 1024); this.lamps(K); gl.uniform3fv(K.u.uFloorAt, F.at); gl.uniform1f(K.u.uSize, 1024); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    }
    this.settle();
  }
  lookFrom(d, c, R) { return mm([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / (2 * R), 0, 0, 0, -1, 1], lookAt(add(c, d, 2 * R), c, Math.abs(d[1]) > .97 ? [1, 0, 0] : [0, 1, 0])); }
  casters(list) { const gl = this.gl, U = this.depth.u; gl.useProgram(this.depth.p); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.bindFramebuffer(gl.FRAMEBUFFER, this.L.fb); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); return (m, S) => { gl.viewport(0, 0, S, S); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(U.VP, false, m); let some = false; for (const i of list) { if (i.band) { some = true; continue; } gl.uniformMatrix4fv(U.M, false, i.m); gl.bindVertexArray(i.g.vf); gl.drawArrays(gl.TRIANGLES, 0, i.g.nf); }
    if (some) { const Q = this.partly; gl.useProgram(Q.p); gl.uniformMatrix4fv(Q.u.VP, false, m); for (const i of list) if (i.band) { gl.uniform2fv(Q.u.uBand, i.band); gl.uniformMatrix4fv(Q.u.M, false, i.m); gl.bindVertexArray(i.g.vf); gl.drawArrays(gl.TRIANGLES, 0, i.g.nf); } gl.useProgram(this.depth.p); } }; }
  skyward(i, c, R, pass) { const gl = this.gl, L = this.L, m = this.lookFrom([L.dirs[i * 3], L.dirs[i * 3 + 1], L.dirs[i * 3 + 2]], c, R); L.mats.set(m, i * 16); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, L.sky, 0, i); pass(m, L.skyS); }
  settle() { const gl = this.gl; gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.SCISSOR_TEST); gl.viewport(0, 0, this.W, this.H); gl.bindVertexArray(null); }
  // Measure the soft light once for things that stand together, and store it at every corner.
  bake(items, c, R, soft = .10, rounds = 3, round = false) {
    if (FINE) return; const gl = this.gl, L = this.L, P = this.probe, day = [L.dirs, L.mats], n = AO * rounds; this.v = { studio: true }; const wells = new Map(); for (const { g } of items) if (!wells.has(g)) { const b = [0, 1].map(() => { const x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.nf).fill(1), gl.DYNAMIC_COPY); return x; }), v = b.map((x) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, g.bf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0); return a; }); wells.set(g, { b, v }); }
    for (let r = 0; r < rounds; r++) {
      L.dirs = new Float32Array(AO * 3); L.mats = new Float32Array(AO * 16); for (let i = 0; i < AO; i++) { const u = (i * rounds + r + .5) / n, y = round ? 1 - 2 * u : Math.sqrt(1 - u * .95), h = Math.sqrt(1 - y * y), a = (i * rounds + r) * 2.39996; L.dirs.set([Math.cos(a) * h, y, Math.sin(a) * h], i * 3); }
      gl.bindVertexArray(null); const pass = this.casters(items); for (let i = 0; i < AO; i++) this.skyward(i, c, R, pass); this.settle(); gl.useProgram(P.p); this.lamps(P); gl.uniform1f(P.u.uSoft, soft); gl.uniform1f(P.u.uShare, 1 / (r + 1)); gl.enable(gl.RASTERIZER_DISCARD); gl.bindBuffer(gl.ARRAY_BUFFER, null);
      const seen = new Set(); for (const { g, m } of items) { if (seen.has(g)) continue; seen.add(g); const w = wells.get(g); gl.uniformMatrix4fv(P.u.M, false, m); gl.bindVertexArray(w.v[r & 1]); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, w.b[1 - (r & 1)]); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, g.nf); gl.endTransformFeedback(); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); } gl.disable(gl.RASTERIZER_DISCARD);
    }
    for (const [g, w] of wells) { const last = rounds & 1; gl.bindVertexArray(g.vf); gl.bindBuffer(gl.ARRAY_BUFFER, w.b[last]); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); w.v.forEach((v) => gl.deleteVertexArray(v)); gl.deleteBuffer(w.b[1 - last]); }
    gl.bindBuffer(gl.ARRAY_BUFFER, null); [L.dirs, L.mats] = day; L.fresh = true;
  }
  lamps(pr) { const gl = this.gl, L = this.L, u = pr.u; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, L.sky); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, L.key); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.B?.tex[1] || L.blank); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uSky, 1); gl.uniform1i(u.uKey, 2); gl.uniformMatrix4fv(u.uSkyM, false, L.mats); gl.uniformMatrix4fv(u.uKeyM, false, L.keyM); gl.uniform3fv(u.uSkyD, L.dirs); gl.uniform3fv(u.uSun, L.sun); gl.uniform1f(u.uTexel, L.texel || 1 / 2048); gl.uniform1f(u.uLamps, this.v.studio ? 1 : 0); if (u.uBounce) gl.uniform3fv(u.uBounce, this.v.paper.map((c) => c ** 2.2)); if (u.uLB) { gl.uniform1i(u.uLB, 3); gl.uniform1f(u.uLK, this.B?.k || .5); } if (u.uCast) gl.uniform1f(u.uCast, this.v.studio?.cast === false ? 0 : 1); if (u.uFloor) { gl.uniform1i(u.uFloor, 4); gl.uniform1i(u.uFloorKey, 5); gl.uniform3fv(u.uFloorAt, this.F.at || [0, 0, 1]); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.F.tex[1]); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.F.tex[2]); gl.activeTexture(gl.TEXTURE0); } }
  upload(part) {
    const gl = this.gl, g = { nf: part.f.length / 7, ne: part.e.length / 16, c: middle(part) }, buf = (d) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return b; };
    g.vf = gl.createVertexArray(); gl.bindVertexArray(g.vf); g.bf = buf(part.f); [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 28, o); });
    g.ve = gl.createVertexArray(); gl.bindVertexArray(g.ve); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    g.be = buf(part.e); [[1, 3, 0], [2, 3, 12], [3, 3, 24], [4, 3, 36], [5, 4, 48]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 64, o); gl.vertexAttribDivisor(l, 1); });
    gl.bindVertexArray(null); return g;
  }
  uploadDots(xy) { const gl = this.gl, g = { n: xy.length / 2, v: gl.createVertexArray() }; gl.bindVertexArray(g.v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(xy), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return g; }
  // The canvas always holds the screen's own pixels. Under load the picture is drawn into a corner of it and enlarged, which costs nothing to switch.
  size(w, h, full, px) { this.w = w; this.h = h; this.full = full; const W = px ? px[0] : Math.round(w * full), H = px ? px[1] : Math.round(h * full); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; } this.quality(this.q || 1); }
  quality(q) { q = Math.min(1, Math.max(.4, Math.round(q * 40) / 40)); this.q = q; this.ratio = this.full * q; this.W = Math.round(this.canvas.width * q); this.H = Math.round(this.canvas.height * q); const t = q === 1 ? '' : `scale(${this.canvas.width / this.W},${this.canvas.height / this.H})`; if (this.canvas.style.transform !== t) this.canvas.style.transform = t; }
  // v: { eye, target, up, fov, shift:[x,y], paper, lift, ink, inkSolid, alpha, alphaSolid, hidden, fog, lens, solid, solidAll, width, draw, shadow, time, pal }
  clip(y0, y1) { const H = this.H, k = this.ratio, a = Math.max(0, Math.floor(y0 * k)), b = Math.min(H, Math.ceil(y1 * k)); this.cut = [0, H - b, this.W, Math.max(0, b - a)]; this.band = [0, 1 - b / H, 1, 1 - a / H]; this.win = null; this.reclip(); }
  reclip() { const gl = this.gl; gl.enable(gl.SCISSOR_TEST); const c = this.win || this.cut; if (c) gl.scissor(...c); else gl.scissor(0, 0, this.W, this.H); }
  // Nothing is drawn behind the words: the picture is cut to the free part of the layout, and its edges melt into the paper.
  window(area, soft) { const W = this.W, H = this.H, c = this.cut || [0, 0, W, H], a = this.free = [area[0] < .03 ? 0 : area[0], area[1] < .03 ? 0 : area[1], area[2] > .97 ? 1 : area[2], area[3] > .9 ? 1 : area[3]], x0 = a[0] && Math.max(0, a[0] - soft[0]), y0 = a[1] && Math.max(0, a[1] - soft[1]), x1 = a[2] < 1 ? Math.min(1, a[2] + soft[2]) : 1, y1 = a[3] < 1 ? Math.min(1, a[3] + soft[3]) : 1; this.edge = [x0, y0, x1, y1]; const l = Math.round(x0 * W), r = Math.round(x1 * W), b = Math.max(c[1], Math.round((1 - y1) * H)), t = Math.min(c[1] + c[3], Math.round((1 - y0) * H)); this.win = [l, b, Math.max(0, r - l), Math.max(0, t - b)]; this.reclip(); }
  begin(v) {
    const gl = this.gl; this.v = v; this.win = null; this.reclip(); gl.viewport(0, 0, this.W, this.H); gl.clearColor(...v.paper, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const P = perspective(v.fov, this.w / this.h, .06, 90); P[8] -= (v.shift?.[0] || 0); P[9] -= (v.shift?.[1] || 0); this.VP = mm(P, lookAt(v.eye, v.target, v.up));
    this.pal.set(v.pal.flat());
  }
  project(p) { const m = this.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w <= .05) return null; return [(at(m, p)[0] / w * .5 + .5) * this.w, (.5 - at(m, p)[1] / w * .5) * this.h, w]; }
  scale(i) { const p = at(i.m, i.g.c), e = this.v.eye; return this.H / (2 * Math.tan(this.v.fov / 2) * Math.max(.5, Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]))); }
  common(pr) { const gl = this.gl, u = pr.u, v = this.v; gl.useProgram(pr.p); gl.uniformMatrix4fv(u.VP, false, this.VP); gl.uniform3fv(u.uEye, v.eye); gl.uniform2fv(u.uFog, v.fog); gl.uniform4fv(u.uLens, v.lens); gl.uniform2f(u.uSolid, v.solid, v.solidAll || 0); gl.uniform4fv(u.uPlane, v.plane || [0, 0, 0, 0]); if (u.uPush) gl.uniform1f(u.uPush, (.6 + v.width * this.ratio * .5) * 2 * Math.tan(v.fov / 2) / this.H); if (u.uScan) { gl.uniform3fv(u.uScan, v.scan || v.ink); gl.uniform1f(u.uR, this.ratio); } }
  // items: { g, m, cut, solid, alpha, hidden, draw, faces, shadow, fade, band: [from, to] in height for the faces, wire: the same for the lines }
  draw(items) {
    const gl = this.gl, v = this.v, F = this.face.u, L = this.line.u; items = items.filter((i) => i && i.g);
    const st = v.studio; if (st) { this.light(items, st.at, st.r, st.floor); if (FINE) this.glowing(items, st); }
    const setup = () => { this.common(this.face); this.lamps(this.face); gl.uniform3fv(F.uPaper, v.paper); gl.uniform3fv(F.uLift, v.lift); gl.uniform3fv(F.uPal, this.pal); gl.uniform3fv(F.uTone, this.pal.map((c) => c ** 2.2)); gl.uniform1f(F.uFade, 0); gl.uniform1f(F.uMirror, 0); gl.uniform1f(F.uPhase, 0); gl.uniform1f(F.uGloss, v.gloss || .97); }; setup();
    if (st && st.floor) { // reflections first, then the floor over them, then a clean depth buffer for the machines themselves
      const eye = v.eye, VP = this.VP; this.VP = mm(VP, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); v.eye = [eye[0], -eye[1], eye[2]]; const A = FINE ? this.face : this.mirror, U = A.u; if (FINE) { setup(); gl.uniform1f(F.uMirror, 1); gl.uniform4f(F.uFlat, 0, 0, 0, 0); } else { this.common(A); gl.uniform3fv(U.uTone, this.pal.map((c) => c ** 2.2)); gl.uniform3fv(U.uSun, this.L.sun); } gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      for (const i of items) if (i.faces !== false && i.shadow !== false) { gl.uniform2f(U.uSolid, v.solid, i.solid ?? v.solidAll ?? 0); if (FINE) gl.uniform4fv(U.uCut, i.cut || [0, 0, 0, 0]); gl.uniform2fv(U.uBand, i.band || WHOLE); gl.uniformMatrix4fv(U.M, false, i.m); gl.bindVertexArray(i.g.vf); gl.drawArrays(gl.TRIANGLES, 0, i.g.nf); }
      this.VP = VP; v.eye = eye; const G = this.ground.u; this.common(this.ground); this.lamps(this.ground); gl.uniform3fv(G.uPaper, v.paper); gl.uniform3fv(G.uShade, st.shade); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.uniformMatrix4fv(G.M, false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, st.at[0], 0, st.at[2], 1]); gl.bindVertexArray(this.floorG.vf); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); setup();
    } else if (v.shadow) { // flat drafting shadow on the floor
      const S = [1, 0, 0, 0, -.44, 0, -.36, 0, 0, 0, 1, 0, 0, .001, 0, 1]; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.uniform4f(F.uFlat, ...v.shadow, 1); gl.uniform4f(F.uCut, 0, 0, 0, 0);
      for (const i of items) if (i.shadow !== false && i.faces !== false) { gl.uniformMatrix4fv(F.M, false, mm(S, i.m)); gl.bindVertexArray(i.g.vf); gl.drawArrays(gl.TRIANGLES, 0, i.g.nf); }
      gl.enable(gl.DEPTH_TEST);
    }
    const faces = (list, phase = 0) => {
      gl.useProgram(this.face.p); gl.uniform1f(F.uPhase, phase); gl.uniform4f(F.uFlat, 0, 0, 0, 0); gl.disable(gl.BLEND); gl.depthMask(phase !== 2); gl.depthFunc(gl.LEQUAL);  // the finished pass only colors what the paper pass already settled
      for (const i of list) if (i.faces !== false) { gl.uniform2f(F.uSolid, v.solid, i.solid ?? v.solidAll ?? 0); gl.uniform4fv(F.uCut, i.cut || [0, 0, 0, 0]); gl.uniform2fv(F.uBand, i.band || WHOLE); gl.uniform1f(F.uFade, i.fade || 0); gl.uniformMatrix4fv(F.M, false, i.m); gl.bindVertexArray(i.g.vf); gl.drawArrays(gl.TRIANGLES, 0, i.g.nf); }
      gl.enable(gl.BLEND); gl.depthMask(false);
    };
    const whole = items.filter((i) => i.solid >= .5), drawn = items.filter((i) => !(i.solid >= .5)); 
    { // paper
      const A = this.paper.u; this.common(this.paper); gl.uniform3fv(A.uPaper, v.paper); gl.uniform3fv(A.uLift, v.lift); gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); 
      for (const i of drawn) if (i.faces !== false && !i.cut) { gl.uniform2f(A.uSolid, v.solid, i.solid ?? v.solidAll ?? 0); gl.uniform1f(A.uFade, i.fade || 0); gl.uniformMatrix4fv(A.M, false, i.m); gl.bindVertexArray(i.g.vf); gl.drawArrays(gl.TRIANGLES, 0, i.g.nf); }
      gl.enable(gl.BLEND); gl.depthMask(false);
    }
    faces(drawn.filter((i) => i.cut), 1); // finished parts go on after the hidden lines, so nothing shows through them
    this.common(this.line); gl.uniform2f(L.uRes, this.W, this.H); gl.uniform3fv(L.uInk, v.ink); gl.uniform3fv(L.uInkS, v.inkSolid || v.ink); gl.uniform1f(L.uStudio, st ? 1 : 0);
    const pass = (hidden) => {
      gl.depthFunc(hidden ? gl.GREATER : gl.LEQUAL); gl.uniform1f(L.uW, v.width * this.ratio * (hidden ? .85 : 1)); gl.uniform1f(L.uDash, hidden ? 8 * this.ratio : 0); gl.uniform1f(L.uDashT, 0); gl.uniform1f(L.uHid, hidden ? 1 : 0);
      for (const i of items) { const k = (i.alpha ?? 1) * (1 - (i.fade || 0)), h = i.hidden ?? 1; if (k <= 0 || hidden && h <= 0) continue; gl.uniform2f(L.uSolid, v.solid, i.solid ?? v.solidAll ?? 0); gl.uniform1f(L.uAlpha, hidden ? v.hidden * k * h : v.alpha * k); gl.uniform1f(L.uAlphaS, hidden ? 0 : (v.alphaSolid ?? .4) * k); gl.uniform1f(L.uDraw, i.draw ?? v.draw ?? 1); if (hidden || i.dash) gl.uniform1f(L.uPx, this.scale(i)); gl.uniform4fv(L.uCut, i.cut || [0, 0, 0, 0]); gl.uniform2fv(L.uBand, i.wire || i.band || WHOLE); gl.uniform1f(L.uLead, i.lead || 0); if (i.dash && !hidden) { gl.uniform1f(L.uDash, i.dash * this.ratio); gl.uniform1f(L.uDashT, (i.dashT || 0) * this.ratio); } gl.uniformMatrix4fv(L.M, false, i.m); gl.bindVertexArray(i.g.ve); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, i.g.ne); if (i.dash && !hidden) gl.uniform1f(L.uDash, 0); }
    };
    if (v.hidden > 0) pass(true); const live = v.solid > 0 || v.plane ? drawn : drawn.filter((i) => i.solid > 0); if (live.length || whole.length) { if (live.length) faces(live, 2); faces(whole); gl.useProgram(this.line.p); } pass(false); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  // lines seen through everything: resin, scan beams, coolant
  xray(items, ink, width = 1.6) {
    const gl = this.gl, L = this.line.u, v = this.v; this.common(this.line); gl.uniform2f(L.uRes, this.W, this.H); gl.uniform3fv(L.uInk, ink); gl.uniform3fv(L.uInkS, ink); gl.uniform1f(L.uW, width * this.ratio); gl.uniform2f(L.uSolid, 0, 0); gl.uniform4f(L.uPlane, 0, 0, 0, 0); gl.uniform1f(L.uStudio, 0); gl.uniform1f(L.uHid, 0); gl.enable(gl.BLEND); gl.depthMask(false);
    for (const i of items) { if (!i || i.alpha <= 0) continue; if (i.dash) gl.uniform1f(L.uPx, this.scale(i)); i.depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST); gl.uniform1f(L.uDash, (i.dash || 0) * this.ratio); gl.uniform1f(L.uDashT, (i.dashT || 0) * this.ratio); gl.uniform1f(L.uAlpha, i.alpha ?? 1); gl.uniform1f(L.uAlphaS, i.alpha ?? 1); gl.uniform1f(L.uDraw, i.draw ?? 1); gl.uniform4fv(L.uCut, i.cut || [0, 0, 0, 0]); gl.uniform2fv(L.uBand, i.wire || i.band || WHOLE); gl.uniform1f(L.uLead, i.lead || 0); gl.uniformMatrix4fv(L.M, false, i.m); gl.bindVertexArray(i.g.ve); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, i.g.ne); }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  // translucent sheets of light
  glow(items) {
    const gl = this.gl, F = this.face.u; this.common(this.face); this.lamps(this.face); gl.uniform1f(F.uPhase, 0); gl.uniform1f(F.uMirror, 0); gl.enable(gl.BLEND); gl.depthMask(false); gl.uniform4f(F.uCut, 0, 0, 0, 0); gl.uniform1f(F.uFade, 0);
    for (const i of items) { if (!i || i.alpha <= 0) continue; gl.blendFuncSeparate(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA, gl.ONE, gl.ONE); gl.blendColor(0, 0, 0, i.alpha); i.through ? gl.disable(gl.DEPTH_TEST) : gl.enable(gl.DEPTH_TEST); gl.uniform4f(F.uFlat, ...i.color, 1); gl.uniformMatrix4fv(F.M, false, i.m); gl.bindVertexArray(i.g.vf); gl.drawArrays(gl.TRIANGLES, 0, i.g.nf); }
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform4f(F.uFlat, 0, 0, 0, 0); gl.bindVertexArray(null);
  }
  veil(area, soft, paper) { // only the soft strips along the open sides
    const gl = this.gl, V = this.mist.u, [ax, ay, bx, by] = this.free, [x0, y0, x1, y1] = this.edge, W = this.W, H = this.H, w = this.win; gl.useProgram(this.mist.p); gl.uniform4f(V.uArea, ax || -9, ay || -9, bx < 1 ? bx : 9, by < 1 ? by : 9); gl.uniform4fv(V.uSoft, soft); gl.uniform3fv(V.uPaper, paper); gl.uniform1f(V.uK, 1);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.bindVertexArray(this.empty ||= gl.createVertexArray());
    for (const [l, t, r, b] of [ax && [x0, y0, ax, y1], bx < 1 && [bx, y0, x1, y1], ay && [ax, y0, bx, ay], by < 1 && [ax, by, bx, y1]].filter(Boolean)) { const X = Math.round(l * W), Y = Math.max(w[1], Math.round((1 - b) * H)), R = Math.round(r * W), T = Math.min(w[1] + w[3], Math.round((1 - t) * H)); if (R > X && T > Y) { gl.scissor(X, Y, R - X, T - Y); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
    this.reclip(); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  }
  wash(paper, k) { const gl = this.gl, V = this.mist.u; if (k <= 0) return; gl.useProgram(this.mist.p); gl.uniform4f(V.uArea, 9, 9, 10, 10); gl.uniform4f(V.uSoft, .1, .1, .1, .1); gl.uniform3fv(V.uPaper, paper); gl.uniform1f(V.uK, k); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.bindVertexArray(this.empty ||= gl.createVertexArray()); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
  // Traced lines: 'AFS1', frames, drawings, then for each drawing its kind, corners, first and last frame, key frame.
  traces(bytes) {
    const gl = this.gl, v = new DataView(bytes), keys = [], n = v.getInt32(8, true); let at = 12 + n * 20; const quad = this.quad, attr = (l, s, t, norm, st, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, t, norm, st, o); gl.vertexAttribDivisor(l, 1); };
    for (let i = 0; i < n; i++) {
      const [moving, m, a, b, key] = [0, 1, 2, 3, 4].map((j) => v.getInt32(12 + i * 20 + j * 4, true)), st = moving ? 24 : 16, g = { moving, n: m - 1, a, b, key, v: gl.createVertexArray() }; gl.bindVertexArray(g.v); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(bytes, at, m * st), gl.STATIC_DRAW); at += m * st; const s = moving ? 16 : 4;
      attr(1, moving ? 4 : 2, gl.SHORT, true, st, 0); attr(3, moving ? 4 : 2, gl.SHORT, true, st, st); if (moving) { attr(2, 4, gl.SHORT, true, st, 8); attr(4, 4, gl.SHORT, true, st, st + 8); } else { gl.enableVertexAttribArray(8); gl.vertexAttribIPointer(8, 1, gl.UNSIGNED_INT, st, 12); gl.vertexAttribDivisor(8, 1); } attr(5, 2, gl.UNSIGNED_SHORT, false, st, s); attr(6, 2, gl.UNSIGNED_BYTE, true, st, s + 4); attr(7, 2, gl.UNSIGNED_SHORT, false, st, st + s); keys.push(g);
    }
    gl.bindVertexArray(null); return { keys, frames: v.getInt32(4, true) };
  }
  sheet() { // where the lines are gathered: strength in one channel, light in the other
    const gl = this.gl, W = this.canvas.width, H = this.canvas.height; if (this.S?.W === W && this.S.H === H) return this.S; if (this.S) { gl.deleteTexture(this.S.t); gl.deleteFramebuffer(this.S.f); }
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 7, gl.RG8, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); return this.S = { W, H, t, f };
  }
  trace(set, f, box, mid, pen, time, width, glow) {
    const gl = this.gl, S = this.sheet(), P = this.pen.u; gl.bindFramebuffer(gl.FRAMEBUFFER, S.f); gl.viewport(0, 0, this.W, this.H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (set && pen > 0) {
      gl.useProgram(this.pen.p); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform2f(P.uRes, this.W, this.H); gl.uniform2f(P.uBox, ...box); gl.uniform2f(P.uMid, ...mid); gl.uniform1f(P.uW, width * this.ratio); gl.uniform1f(P.uR, this.ratio); gl.uniform1f(P.uPen, pen); gl.uniform1f(P.uTime, time); gl.vertexAttrib4f(2, 0, 0, 0, 0); gl.vertexAttrib4f(4, 0, 0, 0, 0); gl.vertexAttribI4ui(8, 0, 0, 0, 0);
      set.keys.forEach((k, i) => { if (f < k.a || f > k.b) return; const p = set.keys[i - 1], n = set.keys[i + 1]; gl.uniform1f(P.uT, k.moving ? (f - k.key) / Math.max(1, k.b - k.a) : 0); gl.uniform1i(P.uThird, k.moving ? -1 : Math.min(31, Math.floor(f / 3))); gl.uniform2f(P.uTurn, k.moving && p?.moving ? clamp((f - k.a) / (p.b - k.a)) : 1, k.moving && n?.moving ? clamp((f - n.a) / (k.b - n.a)) : 0); gl.bindVertexArray(k.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, k.n); });
      gl.blendEquation(gl.FUNC_ADD); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, S.t); if (glow) gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0); // the smaller copies are the glow around the lines
  }
  // footage: a video (or its first frame as a still) with its traced lines on top
  film(src, o) {
    const gl = this.gl, F = this.floor.u, t = (src.tex ||= gl.createTexture()), el = src.el, still = el.readyState === undefined; gl.viewport(0, 0, this.W, this.H);
    if (still ? el.complete && el.naturalWidth && !src.done : src.last !== el || (src.clocked ? src.fresh || Math.abs(el.currentTime - src.at) > .08 : el.currentTime !== src.at)) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el); if (!src.done) for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); src.f = still ? src.f || 0 : src.where(src.fresh ? src.time : el.currentTime); src.at = el.currentTime; src.last = el; src.fresh = false; src.done = src.ready = true; }
    gl.clearColor(...o.paper, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!src.ready) return false;
    const s = Math.max(this.W / 16, this.H / 9) * (o.zoom || 1), box = [16 * s, 9 * s], slack = (v, b, w) => clamp(v, (w - b) / 2, (b - w) / 2), mid = [slack((.5 - (o.at?.[0] ?? .5)) * box[0], box[0], this.W), slack((.5 - (o.at?.[1] ?? .5)) * box[1], box[1], this.H)], p = o.ptr || [0, 0, 1, 0], tall = el.videoHeight || el.naturalHeight, two = tall > (el.videoWidth || el.naturalWidth), slim = two && (el.videoWidth || el.naturalWidth) < tall / 2; this.trace(src.lines, src.f, box, mid, o.real >= 1 && !p[3] ? 0 : o.pen ?? 1, o.time || 0, o.width || 1.15, p[3] > 0 || o.lay > 0 && o.real < 1);
    gl.useProgram(this.floor.p); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(F.T, 0); gl.uniform1i(F.uLines, 1); gl.uniform2f(F.uRes, this.W, this.H); gl.uniform2f(F.uBox, ...box); gl.uniform2f(F.uMid, ...mid); gl.uniform4f(F.uWipe, o.lay, o.real, 0, 0); gl.uniform4f(F.uPtr, p[0] * this.ratio, p[1] * this.ratio, p[2] * this.ratio, p[3]); gl.uniform3fv(F.uPaper, o.paper); gl.uniform3fv(F.uInk, o.ink); gl.uniform3fv(F.uTint, o.tint); gl.uniform1f(F.uOut, o.out || 0); gl.uniform4f(F.uHall, two ? 1 : 0, two ? 1 / tall : 0, slim ? 780 / 2560 : 0, slim ? 2560 / 960 : 1); gl.uniform1f(F.uZ, two ? o.z ?? 60 : 60); gl.uniform2f(F.uVp, .4925, .47); gl.uniform1f(F.uT, o.time || 0); gl.uniform1f(F.uR, this.ratio); gl.uniform1f(F.uFine, Math.max(.0042, 4.5 * this.ratio / box[0])); gl.uniform1i(F.uNext, 2); let go = [60, 1, 1]; const N = [.4995 + (o.sway?.[0] || 0), .505 + (o.sway?.[1] || 0)];
    if (o.next?.naturalWidth && o.z2 < 46) { if (!this.nextT) { this.nextT = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.nextT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o.next); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0); }
      const vx = this.W / 2 + mid[0] + (.4925 - .5) * box[0], vy = this.H / 2 + mid[1] + (.47 - .5) * box[1], nw = o.next.naturalWidth, nh = o.next.naturalHeight, k = Math.max(vx / (N[0] * nw), (this.W - vx) / ((1 - N[0]) * nw), vy / (N[1] * nh), (this.H - vy) / ((1 - N[1]) * nh)) * (o.near || 1); go = [o.z2, nw * k, nh * k]; N[1] -= (o.lift || 0) * Math.max(0, N[1] - vy / go[2]); }
    gl.uniform3f(F.uGo, ...go); gl.uniform2f(F.uNv, ...N); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.nextT || t); gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.empty ||= gl.createVertexArray()); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST); return true;
  }
  dots(g, m, { ink, alpha, size, time, hubs, appear, deep, lie = 1 }) { // deep: things standing in front hide them
    const gl = this.gl, D = this.dot.u; gl.useProgram(this.dot.p); gl.uniformMatrix4fv(D.VP, false, this.VP); gl.uniformMatrix4fv(D.M, false, m); gl.uniform3fv(D.uInk, ink); gl.uniform1f(D.uAlpha, alpha); gl.uniform1f(D.uS, size * this.H); gl.uniform1f(D.uT, time); gl.uniform1f(D.uIn, appear); gl.uniform1f(D.uLie, lie); gl.uniform1f(D.uLift, deep || 0); gl.uniform3fv(D.uEye, this.v.eye); const h = new Float32Array(56); hubs.slice(0, 14).forEach((q, i) => h.set(q, i * 4)); gl.uniform4fv(D.uHub, h);
    gl.enable(gl.BLEND); if (deep) { gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); } else gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(g.v); gl.drawArrays(gl.POINTS, 0, g.n); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
}
