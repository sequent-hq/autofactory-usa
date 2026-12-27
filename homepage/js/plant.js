// The AutoFactory building, piece by piece: shapes, where each piece goes, when it goes up and how.
// One plan for the page (live) and the film (rendered). Meters, y up, front of the building at +z. Time runs in bars, 0 to 8.
import { Part, solid, circleX, clamp, mm, move, rotX, rotY } from './engine.js?v=4c53e98a';
import { WORD } from './word.js?v=ffe9f927';

export const X = [-38, -19.6, -3.3, 3.3, 19.6, 38], BAYS = 7, BAY = 68 / BAYS, Z = Array.from({ length: BAYS + 1 }, (_, i) => -34 + i * BAY);
export const MAST = 25, TOP = 10.2, ROOF = 11.6, WALL = 13, DOOR = [3.8, 6.4], LAST = 8;
export const CELLS = []; // 32 cells, four rows of eight. The two rows left of the aisle are turned around.
for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) CELLS.push({ x: [-26.2, -8.8, 8.8, 26.2][r], z: (c - 3.5) * 8.1, turn: r < 2 });

const quad = (T, a, b, c, d) => T.push(...a, ...b, ...c, ...a, ...c, ...d);
function bx(x0, x1, y0, y1, z0, z1, mat = 0) { // a plain block, no cuts
  const T = [], p = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
  quad(T, p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)); quad(T, p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)); quad(T, p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0));
  quad(T, p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)); quad(T, p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)); quad(T, p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)); return solid(T, mat);
}
// a plain tube or cone between two points
export function tube(a, b, r, mat = 0, r2 = r, n = 24) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), z = d.map((v) => v / l), k = Math.abs(z[1]) > .9 ? [1, 0, 0] : [0, 1, 0], c = (p, s) => [p[1] * s[2] - p[2] * s[1], p[2] * s[0] - p[0] * s[2], p[0] * s[1] - p[1] * s[0]], u0 = c(z, k), ul = Math.hypot(...u0), u = u0.map((v) => v / ul), v = c(z, u), T = [];
  const ring = (o, R) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, C = Math.cos(t) * R, S = Math.sin(t) * R; return [0, 1, 2].map((j) => o[j] + u[j] * C + v[j] * S); }), A = ring(a, r), B = ring(b, r2);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(T, A[i], A[j], B[j], B[i]); T.push(...a, ...A[j], ...A[i], ...b, ...B[i], ...B[j]); } return solid(T, mat, Math.min(.9, Math.cos(Math.PI * 2 / n) - .03));
}
// a square bar between two points in a plane of constant z (or x when flat = 'x')
function bar(a, b, w, mat = 4, flat = 'z') {
  const h = w / 2, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * h, ny = dx / l * h, T = [], q = (p, s, t) => flat === 'z' ? [p[0] + nx * s, p[1] + ny * s, h * t] : [h * t, p[1] + ny * s, p[0] + nx * s], c = flat === 'z' ? 1 : -1;
  const A = [q(a, -1, -c), q(a, 1, -c), q(a, 1, c), q(a, -1, c)], B = [q(b, -1, -c), q(b, 1, -c), q(b, 1, c), q(b, -1, c)];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(T, A[j], A[i], B[i], B[j]); } quad(T, A[0], A[1], A[2], A[3]); quad(T, B[3], B[2], B[1], B[0]); return solid(T, mat);
}

