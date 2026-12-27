// Toolmaking, live: a cutter takes a bottle-shaped hollow out of a block of steel, pass by pass. The block starts as a drawing and turns to steel behind the cutter. Then the bottle lifts out of it, and the next drawing slides in.
import { Part, loft, cyl, box, sheet, solid, circleX, rrectX, clamp, smooth, lerp, I, move, mm, rotX, rotY, add } from './engine.js?v=4c53e98a';
import { FORGE } from './model.js?v=4092c550';

const TAU = Math.PI * 2, LOW = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, [LIGHT, GREY, DARK, COBALT, STEEL, , , PLASTIC] = [0, 1, 2, 3, 4, 5, 6, 7];
const S = 2.05, X0 = -.60, TOP = .44, RX = [-.72, .74], RZ = .30, BLOCK = [1.84, .92], PITCH = .0245; // meters; the hollow lies along x in the top of the block
// the bottle's outline, [height, radius], as in products.js
const OUT = [[0, .0004], [.0003, .098], [.006, .108], [.020, .113], [.150, .113], [.156, .107], [.176, .107], [.182, .113], [.206, .113], [.212, .107], [.232, .107], [.238, .113], [.400, .113], [.419, .1108], [.436, .1055], [.454, .0955], [.470, .083], [.483, .0705], [.494, .0632], [.502, .062], [.5023, .074], [.572, .074], [.584, .068], [.5843, .0004]].map(([y, r]) => [X0 + y * S, r * S]);
const END = OUT[OUT.length - 1][0], radius = (x) => { if (x <= OUT[0][0] || x >= END) return 0; let i = 1; while (OUT[i][0] < x) i++; const [a, r] = OUT[i - 1], [b, q] = OUT[i]; return r + (q - r) * (x - a) / (b - a || 1); };
const ringY = (y, r, n = 48) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [r * Math.cos(a), y, r * Math.sin(a)]; }), slab = (y, w, d, r, q = 5) => rrectX(y, w, d, r, q).map(([a, b, c]) => [c, a, b]);
const rotZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }, size = (x, y, z, o) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, ...o, 1];

