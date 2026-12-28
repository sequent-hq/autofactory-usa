// The AutoFactory production line, modeled in code. Units are meters, y is up, the press runs along x.
import { DETAIL, Part, solid, loft, circleX, rrectX, cyl, box, sheet, add, sub, mul, dot, cross, unit, len, lerp, lerp3, clamp, smooth, I, move, basis, rotX, mm } from './engine.js?v=e7aa6522';

import { WORD, CELL } from './word.js?v=791906fd';
import { SHAPES } from './products.js?v=bb006079';

export const YA = 2.05;                                  // height of the press axis
const W = 0, GREY = 1, DARK = 2, COBALT = 3, STEEL = 4, BLACK = 5, SKY = 6, PLASTIC = 7, LIGHT = 8;
export const PALETTE = [[.945, .96, .985], [.60, .66, .745], [.13, .17, .26], [.055, .262, .83], [.74, .775, .825], [.07, .085, .13], [.55, .82, 1], [.060, .285, .875], [1, 1, 1]];
const TAU = Math.PI * 2, polar = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];

/* The Forge mark: one bar, one peak, equal strokes, every edge parallel. 68 x 54 units, y down. */
export const FORGE = { bar: [[0, 49], [27, 0], [41, 0], [14, 49]], peak: [[19, 49], [43.5, 4.55], [68, 49], [54, 49], [43.5, 29.95], [33, 49]] };
const forgePolys = (s, f) => [FORGE.bar, [[19, 49], [43.5, 4.55], [43.5, 29.95], [33, 49]], [[43.5, 4.55], [68, 49], [54, 49], [43.5, 29.95]]].map((q) => q.map(([x, y]) => f((x - 34) * s, (24.5 - y) * s)));
export function forge(P, s, f, n, mat = LIGHT) { P.join(sheet(forgePolys(s, f), mat).flat()); return P; }

// the name, painted on a flat face: f maps (along, up) in meters to a point, n is the way it faces
export const wordWidth = (cap, W = WORD) => W.w / 100 * cap;
function word(P, cap, f, n, mat = COBALT, W = WORD) {
  const T = [], k = cap / 1000, t = W.tri, at = (i) => f(t[i] * k, t[i + 1] * k), g = cross(sub(f(1, 0), f(0, 0)), sub(f(0, 1), f(0, 0))), ok = dot(g, n) > 0;
  for (let i = 0; i < t.length; i += 6) { const a = at(i), b = at(i + 2), c = at(i + 4), s = (t[i + 2] - t[i]) * (t[i + 5] - t[i + 1]) - (t[i + 3] - t[i + 1]) * (t[i + 4] - t[i]) > 0; (s === ok) ? T.push(...a, ...b, ...c) : T.push(...a, ...c, ...b); } P.join(solid(T, mat).flat()); return P;
}
const rrectY = (y, w, d, r, q = 5) => rrectX(y, w, d, r, q).map(([a, b, c]) => [c, a, b]);
const bolt = (P, x, r, a, size, face = 1, mat = DARK) => {
  const [, y, z] = polar(0, r, a); P.join(cyl([x, y, z], [x + .024 * face, y, z], size, mat, { n: 16 }));
  const X = x + .0245 * face, hex = Array.from({ length: 6 }, (_, i) => [X, y + size * .52 * Math.cos(i * TAU / 6 + a), z + size * .52 * Math.sin(i * TAU / 6 + a)]); P.ink(hex, [face, 0, 0], true);
  P.ink(circleX(x + .0006 * face, size * 1.34, 28, [y, z]), [face, 0, 0], true);
};
const rim = (P, x0, x1, r, n) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, [, y, z] = polar(0, r + .0015, a); P.ink([[x0, y, z], [x1, y, z]], [0, Math.cos(a), Math.sin(a)]); } };
const ports = (P, x, r, n, off = 0) => { for (let i = 0; i < n; i++) { const a = off + i / n * TAU, c = [0, Math.cos(a), Math.sin(a)]; P.join(cyl(add([x, 0, 0], c, r - .01), add([x, 0, 0], c, r + .075), .026, GREY, { n: 12 })); P.join(cyl(add([x, 0, 0], c, r + .03), add([x, 0, 0], c, r + .055), .040, STEEL, { n: 6 })); } };

/* ---------- press ---------- */
function platens() { // fixed and rear platens, tie bars, clamp cylinder
  const P = new Part(), c = [YA, 0];
  P.join(loft([rrectX(-3.35, 2.2, 2.2, .2, 4, c), rrectX(-2.95, 2.2, 2.2, .2, 4, c)], { mat: W })).join(loft([rrectX(0, 2.2, 2.2, .2, 4, c), rrectX(.38, 2.2, 2.2, .2, 4, c)], { mat: W }));
  P.ink(rrectX(-.001, 1.9, 1.9, .12, 4, c), [-1, 0, 0], true); P.ink(rrectX(.381, 1.9, 1.9, .12, 4, c), [1, 0, 0], true); P.ink(rrectX(-3.351, 1.9, 1.9, .12, 4, c), [-1, 0, 0], true);
  for (const x of [.292, -3.048]) word(P, .205, (u, v) => [x - v, YA - wordWidth(.205, CELL) / 2 + u, 1.1012], [0, 0, 1], COBALT, CELL); // the machine carries its own name
  for (const x of [.19, -3.15]) for (const z of [-.45, .45]) P.join(cyl([x, YA + 1.1, z], [x, YA + 1.13, z], .05, DARK, { n: 16 })).join(cyl([x - .02, YA + 1.17, z], [x + .02, YA + 1.17, z], .055, STEEL, { n: 18, bore: .03 }));
  for (const y of [-.86, .86]) for (const z of [-.86, .86]) { P.join(cyl([-3.55, YA + y, z], [.58, YA + y, z], .085, STEEL, { n: 28 })); for (const [a, b] of [[-3.60, -3.35], [.38, .62]]) P.join(cyl([a, YA + y, z], [b, YA + y, z], .16, DARK, { n: 6 })); }
  P.join(cyl([-4.05, YA, 0], [-3.35, YA, 0], .37, GREY, { n: 40 })).join(cyl([-3.52, YA, 0], [-3.35, YA, 0], .47, STEEL, { n: 40 })).join(cyl([-4.12, YA, 0], [-4.05, YA, 0], .41, DARK, { n: 40 }));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; P.join(cyl([-3.55, YA + .42 * Math.cos(a), .42 * Math.sin(a)], [-3.52, YA + .42 * Math.cos(a), .42 * Math.sin(a)], .026, DARK, { n: 8 })); }
  return P;
}
function pressBed() {
  const P = new Part(), c = [YA, 0];
  P.join(box(-.35, .2, 0, 8.1, .72, 1.7, GREY)).join(box(-.35, .92, .60, 7.7, .07, .18, DARK)).join(box(-.35, .92, -.60, 7.7, .07, .18, DARK));
  for (const x of [-4.1, -2.4, -.7, 1, 2.7, 3.4]) for (const z of [-.66, .66]) { P.join(cyl([x, 0, z], [x, .05, z], .13, DARK, { n: 16 })).join(cyl([x, .05, z], [x, .2, z], .05, STEEL, { n: 10 })); }
  for (const z of [.851, -.851]) for (let i = 0; i < 7; i++) { const x = -4.32 + i * 1.14, n = [0, 0, Math.sign(z)]; P.ink([[x, .25, z], [x + 1.02, .25, z], [x + 1.02, .87, z], [x, .87, z]], n, true); if (i % 2 && (z < 0 || i > 3)) for (let k = 0; k < 6; k++) P.ink([[x + .16, .36 + k * .07, z], [x + .86, .36 + k * .07, z]], n); else if (z < 0 || i > 2) P.ink([[x + .86, .52, z], [x + .86, .60, z]], n); }
  forge(P, .0052, (x, y) => [-3.86 + x, .56 + y, .8525], [0, 0, 1], COBALT); word(P, .205, (u, v) => [-3.58 + u, .45 + v, .8525], [0, 0, 1]);
  for (const z of [-.62, .62]) P.join(box(-1.5, 1.0, z, 2.9, .05, .10, STEEL));
  for (const x of [-3.15, .19]) P.join(box(x, .92, 0, .5, .06, 1.9, DARK));
  // control panel on a swing arm
  P.join(cyl([1.0, .92, 1.0], [1.0, 1.75, 1.0], .035, STEEL, { n: 14 })).join(box(1.0, 1.52, 1.10, .46, .62, .09, W)); P.ink([[.81, 1.72, 1.1455], [1.19, 1.72, 1.1455], [1.19, 2.08, 1.1455], [.81, 2.08, 1.1455]], [0, 0, 1], true);
  P.ink([[.85, 1.80, 1.1457], [.93, 1.83, 1.1457], [.97, 1.99, 1.1457], [1.05, 1.96, 1.1457], [1.15, 1.80, 1.1457]], [0, 0, 1]); for (let i = 0; i < 4; i++) P.ink(circleY(.86 + i * .095, 1.62, 1.1456, .022), [0, 0, 1], true);
  // signal tower
  P.join(cyl([-3.15, 3.15, -.8], [-3.15, 3.42, -.8], .02, STEEL, { n: 8 })); [COBALT, SKY, LIGHT].forEach((m, i) => P.join(cyl([-3.15, 3.42 + i * .09, -.8], [-3.15, 3.50 + i * .09, -.8], .045, m, { n: 16 })));
  return P;
}
const circleY = (x, y, z, r, n = 24) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * TAU), y + r * Math.sin(i / n * TAU), z]);