/* ---------- shapes. Each stands on its own base point, so it can be lifted, dropped or tilted there ---------- */
export const SHAPE = {
  tile() { const p = bx(-4.75, 4.75, -.36, 0, -BAY / 2, BAY / 2, 1), w = 4.75, d = BAY / 2; for (const x of [-w / 3, w / 3]) p.ink([[x, .004, -d], [x, .004, d]], [0, 1, 0]); return p.join(new Part().ink([[-w, .004, 0], [w, .004, 0]], [0, 1, 0])); },
  column() { return new Part().join(bx(-.24, .24, 0, TOP, .16, .22, 4)).join(bx(-.24, .24, 0, TOP, -.22, -.16, 4)).join(bx(-.03, .03, 0, TOP, -.16, .16, 4)).join(bx(-.42, .42, 0, .07, -.40, .40, 2)); },
  joists() { const p = new Part(); for (const x of [-1, 1]) { p.join(bx(x * 2.3 - .10, x * 2.3 + .10, 1.18, 1.36, -BAY / 2 + .2, BAY / 2 - .2, 4)); p.join(bx(x * 2.3 - .05, x * 2.3 + .05, .72, .82, -BAY / 2 + 1.1, BAY / 2 - 1.1, 4)); const n = 8, L = BAY - 2.2; for (let i = 0; i < n; i++) p.ink([[x * 2.3, i % 2 ? .82 : 1.18, -L / 2 + i * L / n], [x * 2.3, i % 2 ? 1.18 : .82, -L / 2 + (i + 1) * L / n]], [1, 0, 0]); } return p; },
  deck() { const p = bx(-1, 1, 0, .24, -BAY / 2, BAY / 2, 0); for (let i = 1; i < 4; i++) p.ink([[-1 + i * .5, .244, -BAY / 2], [-1 + i * .5, .244, BAY / 2]], [0, 1, 0]); return p; },
  light() { return bx(-.9, .9, 0, .42, -1.7, 1.7, 6); },
  unit() { const p = bx(-2, 2, 0, 1.7, -1.25, 1.25, 0).join(bx(2, 3.5, .1, 1.1, -.8, .8, 1)); for (const x of [-.95, .95]) p.join(tube([x, 1.7, 0], [x, 1.95, 0], .72, 2, .72, 32)); for (const y of [.5, .8, 1.1]) p.ink([[-1.8, y, 1.254], [1.8, y, 1.254]], [0, 0, 1]); return p; },
  silo() { const p = tube([0, 2.6, 0], [0, 14.2, 0], 1.75, 0, 1.75, 40).join(tube([0, 14.2, 0], [0, 15.2, 0], 1.75, 0, .35, 40)).join(tube([0, .7, 0], [0, 2.6, 0], .32, 0, 1.75, 40)); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) p.join(bx(x * 1.2 - .1, x * 1.2 + .1, 0, 3.2, z * 1.2 - .1, z * 1.2 + .1, 4)); for (let y = 5; y < 14; y += 2.3) p.ink(circleX(0, 1.756, 48).map(([, a, b]) => [a, y, b]), [0, 1, 0], true, 1); return p; },
  line() { const p = new Part().join(bx(-.32, .32, .80, .93, -33, 31.5, 1)); for (const s of [-1, 1]) p.join(bx(s * .345 - .025, s * .345 + .025, .78, 1.0, -33, 31.5, 4)); for (let z = -32; z < 31.5; z += 2.7) for (const s of [-1, 1]) p.join(bx(s * .30 - .04, s * .30 + .04, 0, .80, z - .04, z + .04, 4)); for (let z = -32.9; z < 31.4; z += .30) p.ink([[-.32, .934, z], [.32, .934, z]], [0, 1, 0]); return p; },
  door() { const p = bx(-DOOR[0], DOOR[0], 0, DOOR[1], -.08, .08, 3); for (let y = .8; y < DOOR[1]; y += .8) p.ink([[-DOOR[0], y, .084], [DOOR[0], y, .084]], [0, 0, 1]); return p; },
  canopy() { return bx(-5.2, 5.2, 0, .32, 0, 3.6, 3).join(bx(-4.9, -4.7, -6.9, 0, 3.1, 3.3, 4)).join(bx(4.7, 4.9, -6.9, 0, 3.1, 3.3, 4)); },
  mark() { const q = (P) => { const T = [], h = .5, n = P.length, A = P.map(([x, y]) => [(x - 34) * .60, 0, (y - 24.5) * .60]), B = A.map(([x, , z]) => [x, h, z]); quad(T, B[3], B[2], B[1], B[0]); quad(T, A[0], A[1], A[2], A[3]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(T, A[j], A[i], B[i], B[j]); } return T; }; return solid([...q([[0, 49], [27, 0], [41, 0], [14, 49]])], 3).join(solid([...q([[19, 49], [43.5, 4.55], [43.5, 29.95], [33, 49]]), ...q([[43.5, 4.55], [68, 49], [54, 49], [43.5, 29.95]])], 3)); },
  dock() { const p = bx(-1.75, 1.75, 0, 4.1, -.06, .10, 3); for (let y = .8; y < 4; y += .8) p.ink([[-1.75, y, .104], [1.75, y, .104]], [0, 0, 1]); return p.join(bx(-2.1, -1.75, 0, 4.5, -.05, .35, 2)).join(bx(1.75, 2.1, 0, 4.5, -.05, .35, 2)).join(bx(-2.1, 2.1, 4.1, 4.5, -.05, .35, 2)); },
  truss1() { return truss(18.4); }, truss2() { return truss(16.3); }, truss3() { return truss(6.6); },
  wallA() { return wall(76 / 8); }, wallB() { return wall(BAY); }, wallC() { return wall((38 - DOOR[0]) / 4); },
  lintel() { const p = bx(-DOOR[0], DOOR[0], DOOR[1], WALL, -.16, .16, 0); for (let x = -2.4; x < 3; x += 1.2) p.ink([[x, DOOR[1], .164], [x, WALL, .164]], [0, 0, 1]); return p.join(bx(-DOOR[0], DOOR[0], WALL, WALL + .22, -.2, .2, 3)); },
  mast() { return lattice(MAST, .8); }, jib() { const p = lattice(34, .5, true).join(bx(-11, 0, -.4, .4, -.45, .45, 4)).join(bx(-11, -8.6, -2.2, .2, -.8, .8, 2)).join(bx(-.9, 1.1, -2.2, .2, .6, 2.2, 0)); return p.join(bar([0, .4], [0, 4.6], .3)).join(bar([0, 4.5], [24, .5], .10)).join(bar([0, 4.5], [-10, .4], .10)); },
  sign() { // the logo on the front, in raised letters
    const c = 2.6, k = c / 1000, u = c / 36.8, W = 361.4 * u, T = [], front = [], put = (x, y) => front.push([x - W / 2, y]); for (const [x, y] of forge().flatMap((q) => [q[0], q[1], q[2], q[0], q[2], q[3]])) put(x * u, (44.4 - y) * u); for (let i = 0; i < WORD.tri.length; i += 2) put(79 * u + WORD.tri[i] * k, WORD.tri[i + 1] * k);
    return raised(front, .30, 3); },
};
const forge = () => [[[0, 49], [27, 0], [41, 0], [14, 49]], [[19, 49], [43.5, 4.55], [43.5, 29.95], [33, 49]], [[43.5, 4.55], [68, 49], [54, 49], [43.5, 29.95]]];
// flat triangles pulled forward out of a wall: front face plus a rim along every outside edge
function raised(P, h, mat) {
  const T = [], E = new Map(), id = (p) => Math.round(p[0] * 2000) + ',' + Math.round(p[1] * 2000); for (let i = 0; i < P.length; i += 3) { let t = [P[i], P[i + 1], P[i + 2]]; const a = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1]); if (Math.abs(a) < 1e-9) continue; if (a < 0) t = [t[0], t[2], t[1]]; for (const [x, y] of t) T.push(x, y, h); for (let j = 0; j < 3; j++) { const p = t[j], q = t[(j + 1) % 3], back = id(q) + '|' + id(p); if (E.has(back)) E.delete(back); else E.set(id(p) + '|' + id(q), [p, q]); } }
  for (const [p, q] of E.values()) quad(T, [p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], h], [p[0], p[1], h]); return solid(T, mat, .6);
}
function truss(L) { const p = new Part(), n = Math.max(2, Math.round(L / 2.3 / 2) * 2), h = 1.36; p.join(bx(-L / 2, L / 2, h - .24, h, -.14, .14, 4)).join(bx(-L / 2, L / 2, -.22, 0, -.14, .14, 4)); for (let i = 0; i < n; i++) { const a = -L / 2 + i * L / n, b = a + L / n; p.join(bar(i % 2 ? [a, h - .24] : [a, 0], i % 2 ? [b, 0] : [b, h - .24], .13)); } return p; }
function wall(w) { const h = w / 2 - .03, p = bx(-h, h, 0, WALL, -.16, .16, 0); const n = Math.round(w / 1.2); for (let i = 1; i < n; i++) p.ink([[-h + i * 2 * h / n, 0, .164], [-h + i * 2 * h / n, WALL, .164]], [0, 0, 1]); return p.join(bx(-h, h, WALL, WALL + .22, -.2, .2, 3)); }
function lattice(L, r, flat = false) { // a crane mast (up y) or jib (along x)
  const p = new Part(), n = Math.round(L / (r * 2.4)), at = flat ? (t, a, b) => [t, b * r, a * r] : (t, a, b) => [a * r, t, b * r], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [a, b] of C) p.join(flat ? bx(0, L, b * r - .07, b * r + .07, a * r - .07, a * r + .07, 4) : bx(a * r - .09, a * r + .09, 0, L, b * r - .09, b * r + .09, 4));
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const c = C[k], d = C[(k + 1) % 4], t0 = i * L / n, t1 = (i + 1) * L / n; p.ink([at(t0, ...(i % 2 ? c : d)), at(t1, ...(i % 2 ? d : c))], flat ? [0, d[1] + c[1], d[0] + c[0]] : [d[0] + c[0], 0, d[1] + c[1]], false, 1); } return p;
}

