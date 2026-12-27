// What each section of the page draws, and where the camera stands.
import { Drafter, I, move, mm, rotY, lerp, lerp3, clamp, smooth, unit, add } from './engine.js?v=e7aa6522';
import { buildLine, buildMap, poseLine, poseMold, poseInspect, FLAW, PALETTE, YA, BELT, GATE, EYE, APART, CLOSED, OPEN, partFrame } from './model.js?v=128f2fcd';
import * as US from './us.js?v=3249f3fa';
import { buildProducts, PRODUCTS, SIZE } from './products.js?v=bb006079';
import { Mill, MILL } from './mill.js?v=576f92be';
import { buildRelief, TOP, DEPOT } from './relief.js?v=ca730e6b';

const COBALT = [16 / 255, 68 / 255, 208 / 255], WHITE = [1, 1, 1], PAPER = [.945, .961, .98], SKY = [.57, .90, 1];
const DARK = { paper: COBALT, lift: [.15, .37, .93], ink: WHITE, inkSolid: [.72, .82, 1], alpha: .92, alphaSolid: .5, hidden: .16, shadow: [.05, .235, .745], scan: WHITE, pal: PALETTE.map((c, i) => i === 7 ? [.97, .98, 1] : c) };
const LIGHT = { paper: PAPER, lift: WHITE, ink: COBALT, inkSolid: [.05, .13, .34], alpha: .92, alphaSolid: .4, hidden: .10, shadow: [.885, .912, .953], scan: COBALT, pal: PALETTE };
const STEEL = PALETTE.map((c, i) => i === 0 ? [.97, .98, 1] : c);
const BASE = { fog: [15, 40], lens: [0, 0, 1, 1], solid: 0, solidAll: 0, width: 1.1 };
const ez = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const ramp = (k, q) => { let i = 0; while (i < k.length - 2 && q > k[i + 1][0]) i++; const [a, u] = k[i], [b, v] = k[i + 1]; return lerp(u, v, ez((q - a) / (b - a))); };

/* A camera is described by what must fit in frame (span x tall, in meters). The free area of the layout decides how far back it stands. */
const cam = (from, to, yaw, pitch, target, span, tall, fov = .52, roll = 0) => ({ from, to, yaw, pitch, target, span, tall, fov, roll });
function track(keys, q) {
  let i = 0; while (i < keys.length - 1 && q > keys[i + 1].from) i++;
  const a = keys[i], b = keys[i + 1]; if (!b || q <= a.to) return a; const t = ez((q - a.to) / (b.from - a.to)), l = (k) => lerp(a[k], b[k], t), g = (k) => Math.exp(lerp(Math.log(a[k]), Math.log(b[k]), t));
  return { yaw: l('yaw'), pitch: l('pitch'), fov: l('fov'), roll: l('roll'), span: g('span'), tall: g('tall'), target: lerp3(a.target, b.target, t) };
}
function stand(k, area, D, look = [0, 0], amount = [.10, .06]) {
  const tan = Math.tan(k.fov / 2), w = area[2] - area[0], h = area[3] - area[1], d = Math.max(k.span / 2 / (w * tan * D.w / D.h), k.tall / 2 / (h * tan)), y = k.yaw + look[0] * amount[0], p = clamp(k.pitch + look[1] * amount[1], .02, 1.45);
  return { eye: add(k.target, [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], d), target: k.target, up: unit([k.roll, 1, 0]), fov: k.fov, shift: [area[0] + area[2] - 1, 1 - area[1] - area[3]], far: d };
}