function injection() { // nozzle, barrel, heater bands, hopper
  const P = new Part(), y = YA;
  P.join(cyl([.40, y, 0], [.62, y, 0], .055, STEEL, { n: 24, r2: .12 })).join(cyl([.62, y, 0], [3.0, y, 0], .125, STEEL, { n: 32 }));
  for (let i = 0; i < 6; i++) { const x = .78 + i * .30; P.join(cyl([x, y, 0], [x + .21, y, 0], .185, i === 5 ? DARK : COBALT, { n: 36 })).join(box(x + .105, y + .17, 0, .11, .09, .12, DARK)); }
  P.join(cyl([2.62, y, 0], [2.84, y, 0], .23, STEEL, { n: 32 }));
  const ring = (Y, r) => Array.from({ length: 72 }, (_, i) => [2.73 + r * Math.cos(i / 72 * TAU), Y, r * Math.sin(i / 72 * TAU)]);
  P.join(loft([ring(y + .2, .10), ring(y + .36, .10), ring(y + .74, .40), ring(y + 1.12, .40), ring(y + 1.12, .43), ring(y + 1.17, .43)], { mat: STEEL }));
  P.join(box(3.36, y - .42, 0, .74, .84, .92, W)).join(cyl([3.73, y, 0], [4.02, y, 0], .24, DARK, { n: 28 })); P.ink([[3.06, y - .32, .461], [3.66, y - .32, .461], [3.66, y + .32, .461], [3.06, y + .32, .461]], [0, 0, 1], true); for (let i = 0; i < 4; i++) P.ink([[3.14, y - .24 + i * .07, .4611], [3.58, y - .24 + i * .07, .4611]], [0, 0, 1]); forge(P, .0046, (a, b) => [3.36 + a, y + .165 + b, .4625], [0, 0, 1], COBALT);
  P.join(box(2.2, .99, 0, 3.1, .22, .84, GREY)); for (const x of [1.0, 1.9, 2.73]) P.join(box(x, 1.21, 0, .16, y - .15 - 1.21, .26, DARK));
  for (const z of [-.3, .3]) P.join(cyl([.38, 1.55, z], [2.9, 1.55, z], .045, STEEL, { n: 16 }));
  return P;
}
/* The mold, plate by plate, so it can come apart like an exploded drawing.
   Core half: origin at the moving platen face, body toward +x. Cavity half: origin at the fixed platen face, body toward -x. */
