// The country as a solid piece: one tile per state, and a small AutoFactory that can stand on any of them.
import { Part, solid, box, sheet } from './engine.js?v=e7aa6522';
import { forge } from './model.js?v=128f2fcd';
import { STATES } from './states.js?v=2a2c9893';

const WHITE = 0, COBALT = 3, STEEL = 4, SKY = 6, LIGHT = 8;
export const TOP = .118; // the height of the highest tile

function ears(r) { // the triangles that fill a simple ring
  const V = r.map((_, i) => i), out = [], turn = (a, b, c) => (r[b][0] - r[a][0]) * (r[c][1] - r[a][1]) - (r[b][1] - r[a][1]) * (r[c][0] - r[a][0]);
  while (V.length > 3) {
    let at = -1; for (let i = 0; i < V.length && at < 0; i++) { const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length]; if (turn(a, b, c) < 0 && !V.some((p) => p !== a && p !== b && p !== c && turn(a, b, p) <= 0 && turn(b, c, p) <= 0 && turn(c, a, p) <= 0)) at = i; }
    if (at < 0) at = 0; out.push(V[(at + V.length - 1) % V.length], V[at], V[(at + 1) % V.length]); V.splice(at, 1);
  }
  return out.concat(V);
}
function tile(rings, h) {
  const P = new Part(), T = [];
  for (const q of rings) {
    const r = []; for (let i = 0; i < q.length; i += 2) r.push([q[i] / 1000, q[i + 1] / 1000]);
    for (const i of ears(r)) T.push(r[i][0], h, r[i][1]);
    r.forEach((a, i) => { const b = r[(i + 1) % r.length]; T.push(a[0], 0, a[1], b[0], 0, b[1], b[0], h, b[1], a[0], 0, a[1], b[0], h, b[1], a[0], h, a[1]); });
    P.ink(r.map(([x, z]) => [x, h + .0015, z]), [0, 1, 0], true);
  }
  const S = solid(T, WHITE); S.e = []; return S.join(P);
}
export const DEPOT = { w: .46, d: .31, h: .125 };
function depot(k) { // blue walls, a white mark on the roof, trucks at the doors
  const P = new Part(), { w, d } = DEPOT, h = .105, z = d / 2;
  P.join(box(0, 0, 0, w, h, d, COBALT)).join(box(0, h, 0, w + .014, .014, d + .014, COBALT)); forge(P, .0047, (a, b) => [a, h + .0152, -b], [0, 1, 0]);
  P.join(sheet([[[-w / 2, h * .80, z + .0006], [w / 2, h * .80, z + .0006], [w / 2, h * .92, z + .0006], [-w / 2, h * .92, z + .0006]]], SKY));
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * w / 6.6; P.join(sheet([[[x - .021, .004, z + .0008], [x + .021, .004, z + .0008], [x + .021, .052, z + .0008], [x - .021, .052, z + .0008]]], LIGHT)); }
  for (const i of [[1, 4], [0, 3], [2, 5]][k]) { const x = (i - 2.5) * w / 6.6; P.join(box(x, .010, z + .062, .042, .046, .105, WHITE)).join(box(x, .008, z + .135, .038, .034, .034, STEEL)); }
  return P;
}
export function buildRelief(D) {
  const all = new Part(), tiles = STATES.map((rings, i) => {
    const h = .092 + .026 * ((i * 37 + 11) % 29 / 28), P = tile(rings, h); all.join(P); let x = 0, z = 0, n = 0; for (let j = 0; j < rings[0].length; j += 2) { x += rings[0][j]; z += rings[0][j + 1]; n++; }
    return { g: D.upload(P), at: [x / n / 1000, z / n / 1000], h };
  });
  return { tiles, slab: D.upload(all), depots: [0, 1, 2].map((k) => D.upload(depot(k))) };
}
