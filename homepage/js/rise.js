// A factory goes up as you scroll: white model on cobalt ground, ink on every edge, and a sun that runs across the sky while the work goes on.
// Every piece is one row in a small texture (its matrix, whether it is there yet, how bright it just landed), so the whole site is a few dozen draws.
import { Part, solid, mm, move, rotX, rotY, perspective, lookAt, clamp, smooth, lerp } from './engine.js?v=aa48a3c0';
import { SHAPE, PLAN, MAST, pose, tube } from './plant.js?v=79fc0702';

const CRANES = [{ p: [47, 0, 8], t: [1.35, 5.0], a: [1.7, 3.1] }, { p: [27, 0, -45], t: [1.55, 4.9], a: [-.1, -1.7] }]; // on the page they stand clear of the words

const quad = (T, a, b, c, d) => T.push(...a, ...b, ...c, ...a, ...c, ...d);
function bx(x0, x1, y0, y1, z0, z1, mat = 0) { const T = [], p = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0]; quad(T, p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)); quad(T, p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)); quad(T, p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)); quad(T, p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)); quad(T, p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)); return solid(T, mat); }
const rod = (a, b, r, mat = 0, r2 = r, n = 8) => tube(a, b, r, mat, r2, n);
// one production cell, simple enough to draw thirty-two times: press, robots, conveyor, pallet
function cell() {
  const p = bx(-6.6, 2.0, 0, .9, -.95, .95, 0); for (const [a, b] of [[-6.4, -5.7], [-4.2, -3.6], [-2.0, -1.3]]) p.join(bx(a, b, .9, 3.3, -1.15, 1.15, 0)); for (const y of [1.25, 2.95]) for (const z of [-.85, .85]) p.join(bx(-5.8, -1.9, y - .09, y + .09, z - .09, z + .09, 4));
  p.join(bx(-3.6, -2.0, 1.5, 2.7, -.62, .62, 2)).join(bx(-1.3, 1.4, 1.85, 2.35, -.26, .26, 2)).join(bx(1.4, 2.4, 1.6, 2.6, -.5, .5, 0)).join(rod([-.1, 2.35, 0], [-.1, 3.4, 0], .16, 0, .62, 8));
  p.join(bx(-1.9, 4.1, .82, .98, 1.15, 1.95, 1)); for (const x of [-1.6, .9, 3.8]) p.join(bx(x - .06, x + .06, 0, .82, 1.2, 1.9, 4)); for (const x of [-.9, .7, 2.3]) p.join(bx(x - .30, x + .30, .98, 1.46, 1.3, 1.8, 0));
  for (const [x, z, s] of [[-3.7, 1.75, 1], [4.6, .3, -1]]) p.join(bx(x - .5, x + .5, 0, .95, z - .45, z + .45, 3)).join(rod([x, .95, z], [x, 1.35, z], .26, 0)).join(rod([x, 1.3, z], [x + .35 * s, 2.7, z - .1], .15, 0)).join(rod([x + .35 * s, 2.7, z - .1], [x + 1.25 * s, 2.25, z + .35 * s], .11, 0));
  p.join(bx(5.1, 6.5, 0, .16, 1.0, 2.4, 4)); for (const [x, y, z] of [[5.45, .16, 1.35], [6.15, .16, 1.35], [5.45, .16, 2.05], [6.15, .16, 2.05], [5.45, .80, 1.35], [6.15, .80, 2.05]]) p.join(bx(x - .31, x + .31, y, y + .6, z - .31, z + .31, 0)); return p;
}
function truck() { const p = bx(-6.6, 6.0, 1.15, 3.95, -1.27, 1.27, 0).join(bx(-6.2, 8.6, .8, 1.1, -.5, .5, 2)).join(bx(6.6, 8.4, .8, 3.5, -1.2, 1.2, 3)).join(bx(8.4, 9.9, .8, 2.0, -1.1, 1.1, 3)); for (const x of [-5.4, -4.2, 5.0, 7.0, 9.1]) for (const z of [-1.05, 1.05]) p.join(rod([x, .5, z - .16], [x, .5, z + .16], .5, 5, .5, 12)); return p; }
const line = (P, kind) => { const p = new Part(); for (const l of P) p.ink(l, [0, 1, 0], false, kind); return p; };
const G = -.36; // the ground, a step below the slab
const EXTRA = {
  cell, truck, rope: () => line([[[0, 0, 0], [0, -1, 0]]], 3),
  grid: () => { const L = []; for (let i = -20; i <= 20; i++) for (let j = -14; j < 14; j++) L.push([[i * 9.5, G, j * 9.714], [i * 9.5, G, (j + 1) * 9.714]]); for (let j = -14; j <= 14; j++) for (let i = -20; i < 20; i++) L.push([[i * 9.5, G, j * 9.714], [(i + 1) * 9.5, G, j * 9.714]]); return line(L, 4); },
  plot: () => line([[[-38.6, .02, 34.6], [-38.6, .02, -34.6], [38.6, .02, -34.6], [38.6, .02, 34.6], [-38.6, .02, 34.6]]], 5),
  road: () => line([[[-170, G, 50], [170, G, 50]], [[170, G, 54], [-170, G, 54]], [[62, G, 48], [62, G, -120]], [[58, G, -120], [58, G, 48]]], 6),
  stake: () => line([[[0, 0, 0], [0, 1, 0]]], 3),
};