function hollow() { // strips across the block, in the order the cutter leaves them
  const P = new Part(), n = LOW ? 28 : 40, xs = new Set(OUT.map((p) => p[0])); for (let x = RX[0]; x < RX[1] - .004; x += .0125) if (![...xs].some((q) => Math.abs(q - x) < .003)) xs.add(x); xs.add(RX[1]); const X = [...xs].sort((a, b) => a - b), ends = [];
  const mid = (i) => (X[i] + X[i + 1]) / 2, slope = (i) => i < 0 || i >= X.length - 1 ? 0 : (radius(X[i + 1] - 1e-6) - radius(X[i] + 1e-6)) / (X[i + 1] - X[i]), blend = (i, j) => { const a = slope(i), b = slope(j); return Math.abs(Math.atan(a) - Math.atan(b)) < .42 ? (a + b) / 2 : a; };
  for (let i = 0; i < X.length - 1; i++) {
    const x = [X[i], X[i + 1]], r = [radius(X[i] + 1e-6), radius(X[i + 1] - 1e-6)], k = [blend(i, i - 1), blend(i, i + 1)], cut = radius(mid(i)) > 0, v = (e, j) => { const a = (j / n - .5) * Math.PI, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(1, k[e]); P.f.push(x[e], TOP - r[e] * c, r[e] * s, k[e] / l, c / l, -s / l, LIGHT); };
    for (let j = 0; j < n; j++) if (cut) { v(0, j); v(0, j + 1); v(1, j + 1); v(0, j); v(1, j + 1); v(1, j); } else for (let q = 0; q < 6; q++) P.f.push(x[0], TOP, 0, 0, 1, 0, STEEL);
    for (const s of [-1, 1]) for (const [e, z] of [[0, r[0]], [0, RZ], [1, RZ], [0, r[0]], [1, RZ], [1, r[1]]]) P.f.push(x[e], TOP, s * z, 0, 1, 0, STEEL); ends.push(X[i + 1]);
  }
  P.ends = ends; P.row = (n + 2) * 6; return P;
}
function passes() { // the fine line each pass leaves behind
  const P = new Part(), n = LOW ? 22 : 30; let count = 0; for (let x = OUT[0][0] + PITCH * .5; x < END; x += PITCH, count++) { const r = radius(x), g = (count * .618) % 1; for (let j = 0; j < n; j++) { const p = (q) => { const a = (q / n - .5) * Math.PI; return [x, TOP - r * Math.cos(a) + .0012, r * Math.sin(a)]; }, a = ((j + .5) / n - .5) * Math.PI, N = [0, Math.cos(a), -Math.sin(a)]; P.e.push(...p(j), ...p(j + 1), ...N, ...N, 2, g, 0, 1); } } P.n = n; P.count = count; return P;
}
function wall() { const P = new Part(), n = 40, p = (j, k) => { const a = (j / n - .5) * Math.PI; P.f.push(0, k ? 0 : -Math.cos(a), Math.sin(a), -1, 0, 0, GREY); }; for (let j = 0; j < n; j++) { p(j, 1); p(j, 0); p(j + 1, 0); p(j, 1); p(j + 1, 0); p(j + 1, 1); } return P; } // the step the cutter is working into
function outline() { const P = new Part(), y = TOP + .0012, L = OUT.filter((p, i) => !i || p[0] - OUT[i - 1][0] > .001 || i > 0); P.ink([...L.map(([x, r]) => [x, y, r]), ...L.slice().reverse().map(([x, r]) => [x, y, -r])], [0, 1, 0], true, 1.05); return P; }
function block() {
  const [w, d] = BLOCK, P = new Part(), B = box(0, 0, 0, w, TOP, d, STEEL); P.e.push(...B.e); for (let i = 0; i < B.f.length; i += 21) if (B.f[i + 4] < .5) P.f.push(...B.f.slice(i, i + 21));
  const xs = [-w / 2, RX[0], RX[1], w / 2], zs = [-d / 2, -RZ, RZ, d / 2]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== 1 || j !== 1) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) P.f.push(xs[i + a], TOP, zs[j + b], 0, 1, 0, STEEL);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const c = [x * (w / 2 - .105), z * (d / 2 - .105)], ring = (r, y = TOP + .0012) => ringY(y, r, 40).map(([a, b, e]) => [a + c[0], b, e + c[1]]); P.join(sheet([ring(.044)], DARK).flat()); P.ink(ring(.044), [0, 1, 0], true, 1); P.ink(ring(.062), [0, 1, 0], true); } // guide-pin bores
  for (const x of [-.52, -.18, .16, .50]) { P.join(cyl([x, .17, d / 2], [x, .17, d / 2 + .05], .036, GREY, { n: 6 })).join(cyl([x, .17, d / 2 + .05], [x, .17, d / 2 + .115], .024, COBALT, { n: 20 })).join(cyl([x, .17, d / 2 + .115], [x, .17, d / 2 + .150], .030, GREY, { n: 20 })); P.ink(ringY(0, .058, 32).map(([a, , b]) => [x + a, .17 + b, d / 2 + .001]), [0, 0, 1], true); } // cooling water goes in here
  for (const x of [-1, 1]) for (const z of [-.30, .30]) P.ink(ringY(0, .034, 28).map(([a, , b]) => [x * (w / 2 + .001), .22 + b, z + a]), [x, 0, 0], true, 1); return P;
}
function table() {
  const P = new Part().join(box(0, -.075, 0, 2.5, .075, 1.42, LIGHT)).join(box(0, -.30, 0, 5.2, .20, 2.3, GREY)); for (const z of [-1.02, -.86, .86, 1.02]) P.join(box(0, -.0995, z, 5.2, .001, .055, DARK)); for (let i = -4; i < 5; i++) P.ink(ringY(0, .022, 20).map(([a, , b]) => [i * .28 + a, .0012 - .0, .62 + b]), [0, 1, 0], true);
  return P;
}
function clamps() { // they sink out of the way while a block slides through
  const P = new Part(); for (const x of [-1, 1]) for (const z of [-.27, .27]) { P.join(box(x * 1.11, 0, z, .15, .20, .13, DARK)).join(cyl([x * 1.12, .20, z], [x * 1.12, .245, z], .036, STEEL, { n: 6 })).join(box(x * 1.04, .155, z, .06, .055, .13, DARK)); } return P;
}
function cutter() { // origin at the very tip
  const r = .034, P = new Part().join(loft([ringY(0, .002, 28), ...[.25, .5, .75, 1].map((t) => ringY(r - r * Math.cos(t * Math.PI / 2), r * Math.sin(t * Math.PI / 2), 28)), ringY(.30, r, 28)], { mat: STEEL, crease: .8 }));
  for (const k of [0, .5]) P.ink(Array.from({ length: 34 }, (_, i) => { const a = (k + i / 33 * 1.25) * TAU; return [(r + .0012) * Math.cos(a), .012 + i / 33 * .22, (r + .0012) * Math.sin(a)]; }), [0, .4, 1], false, 1);
  P.join(loft([ringY(.27, .052), ringY(.285, .066), ringY(.40, .078), ringY(.405, .096), ringY(.465, .096), ringY(.47, .118), ringY(.505, .118)], { mat: LIGHT, crease: .9 })); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; P.ink([[.0972 * Math.cos(a), .41, .0972 * Math.sin(a)], [.0972 * Math.cos(a), .46, .0972 * Math.sin(a)]], [Math.cos(a), 0, Math.sin(a)], false, 1); } return P;
}
function head() { // spindle and its housing
  const P = new Part().join(loft([ringY(.505, .155, 72), ringY(.58, .175, 72), ringY(.585, .195, 72), ringY(.62, .195, 72)], { mat: GREY, crease: .9 })).join(loft([ringY(.62, .202, 72), ringY(.645, .202, 72)], { mat: COBALT, crease: .9 })).join(loft([ringY(.645, .195, 72), ringY(.75, .195, 72)], { mat: GREY, crease: .9 }));
  P.join(loft([slab(.75, .50, .50, .06), slab(.765, .54, .54, .075), slab(1.62, .54, .54, .075), slab(1.65, .50, .50, .06)], { mat: LIGHT })).join(box(0, .95, -.36, .40, 2.2, .24, GREY)).join(box(0, 1.65, 0, .34, .30, .34, GREY));
  const s = .0052, at = (x, y) => [(x - 34) * s, 1.26 + (24.5 - y) * s, .2712]; P.join(sheet([FORGE.bar, [[19, 49], [43.5, 4.55], [43.5, 29.95], [33, 49]], [[43.5, 4.55], [68, 49], [54, 49], [43.5, 29.95]]].map((q) => q.map(([x, y]) => at(x, y))), COBALT).flat());
  for (let i = 0; i < 6; i++) P.ink([[-.2712, .90 + i * .05, -.12], [-.2712, .90 + i * .05, .12]], [-1, 0, 0], false, 1); P.ink([[-.21, .82, .2712], [.21, .82, .2712], [.21, 1.56, .2712], [-.21, 1.56, .2712]], [0, 0, 1], true);
  for (const x of [-1, 1]) { const a = [x * .165, .60, .115], b = [x * .150, .36, .115], c = [x * .062, .135, .040]; P.join(cyl(add(a, [0, .05, 0]), b, .015, DARK, { n: 14 })).join(cyl(b, c, .012, DARK, { n: 14 })).join(cyl(b, add(b, [0, .03, 0]), .021, DARK, { n: 14 })); } return P;
}
function bottle() { const P = loft(OUT.slice(1, -1).map(([x, r]) => ringY(x - X0, r * .992, 96)), { mat: PLASTIC, crease: .93 }); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = .0748 * S; P.ink([[r * Math.cos(a), .512 * S, r * Math.sin(a)], [r * Math.cos(a), .562 * S, r * Math.sin(a)]], [Math.cos(a), 0, Math.sin(a)], false, 1); } return P; }