function movingPlaten() {
  const P = new Part();
  P.join(loft([rrectX(-.36, 2.2, 2.2, .2, 4), rrectX(0, 2.2, 2.2, .2, 4)], { mat: W })); P.ink(rrectX(.001, 1.9, 1.9, .12, 4), [1, 0, 0], true); P.ink(rrectX(-.361, 1.9, 1.9, .12, 4), [-1, 0, 0], true);
  for (const y of [-.86, .86]) for (const z of [-.86, .86]) P.join(cyl([-.46, y, z], [.06, y, z], .14, GREY, { n: 28 }));
  P.join(cyl([-2.5, 0, 0], [-.36, 0, 0], .17, STEEL, { n: 28 })).join(cyl([-.48, 0, 0], [-.36, 0, 0], .30, GREY, { n: 32 }));
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) P.ink([[.0012, -.72 + i * .36, s * .93], [.0012, -.62 + i * .36, s * .93]], [1, 0, 0]);
  return P;
}
const holes = (P, x, r, n, size, face, off = 0) => { for (let i = 0; i < n; i++) { const a = off + i / n * TAU; P.ink(circleX(x, size, 24, [r * Math.cos(a), r * Math.sin(a)]), [face, 0, 0], true); } };
function coreClamp() {
  const P = new Part(); P.join(cyl([0, 0, 0], [.12, 0, 0], .80, GREY, { n: 84, bore: .12 })); for (const r of [.785, .60, .59, .30]) P.ink(circleX(.1206, r, 144), [1, 0, 0], true); for (const r of [.785, .20]) P.ink(circleX(-.0006, r, 144), [-1, 0, 0], true);
  holes(P, .1207, .69, 16, .026, 1, .2); holes(P, .1207, .69, 16, .014, 1, .2); holes(P, .1207, .45, 8, .034, 1); holes(P, -.0007, .69, 16, .026, -1, .2); rim(P, .02, .10, .80, 24); ports(P, .06, .80, 4, 0); return P;
}
function coreSpacer() { const P = new Part(); P.join(cyl([.12, 0, 0], [.16, 0, 0], .725, DARK, { n: 84, bore: .52 })); for (const r of [.71, .535]) P.ink(circleX(.1606, r, 144), [1, 0, 0], true); holes(P, .1607, .625, 12, .022, 1); return P; }
function ejector() { // plate with its pins
  const P = new Part(); P.join(cyl([.122, 0, 0], [.150, 0, 0], .50, GREY, { n: 60, bore: .07 })); for (const r of [.485, .30, .20]) P.ink(circleX(.1506, r, 96), [1, 0, 0], true);
  for (let i = 0; i < 12; i++) { const [, y, z] = polar(0, i % 2 ? .40 : .25, i / 12 * TAU + .13); P.join(cyl([.15, y, z], [.436, y, z], i % 2 ? .017 : .011, STEEL, { n: 12 })); P.ink(circleX(.1507, .034, 14, [y, z]), [1, 0, 0], true); } return P;
}
function corePlate() {
  const P = new Part(); P.join(cyl([.16, 0, 0], [.40, 0, 0], .80, STEEL, { n: 84, bore: .465 }));
  for (const r of [.785, .690, .680]) P.ink(circleX(.4006, r, 144), [1, 0, 0], true); for (const r of [.785, .52]) P.ink(circleX(.1594, r, 144), [-1, 0, 0], true); holes(P, .1593, .66, 16, .026, -1, .1);
  for (let i = 0; i < 24; i++) bolt(P, .40, .735, (i + .5) / 24 * TAU, i % 3 === 1 ? .026 : .034);
  for (let i = 0; i < 120; i++) { const a = i / 120 * TAU; P.ink([polar(.4006, i % 10 ? .772 : .762, a), polar(.4006, .785, a)], [1, 0, 0]); }
  rim(P, .18, .38, .80, 60); ports(P, .28, .80, 8, .39);
  for (let i = 0; i < 4; i++) { const [, y, z] = polar(0, .735, Math.PI / 4 + i * Math.PI / 2); P.join(cyl([.40, y, z], [.90, y, z], .046, STEEL, { n: 24 })).join(cyl([.90, y, z], [.95, y, z], .046, STEEL, { n: 24, r2: .028 })).join(cyl([.40, y, z], [.43, y, z], .072, DARK, { n: 24 })); }
  return P;
}
function coreInsert() { // the core: the inside of the part
  const P = new Part(); P.join(cyl([.17, 0, 0], [.44, 0, 0], .455, STEEL, { n: 72 })); for (const r of [.445, .40, .392]) P.ink(circleX(.4406, r, 144), [1, 0, 0], true);
  for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU; P.ink(circleX(.4407, .014, 12, [.42 * Math.cos(a), .42 * Math.sin(a)]), [1, 0, 0], true); } rim(P, .19, .42, .455, 32); for (const r of [.44, .36, .12]) P.ink(circleX(.1694, r, 96), [-1, 0, 0], true); holes(P, .1693, .24, 6, .03, -1);
  P.join(loft([rrectX(.44, .330, .250, .05), rrectX(.46, .330, .250, .05), rrectX(.780, .300, .220, .05), rrectX(.800, .276, .196, .05)], { mat: STEEL })); P.ink(rrectX(.8008, .22, .14, .03), [1, 0, 0], true);
  for (const z of [-.09, 0, .09]) for (const s of [1, -1]) P.ink([[.47, s * .1256, z], [.77, s * .1112, z]], [.05, s, 0]);
  return P;
}
function ringGear() { // stripper ring, turns slowly around the core
  const P = new Part(), n = 60, L = (x, r0, r1) => Array.from({ length: n * 4 }, (_, i) => polar(x, (i % 4 === 1 || i % 4 === 2) ? r1 : r0, (i + .5) / (n * 4) * TAU));
  P.join(cyl([.402, 0, 0], [.47, 0, 0], .635, GREY, { n: 84, bore: .475 })).join(loft([L(.405, .637, .662), L(.445, .637, .662)], { mat: DARK }).tiny());
  for (const r of [.625, .612, .498, .487]) P.ink(circleX(.4706, r, 144), [1, 0, 0], true); for (const r of [.625, .49]) P.ink(circleX(.4014, r, 144), [-1, 0, 0], true);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; bolt(P, .47, .555, a, .032); P.ink(circleX(.4707, .013, 12, [.555 * Math.cos(a + .26), .555 * Math.sin(a + .26)]), [1, 0, 0], true); }
  for (let i = 0; i < 6; i++) { const a0 = i / 6 * TAU + .08, arc = (r, d) => Array.from({ length: 9 }, (_, k) => polar(.4706, r, a0 + d * (k / 8) * .36)); P.ink([...arc(.598, 1), ...arc(.587, 1).reverse()], [1, 0, 0], true); }
  return P;
}
function cavityPlate() {
  const P = new Part(), n = 72 * DETAIL;
  P.join(loft([circleX(-.16, .80, n), circleX(-.62, .80, n), rrectX(-.62, .604, .424, .065, 18 * DETAIL - 1), rrectX(-.27, .555, .375, .055, 18 * DETAIL - 1)], { mat: STEEL }));
  for (const r of [.785, .665, .655]) P.ink(circleX(-.6206, r, 144), [-1, 0, 0], true); P.ink(rrectX(-.6206, .70, .52, .09), [-1, 0, 0], true); for (const r of [.785, .60, .46]) P.ink(circleX(-.1594, r, 144), [1, 0, 0], true); holes(P, -.1593, .70, 20, .022, 1); for (const y of [-.10, .10]) for (const z of [-.17, .17]) for (const r of [.045, .026]) P.ink(circleX(-.1593, r, 18, [y, z]), [1, 0, 0], true);
  for (let i = 0; i < 24; i++) bolt(P, -.62, .735, (i + .5) / 24 * TAU, i % 3 === 1 ? .026 : .034, -1);
  for (let i = 0; i < 4; i++) { const [, y, z] = polar(0, .735, Math.PI / 4 + i * Math.PI / 2); P.join(cyl([-.645, y, z], [-.60, y, z], .078, DARK, { n: 24, bore: .048 })); }
  rim(P, -.58, -.20, .80, 60); ports(P, -.30, .80, 8, .39); ports(P, -.48, .80, 8, .78); return P;
}
function manifold() { // the hot runner: molten resin splits here on its way to the cavity
  const P = new Part(); P.join(cyl([-.16, 0, 0], [-.12, 0, 0], .725, DARK, { n: 84, bore: .56 })); for (const r of [.71, .575]) { P.ink(circleX(-.1194, r, 144), [1, 0, 0], true); P.ink(circleX(-.1606, r, 144), [-1, 0, 0], true); } holes(P, -.1193, .64, 12, .022, 1); holes(P, -.1607, .64, 12, .022, -1);
  P.join(box(-.14, -.052, 0, .034, .104, 1.10, COBALT)); for (const z of [-.17, .17]) { P.join(box(-.14, -.16, z, .034, .32, .09, COBALT)); for (const y of [-.10, .10]) P.join(cyl([-.158, y, z], [-.262, y, z], .030, STEEL, { n: 16, r2: .018 })); } P.join(cyl([-.122, 0, 0], [-.085, 0, 0], .062, STEEL, { n: 24, bore: .02 })); return P;
}
function cavityClamp() {
  const P = new Part(); P.join(cyl([-.12, 0, 0], [0, 0, 0], .80, GREY, { n: 84, bore: .07 })).join(cyl([0, 0, 0], [.05, 0, 0], .16, STEEL, { n: 40, bore: .05 })); for (const r of [.785, .60, .59, .24]) P.ink(circleX(.0006, r, 144), [1, 0, 0], true); for (const r of [.785, .60]) P.ink(circleX(-.1206, r, 144), [-1, 0, 0], true);
  for (let i = 0; i < 16; i++) bolt(P, 0, .69, (i + .5) / 16 * TAU, .034); holes(P, .0007, .45, 8, .034, 1); holes(P, .0506, .11, 6, .013, 1); rim(P, -.10, -.02, .80, 24); return P;
}
// cooling channels and the resin path, drawn as light inside the steel
function coolant() { const P = new Part(); for (const [x, r] of [[.24, .58], [.32, .58], [.24, .33], [.32, .33]]) P.ink(circleX(x, r, 96), [1, 0, 0], true, 1); return P; }
function resin() {
  const P = new Part(), g = [0, 1, 0];
  for (const r of [.03, .07]) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, pts = []; for (let x = 2.7; x >= .5; x -= .1) pts.push([x, r * Math.cos(a + x * 3.2), r * Math.sin(a + x * 3.2)]); P.ink(pts, g, false, 1); }
  for (const z of [-.17, .17]) for (const y of [-.10, .10]) for (const j of [-.012, .012]) P.ink([[.5, j, j], [-.14, j, j], [-.14, j, z + j], [-.14, y + j, z + j], [-.27, y + j, z + j]], g, false, 1);
  return P;
}