const PARTS = 'uniform highp sampler2D uP; uniform int uFirst; mat4 part(int i){ return mat4(texelFetch(uP,ivec2(0,i),0),texelFetch(uP,ivec2(1,i),0),texelFetch(uP,ivec2(2,i),0),texelFetch(uP,ivec2(3,i),0)); }';
const FACE_VS = `#version 300 es
precision highp float; precision highp int; layout(location=0) in vec3 p; layout(location=1) in vec4 n; ${PARTS} uniform mat4 VP; uniform vec4 uSun; out vec3 vN; flat out int vM; flat out float vF; out vec3 vW;
void main(){ int i=uFirst+gl_InstanceID; vec4 x=texelFetch(uP,ivec2(4,i),0); mat4 M=part(i); vec4 w=M*vec4(p,1.); vN=mat3(M)*n.xyz; vM=int(n.w*127.+.5); vF=x.y; if(uSun.w>.5){ float h=max(w.y-.015,0.); w.xz-=uSun.xz/uSun.y*h; w.y=.015; } vW=w.xyz; gl_Position=x.x<.5?vec4(2.,2.,2.,1.):VP*w; }`;
const FACE_FS = `#version 300 es
precision highp float; precision highp int; in vec3 vN,vW; flat in int vM; flat in float vF; uniform vec4 uSun; uniform vec3 uPal[9]; uniform float uOn,uBlue; out vec4 o;
void main(){ if(uSun.w>.5){ o=vec4(mix(vec3(.66,.70,.86),vec3(1.),uBlue),1.); return; } vec3 n=normalize(vN), c=uPal[vM]; float s=dot(n,normalize(uSun.xyz)), k=smoothstep(-.55,.85,s); vec3 t=mix(vec3(.60,.70,.95),vec3(1.),k); if(vM==3) t=mix(vec3(.72,.76,.86),vec3(1.22,1.24,1.12),k); if(vM==6) c=mix(uPal[6],vec3(.80,.97,1.),uOn);
  o=vec4(mix(mix(c*t,vec3(.74,.94,1.),clamp(vF,0.,1.)*.62),mix(vec3(.063,.267,.816),c*t,.10),uBlue),1.); }`;