/* ---------- the plan. k shape, p place, y turn, s stretch, t start, d time it takes, how it moves, g stage ---------- */
let sd = 5; const rnd = () => (sd = (sd * 48271) % 2147483647) / 2147483647;
export const STAGES = ['Ground', 'Steel', 'Machines', 'Walls', 'Roof', 'Power'], START = [0, 1.9, 3.9, 5.0, 5.8, 6.7];
export const PLAN = [];
const put = (g, k, p, t, d, how, o = {}) => PLAN.push({ g, k, p, y: 0, s: [1, 1, 1], t, d, how, r: rnd(), ...o });
const far = (x, z) => (x + 38) / 76 * .42 + (z + 34) / 68 * .58; // a wave that runs from the back left corner to the front right
for (let i = 0; i < 8; i++) for (let j = 0; j < BAYS; j++) { const x = -33.25 + i * 9.5, z = Z[j] + BAY / 2; put(0, 'tile', [x, 0, z], .72 + .84 * far(x, z) + .05 * rnd(), .42, 'rise', { h: .9 }); }
for (const x of X) for (const z of Z) put(1, 'column', [x, 0, z], 1.66 + .95 * far(x, z) + .06 * rnd(), .34, 'grow');
for (let j = 0; j <= BAYS; j++) for (let i = 0; i < 5; i++) { const L = X[i + 1] - X[i], x = (X[i] + X[i + 1]) / 2; put(1, L > 18 ? 'truss1' : L > 10 ? 'truss2' : 'truss3', [x, TOP, Z[j]], 2.50 + .80 * far(x, Z[j]) + .05 * rnd(), .40, 'drop', { h: 15 }); }
for (let j = 0; j < BAYS; j++) for (let i = 0; i < 8; i++) { const x = -33.25 + i * 9.5, z = Z[j] + BAY / 2; put(1, 'joists', [x, TOP, z], 2.92 + .78 * far(x, z) + .05 * rnd(), .34, 'drop', { h: 9 }); }
for (const [i, x] of [[0, -1.98], [1, 1.98]]) put(2, 'line', [x, 0, 0], 3.95 + .12 * i, .8, 'grow z');
export const ORDER = CELLS.map((c, i) => i).sort((a, b) => Math.hypot(CELLS[a].x * .8, CELLS[a].z - 14) - Math.hypot(CELLS[b].x * .8, CELLS[b].z - 14)); // the first cell lands near the front, by the aisle
ORDER.forEach((i, n) => { const c = CELLS[i], t = 4.0 + [0, .25, .5, .625, .75, .8125, .875, .9375][n] || 0; put(2, 'cell', [c.x, 0, c.z], n < 8 ? 3.70 + [0, .25, .5, .625, .75, .84, .92, 1][n] : 4.74 + (n - 8) * .030, .30, 'drop', { h: 13, y: c.turn ? Math.PI : 0, cell: i, n }); });
{ let n = 0; const T = (i, N, a, b) => a + (b - a) * i / (N - 1); // walls: back, both sides, then the front closes
  for (let i = 0; i < 8; i++) put(3, 'wallA', [-33.25 + i * 9.5, 0, -34.2], T(i, 8, 4.90, 5.30), .46, 'tilt', { y: Math.PI });
  for (let j = 0; j < BAYS; j++) { put(3, 'wallB', [-38.2, 0, Z[j] + BAY / 2], T(j, 7, 5.10, 5.55), .46, 'tilt', { y: -Math.PI / 2 }); put(3, 'wallB', [38.2, 0, Z[j] + BAY / 2], T(j, 7, 5.16, 5.61), .46, 'tilt', { y: Math.PI / 2 }); }
  const w = (38 - DOOR[0]) / 4; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(3, 'wallC', [s * (38 - w * (i + .5)), 0, 34.2], T(i, 4, 5.56, 5.88), .46, 'tilt');
  put(3, 'lintel', [0, 0, 34.2], 6.02, .40, 'drop', { h: 12 }); put(3, 'canopy', [0, 6.9, 34.4], 6.22, .34, 'drop', { h: 6 }); put(3, 'door', [0, 0, 34.1], 6.30, .3, 'shut', { h: 6.4 });
  for (let j = 0; j < BAYS; j++) for (const s of [-2.4, 2.4]) put(3, 'dock', [38.36, 0, Z[j] + BAY / 2 + s], 5.95 + .05 * j + .02 * (s > 0), .24, 'pop', { y: Math.PI / 2 });
  for (let i = 0; i < 4; i++) put(3, 'silo', [-43.5, 0, -24 + i * 4.6], 5.05 + .09 * i, .55, 'grow'); }