/* ---------- the part: a one-piece patio chair. Origin on the seat and +y is up out of it, so the robots hold it by the seat ---------- */
export const SIZE = .85, HOLD = .352 * SIZE, NEST = .088; // drawn size to size on the line, seat above the belt, how far each stacked chair sits above the last
function piece() { const P = new Part().join(SHAPES.chair(), [SIZE, 0, 0, 0, 0, SIZE, 0, 0, 0, 0, SIZE, 0, 0, -HOLD, 0, 1]), n = (A, i) => { const l = Math.hypot(A[i], A[i + 1], A[i + 2]) || 1; for (let k = 0; k < 3; k++) A[i + k] /= l; }; for (let i = 3; i < P.f.length; i += 7) n(P.f, i); for (let i = 6; i < P.e.length; i += 16) { n(P.e, i); n(P.e, i + 3); } return P; }

/* ---------- robots ---------- */
export const ARM = { L1: 1.42, L2: 1.34, hs: .50, tool: .27 };
const R = {
  cart() {
    const P = new Part(), w = 1.02, d = .82, h = .85; P.join(box(0, h - .06, 0, w, .06, d, STEEL)).join(box(0, .10, 0, w, .06, d, W));
    for (const x of [-1, 1]) for (const z of [-1, 1]) P.join(box(x * (w / 2 - .03), .16, z * (d / 2 - .03), .06, h - .22, .06, W)).join(cyl([x * .40, .05, z * .30 - .02], [x * .40, .05, z * .30 + .02], .05, BLACK, { n: 14 }));
    P.join(box(0, .17, 0, w - .06, h - .24, d - .06, COBALT)); const z = d / 2 - .029, x = w / 2 - .029;
    forge(P, .0060, (a, b) => [a, .48 + b, z], [0, 0, 1]); forge(P, .0050, (a, b) => [x, .48 + b, -a], [1, 0, 0]); forge(P, .0060, (a, b) => [-a, .48 + b, -z], [0, 0, -1]); forge(P, .0050, (a, b) => [-x, .48 + b, a], [-1, 0, 0]);
    P.join(box(0, h - .083, z + .012, w - .10, .014, .012, SKY)).join(box(x + .012, h - .083, 0, .012, .014, d - .10, SKY));
    for (const s of [-1, 1]) { P.join(box(s * .30, .245, z + .012, .13, .012, .016, STEEL)); P.ink([[s * .43, .20, z + .0008], [s * .43, .70, z + .0008]], [0, 0, 1]); }
    P.join(cyl([-.40, h, .27], [-.40, h + .24, .27], .012, STEEL, { n: 10 })).join(box(-.40, h + .22, .285, .24, .165, .018, DARK)); P.join(sheet([[[-.505, h + .235, .2945], [-.295, h + .235, .2945], [-.295, h + .37, .2945], [-.505, h + .37, .2945]]], SKY)); P.join(cyl([.42, h, .30], [.42, h + .035, .30], .030, DARK, { n: 18 })).join(cyl([.42, h + .035, .30], [.42, h + .055, .30], .024, COBALT, { n: 18 }));
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; P.join(cyl([.215 * Math.cos(a), h + .05, .215 * Math.sin(a)], [.215 * Math.cos(a), h + .058, .215 * Math.sin(a)], .010, STEEL, { n: 8 })); }
    P.join(cyl([0, h, 0], [0, h + .05, 0], .24, DARK, { n: 32 })).join(cyl([0, h + .05, 0], [0, h + .20, 0], .19, W, { n: 36 })).join(cyl([0, h + .20, 0], [0, h + .23, 0], .193, COBALT, { n: 36 })); return P;
  },
  waist() { const P = new Part(); P.join(cyl([0, .23, 0], [0, .38, 0], .185, W, { n: 36, r2: .165 })).join(cyl([-.19, .5, 0], [.17, .5, 0], .165, W, { n: 36 })).join(cyl([.17, .5, 0], [.195, .5, 0], .167, COBALT, { n: 36 })).join(cyl([-.215, .5, 0], [-.19, .5, 0], .13, DARK, { n: 36 })); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; P.join(cyl([-.220, .5 + .108 * Math.cos(a), .108 * Math.sin(a)], [-.215, .5 + .108 * Math.cos(a), .108 * Math.sin(a)], .009, STEEL, { n: 8 })); } forge(P, .0019, (a, b) => [-.2162, .5 + b, a], [-1, 0, 0]); P.join(cyl([0, .375, 0], [0, .39, 0], .172, DARK, { n: 36 })); return P; },
  link(L, r0, r1, rj, wj) { const P = new Part(), ring = (y, r) => Array.from({ length: 60 }, (_, i) => [r * Math.cos(i / 60 * TAU), y, r * Math.sin(i / 60 * TAU)]); P.join(loft([ring(.04, r0 * .92), ring(.16, r0), ring(L * .55, lerp(r0, r1, .55) * .96), ring(L - .14, r1), ring(L - .03, r1 * .94)], { mat: W, crease: .80 })); P.join(cyl([0, .20, 0], [0, .235, 0], r0 * 1.03, COBALT, { n: 30 })).join(cyl([0, L - .17, 0], [0, L - .155, 0], r1 * 1.015, DARK, { n: 30 }));
    const back = (y) => -(lerp(r0, r1, clamp((y - .16) / (L - .30))) * (y > .3 && y < L - .3 ? .985 : 1) + .030), H = [.30, .52, L * .5, L - .46, L - .27]; for (let i = 0; i < 4; i++) P.join(cyl([0, H[i], back(H[i])], [0, H[i + 1], back(H[i + 1])], .017, BLACK, { n: 12 })); for (const y of [.42, L * .5, L - .38]) P.join(box(0, y - .02, back(y) + .012, .062, .04, .052, GREY));
    for (const s of [-1, 1]) { const a = Math.PI / 2 * s, rr = lerp(r0, r1, .3) + .0008; P.ink(Array.from({ length: 9 }, (_, i) => [s * rr * Math.cos((i / 8 - .5) * 1.1), L * .30, rr * Math.sin((i / 8 - .5) * 1.1)]), [s, 0, 0]); } P.join(cyl([-wj, L, 0], [wj, L, 0], rj, W, { n: 32 })).join(cyl([wj, L, 0], [wj + .022, L, 0], rj * 1.01, COBALT, { n: 32 })).join(cyl([-wj - .02, L, 0], [-wj, L, 0], rj * .78, DARK, { n: 32 })); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5; P.join(cyl([-wj - .024, L + rj * .64 * Math.cos(a), rj * .64 * Math.sin(a)], [-wj - .02, L + rj * .64 * Math.cos(a), rj * .64 * Math.sin(a)], rj * .06, STEEL, { n: 8 })); } forge(P, rj * .0125, (a, b) => [-wj - .0212, L + b, a], [-1, 0, 0]); P.ink(circleX(-wj - .0205, rj * .72, 32, [L, 0]), [-1, 0, 0], true); return P; },
  hand() { const P = new Part(); P.join(cyl([0, -.02, 0], [0, .09, 0], .078, W, { n: 28 })).join(cyl([0, .09, 0], [0, .11, 0], .080, COBALT, { n: 28 })).join(cyl([0, .11, 0], [0, .155, 0], .055, DARK, { n: 24 })).join(cyl([0, .118, 0], [0, .128, 0], .058, SKY, { n: 24 })).join(box(0, .186, 0, .10, .034, .075, DARK)).join(box(0, .155, 0, .44, .030, .055, GREY)).join(box(-.17, .160, 0, .04, .030, .26, GREY)).join(box(.17, .160, 0, .04, .030, .26, GREY)); for (const x of [-.17, .17]) for (const z of [-.10, .10]) P.join(cyl([x * .28, .203, z * .30], [x, .197, z * .92], .008, BLACK, { n: 8 })).join(cyl([x, .185, z], [x, .235, z], .016, STEEL, { n: 12 })).join(cyl([x, .235, z], [x, .27, z], .022, BLACK, { n: 16, r2: .038 })); return P; }
};
export function reach(base, p, n, long) { // p: grip point, n: outward normal of the gripped face
  const Wp = add(p, n, ARM.tool), S = add(base, [0, .85 + ARM.hs, 0]), d = sub(Wp, S), r = Math.hypot(d[0], d[2]) || 1e-4, h = [d[0] / r, 0, d[2] / r], side = [h[2], 0, -h[0]], D = Math.min(len(d), ARM.L1 + ARM.L2 - .002);
  const a = Math.atan2(d[1], r) + Math.acos(clamp((ARM.L1 ** 2 + D * D - ARM.L2 ** 2) / (2 * ARM.L1 * D), -1, 1)), u1 = add(mul(h, Math.cos(a)), [0, Math.sin(a), 0]), E = add(S, u1, ARM.L1), u2 = unit(sub(Wp, E)), t = mul(n, -1);
  return { waist: basis(side, [0, 1, 0], h, add(base, [0, .85, 0])), upper: basis(side, u1, cross(side, u1), S), fore: basis(side, u2, cross(side, u2), E), hand: basis(long, t, cross(long, t), Wp) };
}