const LINE_VS = `#version 300 es
precision highp float; precision highp int; ${PARTS} uniform highp sampler2D uE; uniform int uBase; uniform mat4 VP; uniform vec3 uEye; uniform vec2 uRes; uniform float uW,uB,uZ; out float vS,vL; flat out float vA,vK; 
const vec2 C[6]=vec2[6](vec2(0.,-1.),vec2(1.,-1.),vec2(1.,1.),vec2(0.,-1.),vec2(1.,1.),vec2(0.,1.));
void main(){ vS=0.; vL=0.; vA=0.; vK=0.; gl_Position=vec4(2.,2.,2.,1.); int i=uFirst+gl_InstanceID, k=(uBase+gl_VertexID/6)*4; vec2 c=C[gl_VertexID%6]; vec4 x=texelFetch(uP,ivec2(4,i),0); if(x.x<.5) return;
  ivec2 q=ivec2(k%1024,k/1024); vec4 A=texelFetch(uE,q,0), B=texelFetch(uE,q+ivec2(1,0),0), U=texelFetch(uE,q+ivec2(2,0),0), V=texelFetch(uE,q+ivec2(3,0),0); mat4 M=part(i); vec3 a=(M*vec4(A.xyz,1.)).xyz, b=(M*vec4(B.xyz,1.)).xyz, v=uEye-(a+b)*.5; float K=A.w, I=1.; vK=K;
  if(K<2.9){ bool fa=dot(mat3(M)*U.xyz,v)>0., fb=dot(mat3(M)*V.xyz,v)>0.; if(K<.5){ if(fa==fb) return; } else if(K<1.3){ if(!fa&&!fb) return; } else { if(!fa) return; I=.42; } }
  else if(K>3.5&&K<4.5){ float r=length((a+b).xz*.5), R=190.*(1.-pow(1.-clamp(uB/1.6,0.,1.),2.2)); I=.30*exp(-r*r/7600.)*clamp((R-r)/12.,0.,1.)+.9*exp(-pow((R-r)/8.,2.))*step(uB,1.5); if(I<.01) return; }
  if(x.w<1.){ float lim=x.w*V.w; if(U.w>=lim) return; float d=length(B.xyz-A.xyz); if(U.w+d>lim) b=mix(a,b,(lim-U.w)/d); }
  vec4 pa=VP*vec4(a,1.), pb=VP*vec4(b,1.); if(pa.w<.3&&pb.w<.3) return; if(pa.w<.3) pa=mix(pa,pb,(.3-pa.w)/(pb.w-pa.w)); else if(pb.w<.3) pb=mix(pb,pa,(.3-pb.w)/(pa.w-pb.w)); vec2 sa=pa.xy/pa.w*uRes*.5, sb=pb.xy/pb.w*uRes*.5, d=sb-sa; float l=length(d); if(l<.6) return; d/=l; if(K<2.9) I*=smoothstep(1.,5.,l)*x.z; else I*=x.z;
  vec4 p=c.x>.5?pb:pa; float w=uW*.5+1.; vS=c.y*w; vL=U.w+c.x*length(b-a); vA=I; gl_Position=vec4(p.xy+(vec2(-d.y,d.x)*c.y*w+d*(c.x-.5))*2./uRes*p.w,p.z-uZ*p.w,p.w); }`;
const LINE_FS = `#version 300 es
precision highp float; in float vS,vL; flat in float vA,vK; uniform float uW,uT,uI; uniform vec3 uInk; out vec4 o;
void main(){ float a=clamp(uW*.5+.5-abs(vS),0.,1.)*vA*uI; if(vK>5.5){ float u=fract((vL-uT*34.)/42.); a*=.16+.84*smoothstep(.62,.98,u)*step(u,.985); } if(a<.004) discard; o=vec4(uInk,a); }`;

const COB = [16 / 255, 68 / 255, 208 / 255], WHITE = [1, 1, 1], PAL = [WHITE, [.165, .365, .885], [.10, .19, .40], COB, [.80, .87, .98], [.06, .13, .27], [.70, .90, 1], WHITE, WHITE].flat();
const INK = { tile: [WHITE, .55], mark: [WHITE, 1], canopy: [WHITE, 1], door: [WHITE, .8], dock: [WHITE, .8], column: [COB, 0], truss1: [COB, 0], truss2: [COB, 0], truss3: [COB, 0], joists: [WHITE, .5], mast: [WHITE, .95], jib: [WHITE, .95], rope: [WHITE, .9], stake: [[.72, .94, 1], .95], grid: [WHITE, 1], plot: [WHITE, 1], road: [WHITE, .8], cell: [COB, .8], sign: [COB, .4], truck: [COB, .8] };
const INSIDE = { tile: .35, grid: 0, joists: .4, truss1: .55, truss2: .55, truss3: .55, column: .7, cell: .8, line: .9, wallA: .4, wallB: .4, deck: .22 }; // how strong each line is once the camera is indoors
// bar, azimuth, height angle, distance, look-at, lens
const KEYS = [[0, -74, 11, 92, 0, 1, 4, 30], [1.4, -64, 17, 104, 0, 1, 3, 30], [3.2, -48, 23, 118, 0, 3, 2, 30], [4.4, -36, 34, 104, 0, 2, 5, 30], [5.4, -26, 37, 122, 0, 3, 2, 30], [6.5, -13, 40, 136, 0, 4, 1, 30], [7.4, -13, 31, 138, 0, 4, 0, 30]];
function spline(b) { const K = KEYS, n = K.length; let i = 0; while (i < n - 2 && K[i + 1][0] <= b) i++; const h = K[i + 1][0] - K[i][0], u = clamp((b - K[i][0]) / h), d = (j, c) => { const p = K[Math.max(0, j - 1)], q = K[Math.min(n - 1, j + 1)]; return (q[c] - p[c]) / (q[0] - p[0]); }, o = []; for (let c = 1; c < 8; c++) o.push((2 * u ** 3 - 3 * u * u + 1) * K[i][c] + (u ** 3 - 2 * u * u + u) * h * d(i, c) + (-2 * u ** 3 + 3 * u * u) * K[i + 1][c] + (u ** 3 - u * u) * h * d(i + 1, c)); return o; }