const HERO = [cam(0, .02, .49, .44, [-.75, 2.05, 0], 5.2, 3.45, .80, .55), cam(.30, .42, .20, .25, [-1.42, 2.02, 0], 4.3, 2.9, .56), cam(.64, .84, .46, .22, [-.35, 1.85, 0], 6.4, 3.4, .56), cam(.97, 1, .30, .24, [-1.42, 2.00, 0], 3.5, 2.3, .60)];
const HERO_TALL = [cam(0, .02, .42, .40, [-.75, 2.05, 0], 3.4, 3.9, .80, .62), HERO[1], cam(.64, .84, .62, .24, [-.6, 1.8, 0], 5.0, 3.4, .56), HERO[3]];
const SHUT = { vMan: 0, cSpacer: .006, cEject: .014, vPlate: .032, cPlate: .048, cCore: .070, ring: .090 }; // one plate after another, then the two halves
const TAGS = [['Ejector pins', () => [-2.75 + APART.cEject[0] + .34, YA + .39, .06], 118, ''], ['Core plate', () => [-2.75 + APART.cPlate[0] + .28, YA + .80, 0], 62, 'wide'], ['Core', () => [-2.75 + APART.cCore[0] + .40, YA + .455, 0], 150, ''], ['Stripper ring', () => [-2.75 + APART.ring[0] + .435, YA - .655, .08], 84, 'under'], ['Cavity plate', () => [APART.vPlate[0] - .39, YA + .80, 0], 62, 'wide'], ['Hot runner', () => [APART.vMan[0] - .14, YA - .72, .05], 96, 'under wide']];

const LINE = [cam(-1, -.55, .34, .30, [2.3, 1.05, .6], 13.2, 5.4, .46), cam(.10, .86, .50, .20, [-.95, 1.72, .4], 6.0, 3.7), cam(1.12, 1.86, .16, .17, [-.85, 1.62, 1.3], 4.7, 3.5), cam(2.12, 2.86, .74, .27, [2.0, 1.36, 2.2], 3.7, 2.9), cam(3.12, 3.98, .46, .25, [6.9, 1.12, 1.8], 5.0, 3.3),
  cam(4.96, 5.86, .62, .30, [2.40, 1.52, 2.2], 2.3, 1.95, .50), cam(6.14, 6.86, .56, .19, [.35, 1.85, .2], 5.8, 3.0), cam(7.14, 8, .56, .32, [2.40, 1.50, 2.2], 2.2, 1.88, .50)];
const SWEEP = [[-1, -8], [.06, -8], [.62, -.05], [1.05, 0], [1.6, 1.05], [2.05, 1.1], [2.6, 3.25], [3.05, 3.3], [3.7, 13], [4.15, 13], [4.75, -8], [9, -8]];
const LENS = [[[4.2, 0], [4.8, 1], [9, 1]], [[5.9, 2.25], [6.5, -.55], [6.9, -.55], [7.4, 2.25]], [[5.9, 2.2], [6.5, 0], [6.9, 0], [7.4, 2.2]], [[5.9, 1.02], [6.5, 2.15], [6.9, 2.15], [7.4, 1.02]]];
const NET = [cam(-1, -.1, .20, .84, [0, 0, .10], 10.4, 5.6, .50), cam(.42, .55, -.04, .66, [0, 0, .14], 10.0, 4.9, .50), cam(1.0, 2, -.27, .53, [.12, 0, .20], 9.5, 4.7, .50)];

const SOFT = [.12, .07, .09, .08]; // how far each edge takes to melt into the paper

export class Scenes {
  constructor(canvas, aa) { this.D = new Drafter(canvas, aa); this.G = buildLine(this.D); this.M = buildMap(this.D, US); this.pulses = []; this.films = {}; }