/* ---------- conveyor, camera gate, pallet truck ---------- */
export const BELT = { z: 2.2, y: .95, x0: .05, x1: 6.05, first: .55, pitch: 1.7 }, GATE = BELT.first + BELT.pitch;
function conveyor() {
  const P = new Part(), { x0, x1, z, y } = BELT, L = x1 - x0, c = (x0 + x1) / 2;
  for (const s of [-1, 1]) { P.join(box(c, y - .17, z + s * .40, L, .16, .06, STEEL)).join(box(c, y - .01, z + s * .425, L, .05, .025, W)); for (let i = 0; i < 13; i++) P.ink(circleY(x0 + .25 + i * .46, y - .09, z + s * .4306, .018), [0, 0, s], true); }
  for (let x = x0 + .06; x < x1; x += .115) P.join(cyl([x, y - .035, z - .37], [x, y - .035, z + .37], .034, GREY, { n: 12 }));
  for (const x of [.35, 1.7, 3.1, 4.5, 5.8]) { for (const s of [-1, 1]) P.join(box(x, .03, z + s * .40, .07, y - .20, .06, STEEL)).join(box(x, 0, z + s * .40, .16, .03, .14, DARK)); P.join(box(x, .30, z, .05, .05, .76, GREY)); }
  P.join(box(5.0, y - .36, z, .42, .18, .34, COBALT)); P.join(box(x1 + .02, y - .03, z, .04, .16, .74, DARK));
  return P;
}
export const EYE = 1.98; // height of the camera's lens
function gate() {
  const P = new Part(), x = GATE, z = BELT.z, h = EYE;
  for (const s of [-1, 1]) P.join(box(x, 0, z + s * .60, .14, h + .70, .12, W)).join(box(x, 0, z + s * .60, .30, .04, .26, DARK));
  P.join(box(x, h + .58, z, .16, .14, 1.32, W)).join(box(x, h + .40, z, .14, .18, .20, DARK)).join(box(x, h + .14, z, .24, .27, .22, W)); P.ink([[x - .07, h + .20, z + .1106], [x + .07, h + .20, z + .1106], [x + .07, h + .35, z + .1106], [x - .07, h + .35, z + .1106]], [0, 0, 1], true);
  P.join(cyl([x, h + .14, z], [x, h + .08, z], .085, DARK, { n: 28 })).join(cyl([x, h + .08, z], [x, h, z], .070, BLACK, { n: 28, r2: .080 })).join(cyl([x, h + .005, z], [x, h - .002, z], .060, SKY, { n: 28 }));
  P.join(cyl([x, h - .02, z], [x, h - .06, z], .19, W, { n: 40, bore: .13 })); for (const s of [-1, 1]) P.join(box(x, h - .02, z + s * .36, .05, .03, .36, GREY));
  P.join(box(x, 1.20, z + .69, .22, .34, .06, W)); P.ink([[x - .08, 1.27, z + .7206], [x + .08, 1.27, z + .7206], [x + .08, 1.48, z + .7206], [x - .08, 1.48, z + .7206]], [0, 0, 1], true); P.ink([[x - .03, 1.37, z + .7207], [x - .008, 1.345, z + .7207], [x + .04, 1.41, z + .7207]], [0, 0, 1]);
  return P;
}
const DROP = EYE - BELT.y + .02; // the light reaches the rollers
function beam() { return sheet([[[0, 0, 0], [0, -DROP, -.38], [0, -DROP, .38]]], SKY); }
function beamEdge() { const P = new Part(); P.ink([[0, 0, 0], [0, -DROP, -.38], [0, -DROP, .38]], [1, 0, 0], true, 1); return P; }
export const PALLET = { x: 7.85, z: 2.0, y: .42 };
function truck() { // self-driving pallet truck with a pallet on its deck; origin on the floor under the pallet
  const P = new Part(), f = (y, w, d, r) => rrectY(y, w, d, r, 4);
  P.join(loft([f(.05, 1.42, .92, .16), f(.09, 1.48, .98, .18), f(.24, 1.48, .98, .18), f(.27, 1.44, .94, .16)], { mat: W })).join(loft([f(.115, 1.488, .988, .18), f(.145, 1.488, .988, .18)], { mat: COBALT })); for (const x of [-.45, .45]) for (const z of [-.44, .44]) P.join(cyl([x, .075, z - .04], [x, .075, z + .04], .075, BLACK, { n: 20 }));
  P.join(cyl([.66, .27, .36], [.66, .33, .36], .045, BLACK, { n: 20 })).join(cyl([-.66, .27, -.36], [-.66, .33, -.36], .045, BLACK, { n: 20 })); forge(P, .0030, (a, b) => [a, .19 + b * .7, .4905], [0, 0, 1]);
  for (let i = 0; i < 6; i++) P.join(box(-.46 + i * .184, .395, 0, .12, .025, .82, GREY)); for (const z of [-.36, 0, .36]) P.join(box(0, .28, z, 1.04, .115, .09, GREY));
  return P;
}
function floorInk(tape = true) {
  const P = new Part(), g = [0, 1, 0]; for (let i = -16; i <= 18; i++) { P.ink([[i, 0, -14], [i, 0, 12]], g); } for (let i = -14; i <= 12; i++) P.ink([[-16, 0, i], [18, 0, i]], g);
  return P;
}
function tape() { const P = new Part(), g = [0, 1, 0], c = (x0, z0, x1, z1, l = .42, w = .05) => { for (const [x, z, a, b] of [[x0, z0, 1, 1], [x1, z0, -1, 1], [x1, z1, -1, -1], [x0, z1, 1, -1]]) P.ink([[x, .001, z], [x + a * l, .001, z], [x + a * l, .001, z + b * w], [x + a * w, .001, z + b * w], [x + a * w, .001, z + b * l], [x, .001, z + b * l]], g, true, 1); }; c(-4.7, -1.2, 4.2, 1.15); c(-2.25, 1.55, -.75, 2.85); c(-.2, 1.45, 6.3, 2.95); c(6.85, 1.3, 8.85, 2.7); return P; }