// the way in: down from the air, under the canopy, through the open door, to the spot where the real camera stood
const IN = [.04, 2.92, 20], WAY = [[-1.5, 38, 84], [0, 2.6, 66]], AIM = [[0, 5, 24], [0, 4.4, 6]], bez = (a, b, c, d, t) => a.map((v, i) => (1 - t) ** 3 * v + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i]);
export const END = 7.4, COUNT = (b) => PLAN.filter((q) => q.k === 'cell' && b >= q.t + q.d * .9).length;
export class Rise {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!globalThis.afTest }); if (!gl) throw new Error('no webgl2');
    const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
    this.gl = gl; this.canvas = canvas; this.face = prog(FACE_VS, FACE_FS); this.ink = prog(LINE_VS, LINE_FS); this.none = gl.createVertexArray();
    // the pieces, grouped by shape and in the order they arrive
    const add = [], put = (k, o = {}) => add.push({ k, t: 0, ...o }); put('grid', { live: 'grid' }); put('road', { live: 'road' }); put('plot', { live: 'plot' });
    for (const q of PLAN) if (q.k === 'column') put('stake', { live: 'stake', at: q.p, t: Math.max(0, q.t - 1.35), end: q.t + .3 });
    CRANES.forEach((c, i) => { for (const k of ['mast', 'jib', 'rope']) put(k, { live: 'crane', c, i, t: c.t[0] }); });
    PLAN.filter((q) => q.k === 'dock').forEach((q, j) => { if ([0, 2, 3, 5, 8, 9, 12].includes(j)) put('truck', { live: 'truck', at: q.p, j, t: 5.9 + .05 * j }); }); for (let i = 0; i < 4; i++) put('truck', { live: 'drive', i, t: 1 });
    const all = [...PLAN, ...add], kinds = [...new Set(all.map((q) => q.k))]; this.set = []; this.row = []; const E = [];
    for (const k of kinds) {
      const p = (EXTRA[k] || SHAPE[k])(), nv = p.f.length / 7, buf = new ArrayBuffer(nv * 16), F = new Float32Array(buf), N = new Int8Array(buf), ne = p.e.length / 16, list = all.filter((q) => q.k === k).sort((a, b) => a.t - b.t);
      for (let i = 0; i < nv; i++) { F[i * 4] = p.f[i * 7]; F[i * 4 + 1] = p.f[i * 7 + 1]; F[i * 4 + 2] = p.f[i * 7 + 2]; for (let c = 0; c < 3; c++) N[i * 16 + 12 + c] = Math.round(p.f[i * 7 + 3 + c] * 127); N[i * 16 + 15] = p.f[i * 7 + 6]; }
      const s = { k, nv, ne, base: E.length / 16, first: this.row.length, list, ink: INK[k] || [COB, .7] }; for (let i = 0; i < p.e.length; i += 16) { const e = p.e.slice(i, i + 16); E.push(e[0], e[1], e[2], e[12], e[3], e[4], e[5], e[13], e[6], e[7], e[8], e[14], e[9], e[10], e[11], e[15]); } this.row.push(...list); this.set.push(s);
      if (nv) { s.vao = gl.createVertexArray(); gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 16, 12); }
    }
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST); return t; }, h = Math.ceil(E.length / 4 / 1024), D = new Float32Array(1024 * h * 4); D.set(E);
    this.edge = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1024, h, 0, gl.RGBA, gl.FLOAT, D); this.data = new Float32Array(this.row.length * 20); this.place = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 5, this.row.length, 0, gl.RGBA, gl.FLOAT, this.data);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.dead = true; }); this.look = [0, 0]; this.last = '';
  }
  // where a moving extra is: cranes, trucks, stakes, lines on the ground
  live(q, b, T) {
    const rise = (x, k = 3) => 1 - (1 - clamp(x)) ** k;
    if (q.live === 'grid') return { M: move(0, 0, 0), a: 1, i: 1 }; if (q.live === 'plot') return { M: move(0, 0, 0), i: 1 - .72 * smooth(1.6, 3, b), pen: rise((b - .06) / .95, 2) }; if (q.live === 'road') return { M: move(0, 0, 0), i: smooth(.4, 1.3, b) };
    if (q.live === 'stake') { const s = b - q.t; return s <= 0 || b > q.end ? null : { M: mm(move(q.at[0], G, q.at[2]), [1, 0, 0, 0, 0, 5.5 * rise(s / .22) * (1 - .8 * smooth(.6, 1.5, s)), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), i: 1 }; }
    if (q.live === 'crane') {
      const { c, i } = q, u = rise((b - c.t[0]) / .5), v = clamp((b - c.t[1]) / .45); if (u <= 0 || v >= 1) return null; const a = c.a[0] + (c.a[1] - c.a[0]) * smooth(c.t[0] + .2, c.t[1], b) + .22 * Math.sin(b * 5.1 + i * 2), s = Math.max(.01, u * (1 - v * v)), S = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1], B = move(c.p[0], G, c.p[2]);
      if (q.k === 'mast') return { M: mm(B, S(1, s, 1)), i: 1 }; const J = mm(mm(B, move(0, MAST * s, 0)), rotY(a)); if (q.k === 'jib') return { M: mm(J, S(s, s, s)), i: 1 }; return { M: mm(mm(J, move((13 + 10 * (.5 + .5 * Math.sin(b * 3.3 + i))) * s, 0, 0)), S(1, (12 + 6 * Math.sin(b * 4.4 + i * 1.7)) * s, 1)), i: 1 };
    }
    if (q.live === 'truck') { const u = rise((b - q.t) / 1); return u <= 0 ? null : { M: move(38.8 + 7.4 + 60 * (1 - u), G, q.at[2]), i: 1 }; }
    if (q.live === 'drive') { const L = 330, way = q.i % 2, x = ((T * (11 + 2 * q.i) + q.i * 97) % L) - L / 2, on = smooth(1, 2, b); return on <= 0 ? null : { M: way ? mm(move(-x, G, 54), rotY(Math.PI)) : move(x, G, 50), i: 1 }; }
    return null;
  }
  // b: how far the work is, in bars. T: seconds, for traffic. o: { pointer:[x,y], shift:[x,y], zoom }
  draw(b, T = 0, o = {}) {
    const { gl, canvas } = this, W = canvas.clientWidth, H = canvas.clientHeight; if (this.dead || !W || !H) return false; const k = Math.min(devicePixelRatio || 1, Math.sqrt((o.budget || 3.8e6) / (W * H))), w = Math.round(W * k), h = Math.round(H * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const D = this.data, dive = clamp(o.dive || 0), blue = smooth(.50, .92, dive); let n = 0; for (const s of this.set) { s.seen = 0; for (const q of s.list) { const i = n++ * 20; if (b <= q.t && !q.live) { D[i + 16] = 0; continue; } const p = q.live ? this.live(q, b, T) : pose(q, b); if (!p) { D[i + 16] = 0; if (q.live) s.seen = Math.max(s.seen, n - s.first); continue; } D.set(p.M, i); if (dive && q.k === 'door') D[i + 13] += 6.5 * smooth(.10, .48, dive); D[i + 16] = 1; D[i + 17] = p.f || 0; D[i + 18] = p.i ?? 1; D[i + 19] = p.pen ?? 1; s.seen = Math.max(s.seen, n - s.first); } }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.edge); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.place); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 5, this.row.length, gl.RGBA, gl.FLOAT, D);
    const P = o.pointer || [0, 0]; for (const c of [0, 1]) this.look[c] += (P[c] - this.look[c]) * .06; const [az, el, dist, x, y, z, lens] = spline(b), a = (az + this.look[0] * 7) * Math.PI / 180, e = (el - this.look[1] * 4) * Math.PI / 180, A = w / h, zoom = (o.zoom || 1) * Math.max(1, 1.5 / A), d = dist * zoom; let eye = [x + d * Math.sin(a) * Math.cos(e), y + d * Math.sin(e), z + d * Math.cos(a) * Math.cos(e)], at = [x, y, z], S = o.shift || [0, 0], fov = lens, near = 4;
    if (dive) { // ends exactly where the plant footage begins: same place, same lens, same crop
      const t = clamp(dive ** 2.2 * (3.2 - 2.2 * dive)), s = Math.max(W / 16, H / 9) * 1.012, my = -Math.min(.54 * s, Math.max(0, (9 * s - H) / 2)), end = 2 * Math.atan(.4152 * H / (9 * s)) * 180 / Math.PI; eye = bez(eye, ...WAY, IN, t); at = bez(at, ...AIM, [IN[0], IN[1] - 1.075, IN[2] - 21], t); fov = lerp(lens, end, t ** 1.5); S = [S[0] * (1 - t), lerp(S[1], -2 * my / H, t)]; near = lerp(4, .3, smooth(.25, .6, dive)); }
    const Pm = perspective(fov * Math.PI / 180, A, near, 900); Pm[8] = -S[0]; Pm[9] = -S[1]; const VP = mm(Pm, lookAt(eye, at)), g = -2.15 + b * .42, sun = [Math.sin(g), 1.15, Math.cos(g)], on = smooth(6.95, 7.15, b);
    gl.viewport(0, 0, w, h); gl.clearColor(...COB, 1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 1.5);
    const F = this.face.u; gl.useProgram(this.face.p); gl.uniform1i(F.uP, 0); gl.uniformMatrix4fv(F.VP, false, VP); gl.uniform3fv(F.uPal, PAL); gl.uniform1f(F.uOn, on); gl.uniform1f(F.uBlue, blue); gl.uniform4f(F.uSun, ...sun, 0);
    const faces = (skip) => { for (const s of this.set) if (s.nv && s.seen && !(skip && s.k === 'tile')) { gl.bindVertexArray(s.vao); gl.uniform1i(F.uFirst, s.first); gl.drawArraysInstanced(gl.TRIANGLES, 0, s.nv, s.seen); } }; faces(false);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.uniform4f(F.uSun, ...sun, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.depthMask(false); faces(true); gl.disable(gl.STENCIL_TEST); // one flat shadow on the ground
    const Q = this.ink.u; gl.useProgram(this.ink.p); gl.uniform1i(Q.uP, 0); gl.uniform1i(Q.uE, 1); gl.uniformMatrix4fv(Q.VP, false, VP); gl.uniform3fv(Q.uEye, eye); gl.uniform2f(Q.uRes, w, h); gl.uniform1f(Q.uB, b); gl.uniform1f(Q.uT, T); gl.uniform1f(Q.uZ, .00007 * near / 4); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); gl.bindVertexArray(this.none);
    for (const s of this.set) if (s.ne && s.seen && (s.ink[1] || blue)) { const f = s.k === 'plot' ? 2.2 : 1; gl.uniform1f(Q.uW, Math.max(1, 1.15 * k * f)); gl.uniform3fv(Q.uInk, blue ? s.ink[0].map((v) => lerp(v, 1, blue)) : s.ink[0]); gl.uniform1f(Q.uI, lerp(s.ink[1], INSIDE[s.k] ?? .8, blue)); gl.uniform1i(Q.uFirst, s.first); gl.uniform1i(Q.uBase, s.base); gl.drawArraysInstanced(gl.TRIANGLES, 0, s.ne * 6, s.seen); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null); return true;
  }
}