const N = 44, CUT = 11.5, ez = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const tipEnd = END; export const MILL = { CUT, LOOP: CUT + 10.2, REST: 7.6, SPAN: [2.25, 1.75] };

export class Mill {
  constructor(D) {
    const up = (p) => D.upload(p), h = hollow(), l = passes(); this.D = D; this.h = Object.assign(up(h), { ends: h.ends, row: h.row }); this.l = Object.assign(up(l), { each: l.n, all: l.count });
    Object.assign(this, { wall: up(wall()), plan: up(outline()), block: up(block()), table: up(table()), grip: up(clamps()), cutter: up(cutter()), head: up(head()), bottle: up(bottle()) }); const top = new Part(); for (const [x, z] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) top.f.push(x, 0, z, 0, 1, 0, STEEL); this.top = up(top);
    const c = new Part(); for (let i = 0; i < N; i++) c.e.push(0, -9, 0, 0, -9, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1); this.chips = up(c); this.bits = Array.from({ length: N }, () => ({ age: 9 })); this.E = new Float32Array(c.e); this.was = 0;
  }
  // t: seconds into the loop, or its resting place when nothing should move
  pose(t, T) {
    const { h, l } = this, K = l.all, u = clamp((t - .9) / CUT) * K, k = Math.min(K - 1, Math.floor(u)), f = u - k, started = t > .9, done = t >= CUT + .9, side = k % 2 ? -1 : 1, cx = OUT[0][0] + PITCH * (k + .5), sweep = ez(f / .84), hop = smooth(.84, 1, f);
    const x = cx + PITCH * hop, reachZ = radius(cx) + .035, nextZ = radius(cx + PITCH) + .035, z = side * (lerp(-reachZ, reachZ, sweep) + (nextZ - reachZ) * hop), r = radius(x), y = Math.abs(z) < r ? TOP - Math.sqrt(r * r - z * z) : TOP; // the tip follows the wall of the hollow
    const end = done ? RX[1] : started ? cx + PITCH * (f > .5 ? .5 : -.5) : OUT[0][0], strips = done ? h.ends.length : h.ends.filter((e) => e <= Math.max(end, OUT[0][0]) + 1e-6).length, px = done ? RX[1] : strips ? h.ends[strips - 1] : RX[0];
    const slide = 5.4 * (ez((t - CUT - 8.3) / 1.5)) - 5.4 * (1 - ez((t + .75) / 1.5)), base = move(slide, 0, 0), open = Math.max(1 - ez((t - .35) / .5), ez((t - CUT - 7.5) / .7)), items = [{ g: this.table, m: I(), hidden: 0 }, { g: this.grip, m: move(0, -.26 * open, 0), hidden: 0 }, { g: this.block, m: base, hidden: .6 }, { g: { ...h, nf: strips * h.row, ne: 0 }, m: base }, { g: this.plan, m: base, faces: false, hidden: 0 }];
    if (!done) { items.push({ g: this.top, m: mm(base, size(RX[1] - px, 1, RZ, [px, TOP, 0])) }); const q = radius(px + 1e-5); if (q > .01) items.push({ g: this.wall, m: mm(base, size(1, q, q, [px, TOP, 0])) }); }
    items.push({ g: { ...l, ne: l.each * (done ? K : started ? k + (f > .5 ? 1 : 0) : 0) }, m: base, faces: false, hidden: 0, alpha: .62 });
    const up = started ? ez((t - CUT - .9) / 1.1) : 1 - ez((t - .05) / .85), tip = [lerp(done ? END : x, done ? .1 : x, up), (done ? TOP - .1 : y) + .003 + up * 1.22, lerp(done ? 0 : z, done ? -.45 : z, up)], at = move(...tip); items.push({ g: this.head, m: at, solid: 1 }, { g: this.cutter, m: mm(at, rotY(-T * 21)), solid: 1 });
    const rise = ez((t - CUT - 1.7) / 1.9), away = ez((t - CUT - 7.2) / 1.5), mid = END - X0; if (rise > 0 && away < 1) { const turn = ez((t - CUT - 2.1) / 2.4); items.push({ g: this.bottle, m: mm(move(lerp(X0 + mid / 2, -.02, turn), TOP + rise * .66 + away * 2.4 + Math.sin(T * .9) * .012 * rise, 0), mm(rotY(-.10 * turn + .22 * Math.sin((t - CUT - 2.1) * .5) * turn), mm(rotZ(-Math.PI / 2 + .62 * turn), mm(rotY((t - CUT) * .8 * rise), move(0, -mid / 2, 0))))), solid: 1 }); }
    // left of the plane is steel, right of it is still a drawing; as the finished block leaves, it takes the steel with it
    const gone = t > CUT + 8.3 && slide > 0; this.plane = gone ? [-1, 0, 0, -(slide - 1.02)] : [1, 0, 0, done ? lerp(tipEnd, 7, ez((t - CUT - .9) / 1.3)) : started ? x + .004 : -9]; this.tip = tip; this.busy = started && !done && f < .86 ? 1 : 0; return items;
  }
  spray(T) { // cobalt chips fly off the cutter
    const dt = clamp(T - this.was, 0, .05), { D, E } = this, gl = D.gl; this.was = T; this.owed = (this.owed || 0) + dt * 84 * this.busy; let live = 0;
    this.bits.forEach((b, i) => { b.age += dt; if (b.age > b.life || b.age > 5) { if (this.owed >= 1) { this.owed--; const a = Math.random() * TAU, v = .5 + Math.random() * 1.0; Object.assign(b, { age: 0, life: .30 + Math.random() * .34, p: [this.tip[0], this.tip[1] + .02, this.tip[2]], v: [Math.cos(a) * v - .25, .9 + Math.random() * 1.3, Math.sin(a) * v] }); } } const o = i * 16; if (!(b.age < b.life)) { E[o + 1] = E[o + 4] = -9; E[o] = E[o + 3] = 0; return; } live++; const q = (s) => [b.p[0] + b.v[0] * s, b.p[1] + b.v[1] * s - 3.6 * s * s, b.p[2] + b.v[2] * s], A = q(b.age), B = q(Math.max(0, b.age - .030)); E[o] = A[0]; E[o + 1] = A[1]; E[o + 2] = A[2]; E[o + 3] = B[0]; E[o + 4] = B[1]; E[o + 5] = B[2]; });
    if (!live) return null; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.chips.be); gl.bufferSubData(gl.ARRAY_BUFFER, 0, E); return { g: this.chips, m: I(), depth: true, alpha: .95 };
  }
}