/* ---------- the map: small factories and the standing mark ---------- */
function plant(kind) { // about .3 map units wide, origin at its centre on the ground
  const P = new Part(), T = [], q = (a, b, c, d) => T.push(...a, ...b, ...c, ...a, ...c, ...d), n = [3, 4, 2][kind], w = [.27, .34, .20][kind], d = [.17, .15, .20][kind], h = .062, r = .034, x0 = -w / 2, s = w / n, Z = [d / 2, -d / 2];
  for (let i = 0; i < n; i++) { const a = x0 + i * s, b = a + s; // sawtooth bays, one roof light each
    q([a, 0, Z[0]], [b, 0, Z[0]], [b, h, Z[0]], [a, h, Z[0]]); q([b, 0, Z[1]], [a, 0, Z[1]], [a, h, Z[1]], [b, h, Z[1]]); T.push(a, h, Z[0], b, h, Z[0], a, h + r, Z[0], b, h, Z[1], a, h, Z[1], a, h + r, Z[1]); q([a, h, Z[1]], [a, h, Z[0]], [a, h + r, Z[0]], [a, h + r, Z[1]]); q([a, h + r, Z[0]], [b, h, Z[0]], [b, h, Z[1]], [a, h + r, Z[1]]); }
  q([x0, 0, Z[1]], [x0, 0, Z[0]], [x0, h, Z[0]], [x0, h, Z[1]]); q([-x0, 0, Z[0]], [-x0, 0, Z[1]], [-x0, h, Z[1]], [-x0, h, Z[0]]); P.join(solid(T, W)); for (let i = 1; i < n; i++) P.ink([[x0 + i * s, .004, Z[0] + .0005], [x0 + i * s, h, Z[0] + .0005]], [0, 0, 1]);
  P.ink([[-.022, .001, Z[0] + .0006], [-.022, .034, Z[0] + .0006], [.022, .034, Z[0] + .0006], [.022, .001, Z[0] + .0006]], [0, 0, 1]);
  const silo = (x, z, R, H) => P.join(cyl([x, 0, z], [x, H, z], R, STEEL, { n: 14 })).join(cyl([x, H, z], [x, H + R * .7, z], R, STEEL, { n: 14, r2: R * .2 })); if (kind !== 2) { silo(-x0 + .032, -.03, .021, .115); silo(-x0 + .032, .028, .021, .098); } else silo(x0 - .03, 0, .023, .12);
  return P;
}
function standingMark(depth = .62, u = 1 / 15) { // the Forge mark as two pieces of steel, 68 x 49 units
  const P = new Part(), pt = ([x, y], z) => [(x - 34) * u, (24.5 - y) * u, z], D = depth / 2, b = .055, T = [];
  const run = (poly, caps) => { // front and back faces, a chamfer all round, then the sides
    const n = poly.length, inset = poly.map((p, i) => { const a = poly[(i + n - 1) % n], c = poly[(i + 1) % n], e1 = unit([p[0] - a[0], p[1] - a[1], 0]), e2 = unit([c[0] - p[0], c[1] - p[1], 0]), n1 = [-e1[1], e1[0]], n2 = [-e2[1], e2[0]], k = 1 + n1[0] * n2[0] + n1[1] * n2[1], g = b / u; return [p[0] + (n1[0] + n2[0]) / k * g, p[1] + (n1[1] + n2[1]) / k * g]; });
    for (const s of [1, -1]) { for (const c of caps) { const v = c.map((i) => pt(inset[i], s * D)); for (let i = 1; i < v.length - 1; i++) s > 0 ? T.push(...v[0], ...v[i + 1], ...v[i]) : T.push(...v[0], ...v[i], ...v[i + 1]); } for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = pt(poly[i], s * (D - b)), B = pt(poly[j], s * (D - b)), a = pt(inset[i], s * D), c = pt(inset[j], s * D); s > 0 ? quad3(T, A, a, c, B) : quad3(T, B, c, a, A); } }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad3(T, pt(poly[i], -D + b), pt(poly[i], D - b), pt(poly[j], D - b), pt(poly[j], -D + b)); }
  };
  run(FORGE.bar, [[0, 1, 2, 3]]); run(FORGE.peak, [[0, 1, 4, 5], [1, 2, 3, 4]]); P.join(solid(T, W, .96)); return P;
}
const quad3 = (T, a, b, c, d) => T.push(...a, ...b, ...c, ...a, ...c, ...d);
function outline(lines) { const P = new Part(); for (const l of lines) { const p = []; for (let i = 0; i < l.length; i += 2) p.push([l[i] / 1000, .001, l[i + 1] / 1000]); P.ink(p, [0, 1, 0], false, 1); } return P; }
function arcs(from, to, wide) { // each one rises off a factory and comes down at a store; the pen runs along its length
  const P = new Part(); for (const b of to) { const d = Math.hypot(b[0] - from[0], b[1] - from[1]), n = 32, wall = Math.min(.5, wide / d), a = [lerp(from[0], b[0], wall), lerp(from[1], b[1], wall)], p = (t) => [lerp(a[0], b[0], t), lerp(.05, .004, t) + Math.sin(t * Math.PI) * d * .34, lerp(a[1], b[1], t)]; P.ink(Array.from({ length: n + 1 }, (_, i) => p(i / n)), [0, 1, 0], false, 1); } for (let i = 13; i < P.e.length; i += 16) P.e[i] = 0; return P;
}
function stores(to) { const P = new Part(); for (const b of to) for (const r of [.030, .012]) P.ink(Array.from({ length: 16 }, (_, i) => [b[0] + r * Math.cos(i / 16 * TAU), .003, b[1] + r * Math.sin(i / 16 * TAU)]), [0, 1, 0], true, 1); for (let i = 13; i < P.e.length; i += 16) P.e[i] = 0; return P; }
const KEY = [0, 6, 14, 29, 17, 5, 15, 27, 26, 34, 36, 42, 44, 12]; // a handful of illustrative places, spread from coast to coast
export function buildMap(D, us) {
  const sites = KEY.map((i) => [us.PLANTS[i * 2] / 1000, us.PLANTS[i * 2 + 1] / 1000]), dots = us.DOTS.map((v) => v / 1000), hubs = [0, 4, 7, 2, 10, 5, 12, 8];
  const near = (h) => { const [x, z] = sites[h], out = []; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + h * .7, r = .42 + .62 * ((i * 7 + h * 3) % 11) / 11, tx = x + r * Math.cos(a), tz = z + r * Math.sin(a); let best = 1, at = null; for (let k = 0; k < dots.length; k += 2) { const d = Math.hypot(dots[k] - tx, dots[k + 1] - tz); if (d < best) { best = d; at = [dots[k], dots[k + 1]]; } } if (best < .11 && !out.some((o) => Math.hypot(o[0] - at[0], o[1] - at[1]) < .16)) out.push(at); } return out; };
  return { hubs: hubs.map((h) => { const to = near(h); return { at: sites[h], order: h, arcs: D.upload(arcs(sites[h], to, h ? .24 : .31)), stores: D.upload(stores(to)) }; }), dots: D.uploadDots(dots), borders: D.upload(outline(us.BORDERS)), coast: D.upload(outline(us.COAST)), plants: [0, 1, 2].map((k) => D.upload(plant(k))), sites, mark: D.upload(standingMark()) };
}