for (let j = 0; j < BAYS; j++) for (let i = 0; i < 8; i++) { const x = -33.25 + i * 9.5, z = Z[j] + BAY / 2; put(4, 'deck', [x, ROOF, z], 5.72 + .75 * (z + 34) / 68 + .035 * Math.abs(i - 3.5) * .35 + .02 * rnd(), .34, 'slide', { s: [4.75, 1, 1], h: 3.2 }); }
for (const x of [-28.5, -23, 23, 28.5]) for (let j = 0; j < BAYS; j++) put(4, 'light', [x, ROOF + .24, Z[j] + BAY / 2], 6.30 + .05 * j, .2, 'pop');
for (const [i, [x, z]] of [[-33.6, -26], [33.6, -26], [-33.6, 2], [33.6, 2], [-33.6, 26], [33.6, 26]].entries()) put(4, 'unit', [x, ROOF + .24, z], 6.40 + .05 * i, .30, 'drop', { h: 12 });
put(5, 'mark', [0, ROOF + .24, -1.5], 6.62, .38, 'drop', { h: 12 }); put(5, 'sign', [0, 8.5, 34.37], 6.60, .28, 'pop');
export const CRANES = [{ p: [-45, 0, -39], t: [1.35, 5.0], a: [-.2, -1.9] }, { p: [46, 0, 10], t: [1.5, 4.95], a: [2.2, 4.4] }, { p: [6, 0, -43], t: [1.6, 4.75], a: [-.2, -2.9] }];
export const DOCKS = PLAN.filter((q) => q.k === 'dock').map((q) => q.p);