  hero(p, area, o) {
    const { D, G } = this, tall = D.w / D.h < .95, T = o.T, e = p < .42 ? 2 - ez(p / .30) : (k) => 1 - ez((p - .425 - (SHUT[k] || 0)) / .075), shut = ez((p - .53) / .125), open = ez((p - .87) / .10), mx = lerp(lerp(-2.75, CLOSED, shut), OPEN, open), fill = smooth(.68, .84, p);
    const k = track(tall ? HERO_TALL : HERO, p), v = { ...BASE, ...DARK, ...stand(k, area, D, o.look, [.16, .10]), draw: o.intro, shadow: p > .5 ? DARK.shadow : null }; if (open > .02) v.studio = { at: [mx + .7, YA, 0], r: 2.4, cast: false }; v.gloss = 1.08; if (v.draw < 1) v.lift = lerp3(COBALT, DARK.lift, smooth(.15, .95, v.draw)); D.begin(v);
    const a1 = smooth(.24, .46, p), a2 = smooth(.40, .62, p), a3 = smooth(.48, .70, p), items = [{ g: G.grid, m: I(), faces: false, hidden: 0, alpha: .15 * a2, shadow: false }];
    if (a2 > 0) items.push({ g: G.bed, m: I(), draw: a2, faces: a2 > .6 }); if (a1 > 0) items.push({ g: G.platens, m: I(), draw: a1, faces: a1 > .7, hidden: a1 }); if (a3 > 0) items.push({ g: G.inj, m: I(), draw: a3, faces: a3 > .6 });
    items.push(...poseMold(G, mx, e, T * .16 + p * 2).filter((i) => i.key !== 'platen' || a1 > .3).map((i) => i.key === 'platen' ? { ...i, draw: a1 } : i));
    const tf = partFrame([mx + .815, YA, 0], 0); if (open > .02) items.push({ g: G.piece, m: tf, solid: 1 }); D.draw(items);
    if (fill > 0 && open < 1) { const f = fill * (1 - open); D.glow([{ g: G.piece, m: tf, color: WHITE, alpha: .34 * f, through: true }]); D.xray([{ g: G.resin, m: move(0, YA, 0), alpha: f, dash: 26, dashT: -T * 90 }, { g: G.piece, m: tf, draw: fill, alpha: .9 * f }, { g: G.cool, m: move(mx, YA, 0), alpha: .55 * f * smooth(.76, .84, p), dash: 18, dashT: T * 40 }], WHITE, 1.5); }
    return p > .27 && p < .45 && !tall || p > .28 && p < .44 ? TAGS.map((t) => D.project(t[1]())) : null;
  }

  stock() { return this.P ||= buildProducts(this.D); }
  // pile: what stands here, newest last: { k: which product, u: how far it has been built }. A line of light rises through the place. The drawing goes up with it, the finished part follows
  // close behind, and whatever stood there before is gone once the light has passed. Any number can be on the way at once.
  product(pile, spin, area, o) {
    const { D } = this, P = this.stock(), T = o.T, last = PRODUCTS.length - 1, size = (p) => p && p.k >= 0 ? SIZE[PRODUCTS[p.k]] : [0, 0], now = pile[pile.length - 1];
    const room = [0, 1].map((i) => Math.max(...(now && now.u >= 1 && now.k >= 0 ? [now] : pile.length ? pile : [{ k: 0 }]).map((p) => size(p)[i])) || SIZE[PRODUCTS[0]][i]); // room for everything in view while one gives way to the next
    const g = this.room && pile.length && !o.cut ? 1 - Math.exp(-(o.dt || 0) * 7) : 1; this.room = room.map((v, i) => this.room ? lerp(this.room[i], v, g) : v); const [x, y] = this.room;
    const v = { ...BASE, ...DARK, ...stand(cam(0, 0, .52, .27, [0, y * .49, 0], x * (D.w < 560 ? 1.05 : 1.22), y * (D.w < 560 ? 1.06 : 1.30), .46), area, D, [o.look[0] + o.turn[0] * .4, o.look[1] + o.turn[1] * .3], [.5, .16]), fog: [60, 90], width: 1.25, hidden: .15, gloss: 1.02, inkSolid: COBALT, alphaSolid: .85, studio: { at: [0, .3, 0], r: 1.15, floor: true, shade: [.030, .150, .520] } }; D.begin(v);
    const mine = pile.some((p) => p.k === last), fresh = P[PRODUCTS[last]].live; this.age = now && now.k === last && now.u >= 1 ? (this.age || 0) + Math.min(.05, Math.max(0, T - (this.then ?? T))) : mine ? this.age || 0 : 0; this.then = T; if (mine) fresh.to(this.age); else this.from = T; // it starts to change once it is complete
    const items = []; let low = 0;
    for (let j = pile.length - 1; j >= 0 && low < 90; j--) {
      const p = pile[j]; p.tall ??= Math.max(size(p)[1], size(pile[j - 1])[1]) + .10; p.took = .62 + .42 * p.tall; const lead = p.tall * .17, up = p.u >= 1 ? 99 : Math.max(.0004, smooth(0, 1, p.u) * (p.tall + lead)), done = p.u >= 1 ? 99 : up - lead;
      if (p.k >= 0 && up > low) items.push({ g: P[PRODUCTS[p.k]], m: rotY(p.k === last ? (T - (this.from ?? T)) * .18 - .46 + (p.k - spin) * .2 : T * .16 + spin * .55 + (p.k - spin) * .2 + .48), draw: 1, solid: 1, faces: done > low, band: low || up < 90 ? [low, Math.max(.0004, done)] : null, wire: low || up < 90 ? [low, up] : null, lead: up < 90 ? lead : 0, hidden: 0 });
      low = Math.max(low, up);
    }
    D.draw(items);
  }