/* ---------- build once, then pose every frame ---------- */
export function buildLine(D) {
  const up = (p) => D.upload(p);
  const G = { bed: up(pressBed()), platens: up(platens()), inj: up(injection()), platen: up(movingPlaten()), cClamp: up(coreClamp()), cSpacer: up(coreSpacer()), cEject: up(ejector()), cPlate: up(corePlate()), ring: up(ringGear()), cCore: up(coreInsert()), vPlate: up(cavityPlate()), vMan: up(manifold()), vClamp: up(cavityClamp()), cool: up(coolant()), resin: up(resin()), piece: up(piece()), cart: up(R.cart()), waist: up(R.waist()), upper: up(R.link(ARM.L1, .125, .108, .135, .17)), fore: up(R.link(ARM.L2, .105, .082, .092, .125)), hand: up(R.hand()), belt: up(conveyor()), gate: up(gate()), beam: up(beam()), beamEdge: up(beamEdge()), truck: up(truck()), grid: up(floorInk()), tape: up(tape()) };
  const still = (g, m = I()) => ({ g, m }), M = move(CLOSED, YA, 0), V = move(0, YA, 0); // daylight between the machines, with the press closed and the robots standing by
  D.bake([still(G.bed), still(G.platens), still(G.inj), still(G.belt), still(G.gate), still(G.cart, move(...RB1)), still(G.cart, move(...RB2)), still(G.truck, move(PALLET.x, 0, PALLET.z)), ...['platen', 'cClamp', 'cSpacer', 'cEject', 'cPlate', 'ring', 'cCore'].map((k) => still(G[k], M)), ...['vPlate', 'vMan', 'vClamp'].map((k) => still(G[k], V))], [1.6, 1.4, .6], 7.4);
  for (const [k, y, r] of [['piece', .04, .62], ['waist', .4, .6], ['upper', .7, 1], ['fore', .7, .95], ['hand', .12, .35]]) D.bake([still(G[k])], [0, y, 0], r, .05, 4, true);
  return G;
}

const CLOSED = -1.08, OPEN = -2.35, RB1 = [-1.5, 0, 2.2], RB2 = [6.45, 0, .82];
const ez = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const bez = (a, b, c, d, t) => { const s = 1 - t; return [0, 1, 2].map((i) => s * s * s * a[i] + 3 * s * s * t * b[i] + 3 * s * t * t * c[i] + t * t * t * d[i]); };
export const pressAt = (u) => lerp(CLOSED, OPEN, ez((u - .52) / .08) - ez((u - .83) / .08));
const partFrame = (p, th) => basis([0, 0, 1], [Math.cos(th), Math.sin(th), 0], [-Math.sin(th), Math.cos(th), 0], p);