/* ---------- where a piece is at time t (bars): matrix, how far it has come (0 to 1), and the flash when it lands ---------- */
const out = (x, k = 3) => 1 - (1 - clamp(x)) ** k, back = (x) => { x = clamp(x); const c = 1.35; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const scale = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
export function pose(q, t) {
  const u = (t - q.t) / q.d; if (u <= 0) return null; let [x, y, z] = q.p, m = null, S = q.s; const e = out(u);
  if (q.how === 'rise') y -= q.h * (1 - e); else if (q.how === 'drop') { const f = clamp(u); y += q.h * (1 - f * (2 - f)) ** 1.6; } else if (q.how === 'slide') { z -= 7 * (1 - e); y += q.h * (1 - e) ** 2; }
  else if (q.how === 'grow') S = [S[0], S[1] * back(u), S[2]]; else if (q.how === 'grow z') S = [S[0], S[1], S[2] * e]; else if (q.how === 'pop') { const k = back(u); S = [S[0] * k, S[1] * k, S[2] * k]; } else if (q.how === 'shut') y += q.h * (1 - e); else if (q.how === 'tilt') m = rotX(Math.PI / 2 * (1 - back(u * .98)));
  let M = mm(move(x, y, z), rotY(q.y)); if (m) M = mm(M, m); if (S[0] !== 1 || S[1] !== 1 || S[2] !== 1) M = mm(M, scale(...S));
  const v = u - 1; return { M, a: clamp(u), f: v < 0 ? (q.how === 'drop' || q.how === 'slide' ? .25 : .7 * clamp(u * 3)) : Math.exp(-v * q.d / .16) };
}