  // q: -1 entering, 0-4 the four steps, 4-5 on the way to inspection, 5-8 inspect, adjust, verify
  line(q, area, o) {
    const { D, G } = this, T = o.T, k = this.cam || track(LINE, q), drift = [o.look[0] + Math.sin(T * .22) * .22 + o.turn[0], o.look[1] + o.turn[1]], ai = q > 4.5;
    const lens = LENS.map((l) => ramp(l, q)), ptr = !ai && o.spot ? o.spot : null, v = { ...BASE, ...LIGHT, ...stand(k, area, D, drift, [.13, .07]), plane: [.876, .482, 0, ramp(SWEEP, q)] };
    v.fog = [v.far * 1.5 + 4, v.far * 2.6 + 12]; if (q > 4.15) { v.lens = [lens[1], lens[2], lens[3], lens[3]]; v.solid = lens[0]; } D.begin(v); const seen = [area[0], area[1], area[2], Math.min(area[3], o.hem ?? 1)]; D.window(seen, SOFT); // on phones it melts away before the headline starts
    if (ptr && ptr[2] > 0) { const h = this.ground(ptr[0], ptr[1], v, 1.05); if (h) { v.lens = [h[0], h[2], .92, .92]; v.solid = ptr[2]; } }
    v.studio = { at: [k.target[0], 1.2, k.target[2] * .5], r: clamp(k.span * .62 + 3.4, 5, 12), floor: true, shade: [.62, .69, .80] }; v.alphaSolid = .34;
    const L = ai ? poseInspect(G, T, clamp(q < 5.86 ? 0 : q < 6.9 ? 1 : 1 + ez((q - 6.95) / .28), 0, 2)) : poseLine(G, T + 3.2);
    D.draw([{ g: G.grid, m: I(), faces: false, hidden: 0, alpha: .16 }, { g: G.tape, m: I(), faces: false, hidden: 0, alpha: .75 }, ...L.items]);
    const s = ai ? Math.sin(T * 1.5) * .42 : L.scan >= 0 ? (L.scan * 2 - 1) * .42 : null; if (s !== null && (!ai || q < 6 || q > 7)) { const m = [1, 0, 0, 0, -s, 1, 0, 0, 0, 0, 1, 0, GATE, EYE, BELT.z, 1]; D.glow([{ g: G.beam, m, color: [.30, .56, 1], alpha: .26 }]); D.xray([{ g: G.beamEdge, m, depth: true, alpha: 1 }], COBALT, 1.8); }
    if (ai && L.ghost) D.xray([{ g: G.piece, m: L.ghost, cut: [FLAW[0], FLAW[1], FLAW[2], -FLAW[3] - .02], dash: 7, alpha: 1 }], [.05, .13, .34], 1.6);
    if (ai && q > 6 && q < 7) { const f = smooth(6.08, 6.3, q) * (1 - smooth(6.8, 6.98, q)); D.glow([{ g: G.piece, m: partFrame([CLOSED + .815, YA, 0], 0), color: COBALT, alpha: .5 * f, through: true }]); D.xray([{ g: G.resin, m: move(0, YA, 0), alpha: f, dash: 26, dashT: -T * 90 }, { g: G.piece, m: partFrame([CLOSED + .815, YA, 0], 0), alpha: f }], COBALT, 1.7); }
    D.veil(seen, SOFT, PAPER); if (q < 0) D.wash(PAPER, .9 * (1 - smooth(-.85, -.08, q))); // the line comes up out of the paper as you arrive
    if (!ai) return null; const a = D.project(L.spot), b = D.project(add(L.spot, [0, .22, 0])); return a && b ? [a[0], a[1], Math.abs(b[1] - a[1]) * 1.75] : null;
  }
  ground(x, y, v, h) { // where a pointer ray meets the plane at height h
    const { D } = this, f = unit([v.target[0] - v.eye[0], v.target[1] - v.eye[1], v.target[2] - v.eye[2]]), r = unit([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], t = Math.tan(v.fov / 2), nx = (x / D.w * 2 - 1 - v.shift[0]) * t * D.w / D.h, ny = (1 - y / D.h * 2 - v.shift[1]) * t, d = [0, 1, 2].map((i) => f[i] + r[i] * nx + u[i] * ny); if (d[1] > -.02) return null; const s = (h - v.eye[1]) / d[1]; return s > 30 ? null : add(v.eye, d, s);
  }

  // One shot, told five ways: drawn, digital, as it was filmed, with the lights out and the line full of products, and last the plant you can walk through.
  floor(p, o) {
    const src = this.films.hall; if (!src) { this.D.gl.clearColor(...COBALT, 1); this.D.gl.clear(16640); return; } const run = (u) => u <= 0 ? 60 : u >= 1 ? .5 : 1 / (1 / 46 + (1 / .9 - 1 / 46) * u ** 3.4), slim = this.D.w < this.D.h;
    this.D.film(src, { lay: smooth(.02, .15, p), real: smooth(.31, .47, p), paper: COBALT, ink: WHITE, tint: COBALT, zoom: 1.012, at: [slim ? .4925 : .5, .56], pen: 1, z: run(smooth(.63, .95, p)), next: this.films.next, z2: run(smooth(1.08, 1.46, p)), near: 1 + .10 * smooth(1.1, 2.1, p), lift: .62 * smooth(1.16, 1.66, p), sway: [o.look[0] * .008, -o.look[1] * .006], ptr: o.lens?.(smooth(.44, .52, p) * (1 - smooth(.62, .69, p))), time: o.T, width: this.D.w < 700 ? 1 : 1.2 });
  }

  relief() { return this.R ||= buildRelief(this.D); }
  // The country comes up out of the floor, state by state, from Ohio to both coasts. Where a tile has settled an AutoFactory is built on it, and its products go out from there.
  net(p, area, o) {
    const { D, M } = this, R = this.relief(), T = o.T, k = track(NET, p), tall = D.w / D.h < 1, v = { ...BASE, ...DARK, ...stand({ ...k, yaw: k.yaw * (tall ? .6 : 1) + Math.sin(T * .21) * .035, pitch: k.pitch + (tall ? .24 : 0), span: k.span * (tall ? 1.04 : 1), tall: tall ? 6.4 : k.tall }, area, D, o.look, [.12, .08]), fog: [60, 90], width: 1.1, gloss: 1.02, inkSolid: COBALT, alphaSolid: .80, studio: { at: [0, 0, 0], r: 5.5, floor: true, shade: [.030, .150, .520] } }, sky = [0, area[1] - .02, 1, 1], melt = [.1, .1, .1, .1]; D.begin(v); D.window(sky, melt);
    this.land = o.cut ? 99 : p < -.95 ? 0 : p > -.42 ? (this.land || 0) + (o.dt || 0) : this.land || 0; const L = this.land, [hx, hz] = M.sites[0], far = (x, z) => Math.hypot(x - hx, z - hz) * .21, items = [], pop = (u) => 1 + 2.5 * (u - 1) ** 3 + 1.5 * (u - 1) ** 2;
    if (L > 3.2) items.push({ g: R.slab, m: I(), solid: 1, hidden: 0 }); else for (const t of R.tiles) { const u = clamp((L - far(...t.at)) / .75); if (u > 0) { const low = lerp(.0006, -.35, smooth(.5, 1, u)); items.push({ g: t.g, m: move(0, (pop(u) - 1) * (t.h + .02), 0), solid: 1, hidden: 0, band: [low, 99] }); } }
    const up = M.sites.map((s) => clamp((L - far(...s) - .65) / .65));
    M.sites.forEach((s, i) => { const u = up[i]; if (u <= 0) return; const big = i ? 1 : 1.3, m = move(s[0], TOP - .004, s[1]); m[0] = m[5] = m[10] = big; const tall = DEPOT.h * big, lead = tall * .4, y = TOP + smooth(0, 1, u) * (tall + lead); items.push({ g: R.depots[i % 3], m, solid: 1, hidden: 0, band: u < 1 ? [0, Math.max(TOP + .0004, y - lead)] : null, wire: u < 1 ? [0, y] : null, lead: u < 1 ? lead : 0 }); });
    D.draw(items);
    if (p > -.2 && L > 1.5 && (!this.pulses.length || T - this.pulses[0][2] > 1.7 || T < this.pulses[0][2])) { const n = this.beat = (this.beat ?? -1) + 1, ok = M.hubs.filter((h) => up[h.order] >= 1), h = ok[n % Math.max(1, ok.length)] || M.hubs[0]; this.pulses.unshift([h.at[0], h.at[1], T - (o.cut && !this.pulses.length ? 1.9 : 0), 1, h]); this.pulses.length = Math.min(this.pulses.length, 4); }
    D.dots(M.dots, move(0, TOP + .002, 0), { ink: COBALT, alpha: D.w < 560 ? .40 : .62, size: (D.w < 560 ? .0056 : .0064) * v.far, lie: Math.max(.35, (v.eye[1] - v.target[1]) / Math.hypot(v.eye[0] - v.target[0], v.eye[1] - v.target[1], v.eye[2] - v.target[2])), time: T, hubs: this.pulses.map((h) => h.slice(0, 4)), appear: (L - .75) * .44, deep: .06 });
    const all = smooth(1.9, 2.6, L); if (all > 0) { const gone = (t) => 1 - smooth(3.4, 5.4, t), m = move(0, TOP + .004, 0); D.xray(this.pulses.flatMap((h) => { const t = T - h[2]; return [{ g: h[4].arcs, m, depth: true, draw: clamp(t / 1.15) * 1.02, alpha: all * .95 * gone(t) }, { g: h[4].stores, m, depth: true, alpha: all * smooth(.75, 1.25, t) * gone(t) }]; }), COBALT, 1.5); } D.veil(sky, melt, COBALT);
  }

  // Toolmaking. t runs on by itself while the section can be seen.
  bench() { return this.K ||= new Mill(this.D); }
  mill(t, area, o) {
    const { D } = this, K = this.bench(), T = o.T, tall = D.w / D.h < .8, k = cam(0, 0, tall ? -.46 : -.50, tall ? .62 : .60, [.02, .50, 0], tall ? 1.9 : 2.1, 1.55, .46), v = { ...BASE, ...LIGHT, ...stand(k, area, D, [o.look[0] + Math.sin(T * .17) * .35 + o.turn[0] * .5, o.look[1]], [.16, .08]), fog: [40, 60], width: 1.15 }; v.studio = { at: [0, .5, 0], r: 2.6, cast: true }; const items = K.pose(t, T); v.plane = K.plane; D.begin(v); D.window(area, SOFT);
    D.draw(items); const s = K.spray(T); if (s) D.xray([s], COBALT, 2); D.veil(area, SOFT, PAPER);
  }

  mark(p, area, o) { // the Forge mark, half drawing and half steel
    const { D, M } = this, T = o.T, v = { ...BASE, ...DARK, ...stand(cam(0, 0, 0, .07, [0, 0, 0], 5.1, 4.1, .50), area, D, [0, 0]), fog: [60, 90], width: 1.35, hidden: .24, shadow: null, pal: STEEL, gloss: 1.26, studio: { at: [0, 0, 0], r: 3.4 }, plane: [.876, .482, 0, Math.sin(T * .42 - .9) * 1.35 - .70] }; D.begin(v);
    D.draw([{ g: M.mark, m: rotY(-.42 + Math.sin(T * .3) * .30 + o.look[0] * .55), draw: smooth(-.8, -.15, p) }]);
  }
}
export { TAGS };