// Each move starts before the last one has finished, so the arm rounds its corners and only stops where it has to: at the part and at the belt.
const along = (from, ...moves) => { const p = [...from]; let a = from; for (const [to, k] of moves) { for (let i = 0; i < 3; i++) p[i] += (to[i] - a[i]) * k; a = to; } return p; };
export function arm1(u) { // press to belt
  const pick = [OPEN + .815, YA, 0], pre = [-1.10, YA, 0], wait = [-1.02, YA + .02, 1.32], over = [BELT.first, 1.80, BELT.z], put = [BELT.first, BELT.y + HOLD, BELT.z], H = Math.PI / 2, s = (a, b) => ez((u - a) / (b - a)); if (u >= .968) u -= 1;
  const swing = (t) => sub(bez(wait, [-.55, 2.42, 1.75], [.25, 2.25, 2.05], over, t), wait); let p, th = 0;
  if (u < .30) { const t = 1 - s(.004, .170); p = add(add(wait, swing(t)), mul(sub(put, over), 1 - s(-.030, .030))); th = H * smooth(.15, .9, t); }
  else if (u < .708) p = along(wait, [pre, s(.566, .676)], [pick, s(.654, .703)]);
  else { const t = s(.798, .934); p = add(add(along(pick, [pre, s(.710, .758)], [wait, s(.738, .832)]), swing(t)), mul(sub(put, over), s(.906, .963))); th = H * smooth(.15, .9, t); }
  return { p, th, hold: u >= .705 };
}
export function arm2(u, level) { // belt to pallet
  const put = [PALLET.x, PALLET.y + HOLD + level * NEST, PALLET.z], over2 = [PALLET.x, 1.95, PALLET.z], pick = [BELT.first + 3 * BELT.pitch, BELT.y + HOLD, BELT.z], over = [pick[0], 1.85, pick[2]], s = (a, b) => ez((u - a) / (b - a)), swing = (t) => sub(bez(over, [6.1, 2.25, 2.55], [7.2, 2.35, 2.45], over2, t), over); let p;
  if (u < .436) p = along(over, [pick, s(.350, .426)]); else if (u < .704) p = add(add(along(pick, [over, s(.440, .512)]), swing(s(.482, .630))), mul(sub(put, over2), s(.596, .694))); else p = add(add(over, swing(1 - s(.742, .915))), mul(sub(put, over2), 1 - s(.712, .792)));
  return { p, hold: u >= .432 && u < .705 };
}
export const CYCLE = 9; // seconds from one part to the next
const robotItems = (G, base, q, th, extra = {}) => { const k = reach(base, q.p, [Math.cos(th), Math.sin(th), 0], [0, 0, 1]); return [{ g: G.cart, m: move(...base), ...extra }, { g: G.waist, m: k.waist, ...extra }, { g: G.upper, m: k.upper, ...extra }, { g: G.fore, m: k.fore, ...extra }, { g: G.hand, m: k.hand, ...extra }]; };

// Mold plates at platen position mx, pulled apart by e (0 closed up, 1 fully exploded between the platens)
// e 0: closed up, 1: pulled apart between the platens, 2: spread wide for the opening drawing
export const APART = { cClamp: [0, -1.10], cSpacer: [.15, -.72], cEject: [.27, -.42], cPlate: [.72, .16], ring: [.98, .86], cCore: [1.20, 1.42], vPlate: [-.36, .78], vMan: [-.19, 1.26], vClamp: [0, 1.66] };
export function poseMold(G, mx, e, turn = 0, extra = {}) {
  const X = (k) => { const x = typeof e === 'function' ? e(k) : e; return move((k[0] === 'v' ? 0 : mx) + (x <= 1 ? APART[k][0] * x : lerp(APART[k][0], APART[k][1], x - 1)), YA, 0); }, it = Object.keys(APART).map((k) => ({ key: k, g: G[k], m: k === 'ring' ? mm(X(k), rotX(turn)) : X(k), ...extra })); it.unshift({ key: 'platen', g: G.platen, m: move(mx, YA, 0), ...extra }); return it;
}
// Everything in the cell at time t (seconds). Returns draw items plus anchors for labels.
export function poseLine(G, t, o = {}) {
  const c = Math.floor(t / CYCLE), u = t / CYCLE - c, mx = o.press ?? pressAt(u), M = move(mx, YA, 0), a1 = arm1(u), e = ez((u - .02) / .28), items = [];
  items.push({ g: G.bed, m: I() }, { g: G.platens, m: I() }, { g: G.inj, m: I() }, ...poseMold(G, mx, 0, t * .22));
  if (u > .505 && !a1.hold && u < .72) items.push({ g: G.piece, m: partFrame([mx + .815, YA, 0], 0) });
  items.push(...robotItems(G, RB1, a1, a1.th)); if (a1.hold) items.push({ g: G.piece, m: partFrame(a1.p, a1.th) });
  items.push({ g: G.belt, m: I() }, { g: G.gate, m: I() });
  const H = Math.PI / 2, y = BELT.y + HOLD, slot = (s) => BELT.first + BELT.pitch * s; if (u >= .968) items.push({ g: G.piece, m: partFrame([slot(0), y, BELT.z], H) });
  const n = c % 6, a2 = arm2(u, n); for (let q = 0; q < 3; q++) { const X = slot(q + e); if (q === 2 && u >= .432) continue; items.push({ g: G.piece, m: partFrame([X, y, BELT.z], H), cut: q === 0 && o.cut ? o.cut : undefined }); }
  items.push(...robotItems(G, RB2, a2, H)); if (a2.hold) items.push({ g: G.piece, m: partFrame(a2.p, H) });
  const go = n === 5 ? ez((u - .78) / .22) * 7 : 0, come = n === 0 ? (1 - ez(u / .26)) * -7 : 0, dx = go || come, stack = n + (u >= .705 ? 1 : 0); items.push({ g: G.truck, m: move(PALLET.x + dx, 0, PALLET.z) }); for (let k = 0; k < stack; k++) items.push({ g: G.piece, m: partFrame([PALLET.x + dx, PALLET.y + HOLD + k * NEST, PALLET.z], H) });
  return { items, u, mx, scan: u > .33 && u < .47 ? (u - .33) / .14 : -1 };
}
export const FLAW = [.165, .375, -.250, .125];   // the corner of the backrest that never filled, in the part's own space
export function poseInspect(G, t, s) {
  const e = ez(s - 1), H = Math.PI / 2, y = BELT.y + HOLD, X = (k) => BELT.first + BELT.pitch * (k + e), one = (x, cut) => ({ g: G.piece, m: partFrame([x, y, BELT.z], H), cut });
  const items = [{ g: G.bed, m: I() }, { g: G.platens, m: I() }, { g: G.inj, m: I() }, ...poseMold(G, CLOSED, 0, t * .22), { g: G.belt, m: I() }, { g: G.gate, m: I() }, one(X(1), FLAW), one(X(0)), one(X(2)), { g: G.truck, m: move(PALLET.x, 0, PALLET.z) }];
  items.push(...robotItems(G, RB1, { p: [-1.02, YA + .02, 1.32] }, 0), ...robotItems(G, RB2, { p: [BELT.first + 3 * BELT.pitch, 1.85, BELT.z] }, H)); for (let k = 0; k < 3; k++) items.push({ g: G.piece, m: partFrame([PALLET.x, PALLET.y + HOLD + k * NEST, PALLET.z], H) });
  const at = X(s < 1.5 ? 1 : 0); return { items, ghost: s < 1.5 ? partFrame([X(1), y, BELT.z], H) : null, spot: [at - FLAW[2], y + FLAW[1], BELT.z + FLAW[0]] };
}
export { CLOSED, OPEN, partFrame };
