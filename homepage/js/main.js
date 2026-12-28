// AutoFactory homepage: ties the scroll position to the live drawing, and runs the controls.
import { Scenes, TAGS } from './scenes.js?v=f33feb12';
import { clamp, smooth } from './engine.js?v=e7aa6522';
import { Score, mixFor } from './score.js?v=d9d1191c';
import { MILL } from './mill.js?v=f5c3e596';
import { reel, steady } from './film.js?v=b755dea9';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const el = Object.fromEntries(['home', 'products', 'factory', 'ai', 'results', 'build', 'proof', 'network', 'people', 'connection', 'header', 'focus', 'curve', 'starts', 'clock', 'tags'].map((id) => [id, document.getElementById(id)]));
const canvas = $('#stage'), steps = $$('.step'), tabs = $$('.tabs button'), panels = $$('.panels p'), says = $$('#build .say'), goods = $$('.goods li'), test = globalThis.afTest;
// Motion: the visitor's own choice wins, then the device setting. 'on' or 'still' is remembered on this browser.
const memory = { get() { try { return localStorage.getItem('af-motion'); } catch { return null; } }, set(v) { try { v ? localStorage.setItem('af-motion', v) : localStorage.removeItem('af-motion'); } catch { /* private window */ } } }, choice = memory.get();
let calm = choice ? choice === 'still' : matchMedia('(prefers-reduced-motion: reduce)').matches;
let scenes = null, box = {}, area = {}, vh = innerHeight, y = scrollY, T = 0, paused = calm, modal = false, intro = calm ? 1 : 0, born = 0, last = 0;
root.classList.add(calm ? 'calm' : 'motion-ok');

/* ---------- layout ---------- */
function measure() {
  vh = el.home.querySelector('.pin').clientHeight || innerHeight;
  for (const k of ['home', 'products', 'factory', 'ai', 'results', 'build', 'proof', 'network', 'people', 'connection']) { const r = el[k].getBoundingClientRect(); box[k] = { top: r.top + scrollY, h: r.height, end: r.top + scrollY + r.height }; }
  const H = canvas.clientHeight || innerHeight, W = canvas.clientWidth || innerWidth;
  // the list of products keeps its distance from the words above it, whatever the window
  const wares = $('.goods'); wares.style.setProperty('--fit', 1); { const s = wares.getBoundingClientRect(), short = Math.max(20, vh * .036) - (s.top - $('.ask').getBoundingClientRect().bottom); if (short > 0) wares.style.setProperty('--fit', Math.max(.5, 1 - short / s.height).toFixed(3)); }
  for (const k of ['home', 'products', 'factory', 'ai', 'network', 'people', 'connection']) { const v = $('.view', el[k]), r = v.getBoundingClientRect(), p = v.parentElement.getBoundingClientRect(); area[k] = [(r.left - p.left) / W, (r.top - p.top) / H, (r.right - p.left) / W, (r.bottom - p.top) / H]; }
  // keep the drawing clear of the words, wherever they end up
  const rel = (s) => { const r = $(s).getBoundingClientRect(), p = $(s).closest('.pin').getBoundingClientRect(); return { l: (r.left - p.left) / W, t: (r.top - p.top) / H, r: (r.right - p.left) / W, b: (r.bottom - p.top) / H }; }, title = rel('.line-title'), list = rel('.steps'), text = rel('.ai'), ask = rel('.ask'), shelf = rel('.goods');
  const slim = innerWidth <= innerHeight || innerWidth < 821 && innerHeight > 500, bar = el.header.offsetHeight / H; el.slim = slim;
  if (slim) { const r = Math.max(...goods.map((n) => $('button', n).getBoundingClientRect().right)) / W; area.products = [Math.max(area.products[0], r + .02), Math.max(area.products[1], ask.b + .02), area.products[2], area.products[3]]; } else area.products[0] = Math.max(area.products[0], shelf.r - .03);
  area.factory[1] = Math.max(area.factory[1], title.b + .078); if (list.l > .5) area.factory[2] = Math.min(area.factory[2], list.l - .095); else area.factory[3] = Math.min(area.factory[3], list.t - .03); if (text.r < .62) area.ai[0] = Math.max(area.ai[0], text.r + .105); else { area.ai[1] = Math.max(area.ai[1], bar + .02); area.ai[3] = Math.min(area.ai[3], text.t - .02); } const facts_ = rel('.facts-line'), list_ = rel('.stages'); el.hem = text.r < .62 ? 1 : text.t - .072; site.room = slim ? [facts_.b + .02, list_.t - .01] : null;
  { // the map keeps clear of its headline and of the words below it: between them on a phone; elsewhere below or beside the headline, moved up or to the right of the words, whichever leaves the bigger map
    const q = $('.pin', el.network).getBoundingClientRect(), t = $('#net-title').getBoundingClientRect(), w = $('#net-title + p').getBoundingClientRect(), a = area.network, under = t.bottom - q.top, over = w.top - q.top;
    if (slim) { a[1] = (under + 14) / H; a[3] = (over - 16) / H; }
    else {
      if (t.right > a[0] * W) a[1] = Math.max(a[1], under / H - .02);
      const wide = (l, b) => Math.min((a[2] - l) * W, (b - a[1]) * H * 2), low = (a[1] + a[3]) / 2 * H + (a[2] - a[0]) * W * .115, free = over - 26;
      if (w.right > a[0] * W - 10 && low > free) { const up = a[3] - 2 * (low - free) / H, right = (w.right + 40) / W; if (wide(a[0], up) >= wide(right, a[3])) a[3] = up; else a[0] = right; }
    }
  }
  if (slim) { const c = el.connection.getBoundingClientRect(), t = $('.by').getBoundingClientRect(); area.connection[3] = Math.min(area.connection[3], (t.top - c.top) / H - .03); } // the mark at the end stands above its words
  halo(); if (scenes) fit(W, H);
}
// a soft patch of paper behind every line of the opening words
function halo() {
  const o = opening.getBoundingClientRect(), lines = []; for (const n of [$('h1', opening), $('.lead', opening)]) { const w = document.createTreeWalker(n, 4), g = document.createRange(); while (w.nextNode()) { g.selectNodeContents(w.currentNode); for (const r of g.getClientRects()) if (r.width > 4) lines.push([r, n.tagName === 'P']); } }
  patch.replaceChildren(...lines.map(([r, small]) => { const i = document.createElement('i'), trim = small ? .12 : .16; if (small) i.className = 'small'; i.style.cssText = `left:${(r.left - o.left).toFixed(1)}px;top:${(r.top - o.top + r.height * trim).toFixed(1)}px;width:${r.width.toFixed(1)}px;height:${(r.height * (1 - 2 * trim)).toFixed(1)}px`; return i; }));
}
/* ---------- sharpness: one drawn pixel for every pixel of the screen, two on ordinary screens ---------- */
let exact = null; const small = Math.min(innerWidth, innerHeight) < 600, hand = matchMedia('(pointer: coarse)').matches;
const density = (W, H) => { const dpr = devicePixelRatio || 1, most = Math.sqrt(9.6e6 / (W * H)), want = small || hand ? Math.min(dpr, 2.5) : dpr < 1.4 && most >= dpr * 2 ? dpr * 2 : dpr; return Math.min(want, Math.max(most, Math.min(dpr, 1))); };
function fit(W, H) { const dpr = devicePixelRatio || 1, full = density(W, H); scenes.D.size(W, H, full, exact && full === dpr && Math.abs(exact[0] - W * dpr) < 3 ? exact : null); }
try { new ResizeObserver(([e]) => { const b = e.devicePixelContentBoxSize?.[0]; if (b) { exact = [b.inlineSize, b.blockSize]; if (scenes) fit(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight); } }).observe(canvas, { box: 'device-pixel-content-box' }); } catch { /* older browsers round */ }
// Pace: hold 60 while things move by drawing a little coarser, and sharpen fully as soon as the page rests.
const pace = { move: 1, rest: 1, n: 0, sum: 0, since: 0 };
// Where the browser won't say how long the graphics chip takes, try a coarser drawing and keep it only if frames really come faster. Phones often hold a page to 30 frames a second, and no amount of coarseness changes that.
let beat = 0; const trier = (least, cut) => { let n = 0, sum = 0, was = null, hot = -9e4, up = false, enough = false; return (q, dt, most, now) => { sum += dt; if (++n < 36) return q; const t = sum / n; n = sum = 0; if (was) { const w = was; was = null; if (t > w.t * .88) { beat = Math.max(beat, Math.min(t, w.t)); return w.q; } return q; } if (t > Math.max(most, beat * 1.18) && q > least * 1.01) { was = { t, q }; hot = now; enough ||= up; up = false; return Math.max(least, q * cut); } if (enough || t > 17.6 || q >= 1 || now - hot < 9000) return q; up = true; return Math.min(1, q * 1.12); }; };
const tries = { move: trier(.5, .8), rest: trier(.5, .8) };
function judge(dt, now) {
  const { D } = scenes, moving = now - pace.since < 260, k = moving ? 'move' : 'rest', goal = moving ? 12.5 : 21, m = D.meter; if (now - born < 2600) return;
  if (m.x) { if (m.fresh && pace.kind === k) { pace.avg = pace.avg ? pace.avg + (m.ms - pace.avg) * .2 : m.ms; if (++pace.n > 7) { const r = goal / pace.avg; if (r < .94 || r > 1.12 && pace[k] < 1) { pace[k] = clamp(pace[k] * Math.sqrt(clamp(r, .6, 1.25)), .5, 1); pace.avg = 0; } pace.n = 0; } } }
  else pace[k] = tries[k](pace[k], dt, moving ? 22 : 36, now);
  if (pace.kind !== k) { pace.kind = k; pace.n = pace.sum = pace.avg = 0; } if (Math.abs(D.q - pace[k]) > .024 || pace[k] === 1 && D.q !== 1) D.quality(pace[k]);
}
const SHELF = 56 / 126; // the eight products we know share this much of the scroll, and something new has the rest to itself
const at = { // section progress from the smoothed scroll position
  home: () => (y - box.home.top) / (box.home.h - vh),
  goods() { const b = box.products, n = goods.length - 1, u = clamp((y - b.top) / (b.h - vh)); return y < b.top ? Math.max(-1, (y - b.top) / vh) : u < SHELF ? u / SHELF * n : n + (u - SHELF) / (1 - SHELF); }, // the last one stays longest
  line() { const f = box.factory, a = box.ai, s = (f.h - vh) / 4, r = (a.h - vh) / 3; return y < f.top ? Math.max(-1, (y - f.top) / vh) : y < f.top + 4 * s ? (y - f.top) / s : y < a.top ? 4 + (y - a.top + vh) / vh : Math.min(8, 5 + (y - a.top) / r); },
  net: () => y < box.network.top ? (y - box.network.top) / vh : y < box.network.end - vh ? (y - box.network.top) / (box.network.h - vh) : 1 + (y - box.network.end + vh) / vh,
  mark: () => (y - box.connection.top) / vh
};
const rest = (v, stops) => stops.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); // calm mode: hold still poses instead of travelling

/* ---------- pointer ---------- */
const mouse = { x: innerWidth / 2, y: innerHeight / 2, lx: 0, ly: 0, on: 0, seen: -9, drag: null }, turn = [0, 0], turnTo = [0, 0];
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = performance.now(); mouse.over = !e.target.closest?.('a,button,.steps,.ai,header,dialog'); if (mouse.drag) { turnTo[0] = clamp(mouse.drag[2] - (e.clientX - mouse.drag[0]) / innerWidth * 11, -9, 9); if (e.pointerType === 'mouse') turnTo[1] = clamp(mouse.drag[3] + (e.clientY - mouse.drag[1]) / innerHeight * 8, -2.5, 6); } }, { passive: true });
document.addEventListener('pointerleave', () => { mouse.seen = -9e3; });
for (const k of ['products', 'factory', 'ai']) $('.pin', el[k]).addEventListener('pointerdown', (e) => { if (e.target.closest('a,button,.panels,.steps p')) return; mouse.drag = [e.clientX, e.clientY, turnTo[0], turnTo[1]]; if (e.pointerType === 'mouse') { e.preventDefault(); root.style.cursor = 'grabbing'; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { mouse.drag = null; root.style.cursor = ''; });

/* ---------- words that follow the drawing ---------- */
el.tags.innerHTML = TAGS.map(([t, , d, c]) => `<span class="tag ${c}" style="--drop:${d}px"><b>${t}</b></span>`).join('');
const tags = $$('.tag', el.tags), set = (n, c, v) => { if (n.classList.contains(c) !== v) n.classList.toggle(c, v); };
const opening = $('.opening'), patch = document.createElement('div'); patch.className = 'halo'; patch.setAttribute('aria-hidden', 'true'); opening.prepend(patch); let step = 0, tab = 0, shade = 1, good = 0;
function words(q, d, f, h) { // q is where the page is, d is how far the drawing has come
  const s = clamp(Math.floor(q), 0, 3); if (s !== step) { step = s; steps.forEach((n, i) => { set(n, 'on', i === s); $('button', n).setAttribute('aria-expanded', i === s); }); }
  if (q > -1 && q < 5) steps.forEach((n, i) => n.style.setProperty('--fill', clamp(q - i).toFixed(3)));
  const t = clamp(Math.floor(q - 5), 0, 2); if (t !== tab) { tab = t; tabs.forEach((n, i) => { n.setAttribute('aria-selected', i === t); n.tabIndex = i === t ? 0 : -1; }); panels.forEach((n, i) => set(n, 'on', i === t)); }
  if (q > 4) tabs.forEach((n, i) => n.style.setProperty('--fill', clamp(q - 5 - i).toFixed(3))); const fixed = d > 6.9; if (fixed !== el.focus.fixed) { el.focus.fixed = fixed; $('b', el.focus).textContent = fixed ? 'Edge complete' : 'Missing edge'; }
  set(el.curve, 'on', d > 6.08 && d < 6.96); if (d > 6 && d < 7) $('#next').style.cssText = `stroke-dasharray:1;stroke-dashoffset:${(1 - smooth(6.14, 6.62, d)).toFixed(3)}`;
  const fade = 1 - smooth(.02, .17, h); if (fade !== shade) { shade = fade; opening.style.opacity = fade.toFixed(3); opening.style.visibility = fade ? '' : 'hidden'; }
  set(el.starts, 'on', h > .60 && h < 1.4); [[.09, .335], [.355, .66], [.80, 1.18]].forEach(([a, b], i) => set(says[i], 'on', f > a && f < b));
}

/* ---------- the scroll points, and each drawing gets there at its own pace: a short scroll still plays the whole move ---------- */
const { REST, LOOP } = MILL, quick = () => calm || !!test && !test.live, pile = [], shelf = { at: 0, plus: 0, spin: 0, since: 0 }; let line_ = null, hero_ = null, seenY = scrollY, still = 0, bench = 1.1;
// one product at a time: the page picks it, a click picks it, and left alone the next one comes by itself
function choose(g, dt, now) {
  const n = goods.length, at = clamp(Math.floor(g + .06), 0, n - 1), away = g < -.98 || box.products.end < scrollY; if (at !== shelf.at) { shelf.at = at; shelf.since = now; } if (away) { shelf.plus = 0; shelf.since = now; } shelf.plus = clamp(at + shelf.plus, 0, n - 1) - at; let i = at + shelf.plus;
  if (!paused && !quick() && !mouse.drag && g > -.2 && box.products.end - scrollY > vh * .7 && i < n - 1 && now - Math.max(shelf.since, still) > 2600) { shelf.since = now; i++; shelf.plus = i - at; } // left alone, it runs through them and ends on something new
  if (i !== good) { good = i; goods.forEach((b, k) => { set(b, 'on', k === i); $('button', b).setAttribute('aria-pressed', k === i); }); }
  const want = g > -.6 && !away ? i : -1, now_ = pile.length ? pile[pile.length - 1].k : -1; // the newest is built up through whatever stands there; -1 clears the place
  if (quick()) pile.splice(0, 9, ...want < 0 ? [] : [{ k: want, u: 1 }]); else { if (want !== now_) { const p = pile[pile.length - 1]; if (pile.length > 1 && p.u < .2) { pile.pop(); if (pile[pile.length - 1].k !== want) pile.push({ k: want, u: p.u }); } else pile.push({ k: want, u: 0 }); } for (const p of pile) p.u = Math.min(1, p.u + dt / (p.took || .95)); let n = 0; pile.forEach((p, j) => { if (p.u >= 1) n = j; }); pile.splice(0, Math.max(n, pile.length - 4)); if (pile.length === 1 && pile[0].k < 0 && pile[0].u >= 1) pile.length = 0; }
  shelf.spin += (i - shelf.spin) * (quick() ? 1 : 1 - Math.exp(-dt * 3));
}
// the line rests on a finished picture of each step, and moves from one to the next without hurrying past the good parts
const settle = (q) => q < 0 ? q : q < 4 ? Math.floor(q) + .78 : q < 5 ? q : [5.5, 6.74, 7.62][Math.min(2, Math.floor(q - 5))];
function travel(q, dt, seen) {
  const to = settle(q); if (line_ === null || !seen || quick() || Math.abs(to - line_) > 4.2) return line_ = to; const gap = to - line_, part = line_ - Math.floor(line_), between = line_ > 3.84 && line_ < 5.1;
  const v = (between ? 2.2 : part > .84 || part < .16 ? .44 : part < .68 ? .85 : 1.8) * (1 + Math.max(0, Math.abs(gap) - 1) * 1.8); return line_ += clamp(gap * (1 - Math.exp(-dt * 7)), -v * dt, v * dt);
}
const glide = (a, to, dt, rate, far = 1.2) => a === null || quick() || Math.abs(to - a) > far ? to : a + (to - a) * (1 - Math.exp(-dt * rate));
const go = (top) => scrollTo({ top, behavior: calm ? 'auto' : 'smooth' });
steps.forEach((n, i) => $('button', n).addEventListener('click', () => go(box.factory.top + (i + .5) * (box.factory.h - vh) / 4)));
goods.forEach((n, i) => $('button', n).addEventListener('click', () => { shelf.plus = i - shelf.at; shelf.since = performance.now() + 3000; }));
const pick = (i) => { go(box.ai.top + (i + .45) * (box.ai.h - vh) / 3); tabs[i].focus({ preventScroll: true }); };
tabs.forEach((n, i) => { n.addEventListener('click', () => pick(i)); n.addEventListener('keydown', (e) => { const k = { ArrowLeft: (i + 2) % 3, ArrowRight: (i + 1) % 3, Home: 0, End: 2 }[e.key]; if (k !== undefined) { e.preventDefault(); pick(k); } }); });

/* ---------- header ---------- */
const note = $('#still-note'), tones = $$('main > section'), links = $$('#nav a'); let tone = null, lamp = 0, gone = false;
function header() {
  set(note, 'slim', scrollY > vh * .5);
  const line = scrollY + 38; let now = tones[0]; for (const s of tones) if (box[s.id].top <= line) now = s; const id = now.id, out = now !== tones[0] && scrollY < box[id].top || scrollY > box[id].end - vh * (id === 'home' ? .45 : 1) + 6; if (now === tone && out === gone) return; tone = now; gone = out; // while one screen hands over to the next, neither may run through the logo
  const day = id === 'build' && lamp === 1; set(el.header, 'light', now.dataset.tone === 'light' || day); set(el.header, 'soft', id === 'home' && !out); set(el.header, 'solid', ['results', 'proof', 'people'].includes(id) || day || (el.slim || innerHeight <= 500) && id === 'ai'); el.header.style.backgroundColor = id === 'connection' || out && now.dataset.tone === 'dark' ? '#1044d0fe' : ['results', 'people', 'ai'].includes(id) && el.header.classList.contains('solid') || out && ['factory', 'ai'].includes(id) ? '#f1f5fafe' : id === 'build' && lamp !== 1 ? [['#1044d0', 'eb'], , ['#070d1c', 'e0'], ['#0b1d3c', 'd9'], ['#050b1c', 'e0']][lamp].map((c, i) => i && out ? 'fe' : c).join('') : ''; links.forEach((a) => a.hash === '#' + (id === 'build' && lamp === 3 ? 'walk' : id) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
const menu = $('#menu'), close = () => { set(el.header, 'menu', false); menu.setAttribute('aria-expanded', 'false'); }; menu.addEventListener('click', () => { const o = !el.header.classList.contains('menu'); set(el.header, 'menu', o); menu.setAttribute('aria-expanded', o); }); links.forEach((a) => a.addEventListener('click', () => { close(); site.jump = a.hash === '#walk'; })); addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); }); addEventListener('pointerdown', (e) => { if (el.header.classList.contains('menu') && !el.header.contains(e.target)) close(); });
const time = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', second: '2-digit' }), tick = () => { el.clock.textContent = time.format(new Date()) + ' ET'; }; tick(); if (!test) setInterval(tick, 1000);

/* ---------- one frame ---------- */
// the digital view in the plant follows the pointer; left alone it looks around by itself
const lens = (k) => { if (k < .01) return null; const slim = innerWidth < innerHeight, a = [innerWidth * (slim ? .5 + .20 * Math.sin(T * .55) : .665 + .085 * Math.sin(T * .47)), vh * (slim ? .60 : .55) + vh * .055 * Math.sin(T * .8 + 1)], g = smooth(0, 1, mouse.on), R = slim ? innerWidth * .27 : Math.min(250, innerWidth * .128); return [a[0] + (mouse.x - a[0]) * g, a[1] + (mouse.y - a[1]) * g, R * (.8 + .2 * k), k]; };
function frame(now) {
  const gone = (now - last) / 1000 || 0, dt = Math.min(.05, gone), pass = Math.min(.14, gone); last = now; if (!paused) T += dt; y = calm || test ? scrollY : y + (scrollY - y) * (1 - Math.exp(-dt * 8.5)); if (Math.abs(scrollY - y) > vh * 1.6) y = scrollY + Math.sign(y - scrollY) * vh * 1.6;
  const k = 1 - Math.exp(-dt * 5), idle = paused ? 0 : 1; if (fine && !calm) { mouse.lx += ((mouse.x / innerWidth * 2 - 1) * idle - mouse.lx) * k; mouse.ly += ((mouse.y / innerHeight * 2 - 1) * idle - mouse.ly) * k; } if (!mouse.drag) { turnTo[0] *= 1 - dt * .5; turnTo[1] *= 1 - dt * .5; } for (const i of [0, 1]) turn[i] += (turnTo[i] - turn[i]) * (1 - Math.exp(-dt * 9)); mouse.on += ((now - mouse.seen < 2600 && mouse.over && fine && !mouse.drag ? 1 : 0) - mouse.on) * (1 - Math.exp(-dt * 7));
  if (intro < 1 && scenes) intro = Math.min(1, (now - born) / 2100);
  let h = at.home(), g = at.goods(), q = at.line(), n = at.net(), m = at.mark(); if (calm) { h = rest(h, [0, .36, .80, 1]); q = q < 4.5 ? clamp(Math.floor(q), 0, 3) + .5 : clamp(Math.floor(q), 5, 7) + .5; n = Math.max(.9, Math.min(n, 1)); m = 0; }
  if (scrollY !== seenY) { seenY = scrollY; still = now; } const inside = (a, b) => box[b].end > scrollY && box[a].top < scrollY + vh; h = hero_ = glide(hero_, h, pass, 6, .8); choose(g, pass, now); build(now, pass); const d = travel(q, pass, inside('factory', 'ai')), f = (site.t - 8.8) / 2, lit = f < .08 ? 0 : f < .38 ? 4 : f < .80 ? 1 : f < 1.28 ? 2 : 3; if (lit !== lamp) { lamp = lit; tone = null; set(el.build, 'dark', lit === 2 || lit === 4); set(el.build, 'go', lit === 3); }
  words(q, d, f, h); header(); slide(); listen(); if (!scenes) return;
  const { D } = scenes, sy = scrollY, look = [mouse.lx, -mouse.ly], o = { T, look, turn, intro: smooth(0, 1, intro) * 1.02, spot: fine && mouse.on > .01 ? [mouse.x, mouse.y, mouse.on] : null, lens };
  const show = (a, b, draw) => { const t = box[a].top - sy, e = box[b].end - sy; if (e <= 0 || t >= D.h) return false; D.clip(Math.max(0, t), Math.min(D.h, e)); draw(); return true; };
  const pin = (k, e = k) => Math.max(0, box[k].top - sy) + Math.min(0, box[e].end - sy - vh), ride = (k, a, e) => { const d = pin(k, e) / D.h; return d ? [a[0], a[1] + d, a[2], a[3] + d] : a; }; // a drawing arrives together with its words, and leaves with them
  let marks = null, spot = null; show('home', 'home', () => { marks = scenes.hero(clamp(h), area.home, o); });
  show('products', 'products', () => scenes.product(pile, shelf.spin, ride('products', area.products), { ...o, dt: pass, cut: quick() }));
  show('factory', 'ai', () => { const g = smooth(4.05, 4.95, q); spot = scenes.line(d, ride('factory', area.factory.map((v, i) => v + (area.ai[i] - v) * g), 'ai'), { ...o, hem: 1 + (el.hem - 1) * g }); }); if (site.t > 8.5) show('build', 'build', () => scenes.floor(f, o)); show('network', 'network', () => scenes.net(n, ride('network', el.slim ? area.network : area.network.map((v, i) => { const u = smooth(.05, .8, n); return v * u + [.47, .23, .985, .97][i] * (1 - u); })), { ...o, dt: pass, cut: quick() })); show('people', 'people', () => { const a = area.people, d = (box.people.top - sy) / D.h; if (Math.abs(d) < .8) bench += paused ? 0 : pass; scenes.mill(calm ? REST : bench % LOOP, [a[0], a[1] + d, a[2], a[3] + d], o); }); show('connection', 'connection', () => { const a = area.connection, d = (box.connection.top - sy) / D.h; scenes.mark(m, [a[0], a[1] + d, a[2], a[3] + d], o); });
  // a label sits inside its screen, which scrolls; the drawing is measured from the top of the window
  tags.forEach((g, i) => { const p = marks?.[i]; if (p) { const Y = p[1] - pin('home'), [, , want, kind] = TAGS[i], low = kind.includes('under'), room = low ? vh - Y - 32 : Y - el.header.offsetHeight - (kind.includes('wide') ? 32 : 52), drop = Math.round(clamp(want * Math.min(1, vh / 800), 10, Math.max(10, room))); if (g.drop !== drop) g.style.setProperty('--drop', (g.drop = drop) + 'px'); g.style.transform = `translate(${p[0].toFixed(1)}px,${Y.toFixed(1)}px)`; } set(g, 'on', !!p); });
  const found = !!spot && (d > 4.75 && d < 5.95 || d > 7.18); if (spot) { el.focus.style.transform = `translate(${spot[0].toFixed(1)}px,${(spot[1] - pin('ai')).toFixed(1)}px)`; el.focus.style.setProperty('--s', Math.max(46, spot[2]).toFixed(1) + 'px'); } set(el.focus, 'on', found);
}
function loop(now) {
  if (!modal && !document.hidden) { const a = last; if (Math.abs(scrollY - y) > .6 || mouse.drag) pace.since = now; if (scenes) { scenes.D.meter.start(); frame(now); scenes.D.meter.stop(); if (a && now - a < 250) judge(now - a, now); } else frame(now); } else last = now; requestAnimationFrame(loop);
}

/* ---------- plant footage loads as it comes near ---------- */
// One clip holds the aisle twice: as it was filmed, and the same moment with the lights out and products on the line. The sharpest version this screen can show and this device can play without strain.
async function sharpest(v) {
  if (small && innerHeight > innerWidth) return '-s'; const px = Math.max(innerWidth, innerHeight * 16 / 9) * (devicePixelRatio || 1), type = 'video/mp4; codecs="av01.0.12M.08"'; if (small || px <= 1950 || navigator.connection?.saveData || v.canPlayType(type) !== 'probably') return '';
  try { const r = await navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: type, width: 2560, height: 2880, bitrate: 12e6, framerate: 24 } }); return r.supported && r.smooth ? '-hd' : ''; } catch { return ''; }
}
async function footage() {
  const vid = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' }), img = new Image(), best = await sharpest(vid); vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); img.src = 'media/hall.jpg'; vid.src = `media/lights${best}.mp4`; steady(vid);
  const s = scenes.films.hall = { vid, f: 0, where: () => 0, get el() { return vid.readyState > 1 && !vid.error ? vid : img; } }; if (best) vid.addEventListener('error', () => { vid.src = 'media/lights.mp4'; if (!paused) vid.play().catch(() => {}); }, { once: true });
  if (WALK) { const next = new Image(); next.src = small ? 'media/walk-small.webp' : 'media/walk.webp'; scenes.films.next = next; }
  if (vid.requestVideoFrameCallback) { s.clocked = true; const seen = (_, m) => { s.time = m.mediaTime; s.fresh = true; vid.requestVideoFrameCallback(seen); }; vid.requestVideoFrameCallback(seen); }
  import('./shot-aisle.js?v=6188f334').then(({ fps, path, lines }) => { const n = path.length, all = n * 2 - 2; s.where = (t) => { const i = Math.round(t * fps) % all; return path[i < n ? i : all - i]; }; s.lines = scenes.D.traces(Uint8Array.from(atob(lines), (c) => c.charCodeAt(0)).buffer); if (s.last) s.last = null; }).catch(() => {});
}

/* ---------- short clips of the plant: each loads as it comes near and plays only while it can be seen ---------- */
const pictures = () => $$('[data-pic]').forEach((n) => { const u = n.dataset.pic; delete n.dataset.pic; if (n.tagName === 'VIDEO') n.poster = u; else { n.style.backgroundImage = `url(${u})`; $('video', n).poster = u; } });
document.readyState === 'complete' ? setTimeout(pictures, 700) : addEventListener('load', () => setTimeout(pictures, 700)); addEventListener('scroll', pictures, { once: true, passive: true });
const loops = $$('[data-loop]');
const clipsWatch = new IntersectionObserver((es) => { for (const e of es) { const v = e.target; v.near = e.isIntersecting; if (v.near && !v.src) { v.src = `media/${v.dataset.loop}${v.clientWidth * (devicePixelRatio || 1) > 1100 && !navigator.connection?.saveData ? '-l' : ''}.mp4`; v.preload = 'auto'; steady(v); } v.near && !paused ? v.play().catch(() => {}) : v.pause(); } }, { rootMargin: '15% 0px' }); loops.forEach((v) => clipsWatch.observe(v));

/* ---------- a factory goes up: the scroll builds it, and once started it finishes by itself ---------- */
const site = { R: null, asked: false, step: -1, n: -1, q: 1, try: trier(.3, .7), budget: 3.8e6, last: '', t: 0, goal: 0, sy: scrollY, hold: 0 }, stages = $$('.stages li'), landed = $('.stages small'), facts = $('.facts-line');
// how far the page has moved, and how far the story has come: up to 7.4 the building goes up, up to 8.8 the camera flies in, up to 10.8 the real plant with its lights on and then off, up to 12.2 the plant you can walk through
// Without the link to the walkthrough (#walk-link) on the page, the story ends when the lights go out, and the section is that much shorter.
const WALK = !!$('#walk-link'), PART = WALK ? 1 : .825, WORK = [[0, 0], [.044, 1.7], [.100, 3.72], [.168, 5.5], [.202, 6.05], [.236, 6.75], [.270, 7.4], [.325, 7.4], [.440, 8.8], [.500, 9.22], [.530, 9.3], [.640, 9.9], [.785, 10.8], [.825, 10.8], [.927, 12.2], [1, 12.2]].filter((w) => w[0] <= PART).map(([p, t]) => [p / PART, t]); set(el.build, 'short', !WALK);
const work = (p) => { let i = 0; while (i < WORK.length - 2 && p > WORK[i + 1][0]) i++; const [a, b] = [WORK[i], WORK[i + 1]]; return a[1] + (b[1] - a[1]) * clamp((p - a[0]) / (b[0] - a[0])); };
async function siteUp() { if (site.asked) return; site.asked = true; try { const { Rise, COUNT } = await import('./rise.js?v=979bf3c3'); site.R = new Rise($('canvas', el.build)); site.count = COUNT; site.last = ''; } catch (e) { console.warn('The live building needs WebGL 2.', e.message); } }
const roll = (on) => { const v = scenes?.films.hall?.vid; if (v && on !== !v.paused) on ? v.play().catch(() => {}) : v.pause(); }; // the plant footage runs only while it can be seen
function build(now, dt) {
  const b = box.build, sy = scrollY, step = sy - site.sy, p = clamp((sy - b.top) / (b.h - vh)); site.sy = sy; const c = p * PART, to = !calm ? work(p) : c > .86 ? 12.2 : c > .70 ? 10.8 : c > .56 ? 9.9 : c > .38 ? 9.24 : (site.pick ?? 5) > 4 ? 7.4 : WORK[site.pick + 1][1] - .03;
  if (step) site.hold = 0; if (step > 0) site.goal = Math.max(site.goal, to); else if (step < 0) site.goal = Math.min(site.goal, to); if (quick()) site.goal = to;
  if (site.jump && to > 12) { site.jump = false; site.t = Math.max(site.t, 10.85); site.goal = to; } // the menu goes straight to the walkthrough
  if (sy + vh < b.top - vh * 1.5 || sy > b.end + vh * .5) { site.t = site.goal; roll(false); return; } siteUp(); if (sy + vh < b.top - 20 || sy > b.end + 20) { site.t = site.goal; roll(false); return; }
  if (!paused && !quick() && !site.hold && site.R && site.goal < 7.4 && sy > b.top - vh * .3) site.goal = Math.min(7.4, site.goal + dt * (site.goal > 3.6 && site.goal < 5.5 ? .95 : 1.2));
  const gap = site.goal - site.t, most = (site.t < 7.4 ? 3.4 : site.t < 8.8 ? 1.15 : 1.25) * (1 + Math.max(0, Math.abs(gap) - 2.6) * .6) * dt; site.t += quick() ? gap : clamp(gap * (1 - Math.exp(-dt * 4)), -most * 1.6, most);
  const t = site.t, s = t > 6.72 ? 5 : clamp(WORK.findIndex((w) => t < w[1]) - 1, 0, 4), done = t > 6.9; if (s !== site.step) { site.step = s; stages.forEach((n, i) => { set(n, 'on', i === s); $('button', n).setAttribute('aria-pressed', i === s); }); } set(el.build, 'done', done); set(facts, 'on', done); set(el.build, 'dive', t > 7.52); set(el.build, 'in', t > 8.55); roll(!paused && t > 7.6);
  if (!site.R) return; const n = site.count(t); if (n !== site.n) { site.n = n; landed.textContent = n; set(stages[2], 'count', n > 0); }
  const veil = 1 - smooth(8.62, 8.80, t); if (veil !== site.veil) { site.veil = veil; site.R.canvas.style.opacity = veil < 1 ? veil.toFixed(3) : ''; } if (!veil) { site.at = 0; return; }
  const wide = innerWidth > innerHeight * 1.12, tight = clamp((1.80 - innerWidth / innerHeight) / .6), id = [t.toFixed(3), mouse.lx.toFixed(3), mouse.ly.toFixed(3), innerWidth, innerHeight, site.budget].join(); if (paused && id === site.last) return; site.last = id; const seen = now - (site.at || 0) < 250;
  if (site.at && seen && !paused) site.budget = 3.8e6 * (site.q = site.try(site.q, now - site.at, 23, now)); site.at = now;
  if (site.R.draw(Math.min(t, 7.4), T, { pointer: calm ? [0, 0] : [mouse.lx, mouse.ly], shift: wide ? [.27 + .07 * tight, -.10 - .05 * tight] : [0, site.room ? 1.03 - site.room[0] - site.room[1] : -.05], zoom: wide ? 1.36 + .36 * tight : site.room ? Math.min(1.35, Math.max(.90, .56 * innerWidth / innerHeight / Math.max(.2, site.room[1] - site.room[0]))) : .90, budget: site.budget, dive: (t - 7.4) / 1.4 })) set(el.build, 'live', true);
}
stages.forEach((n, i) => $('button', n).addEventListener('click', () => { site.hold = 1; site.goal = i < 5 ? WORK[i + 1][1] - .03 : 7.4; site.pick = i; }));

/* ---------- the strip slides with the page, and drifts a little on its own ---------- */
const strip = $('.strip'), rail = $('.run'); let railX = null;
function slide() { const b = box.proof; if (y + vh < b.top || y > b.end) return; const w = strip.clientWidth, over = Math.max(0, rail.scrollWidth - w), u = clamp((y + vh - b.top) / (b.h + vh)), x = calm ? over * .12 : clamp(u * 1.02 + Math.sin(T * .13) * .012) * over; if (railX === null || Math.abs(x - railX) > .05) { railX = x; rail.style.transform = `translate3d(${(-x).toFixed(2)}px,0,0)`; } }

/* ---------- what the camera saw ---------- */
import('./eyes.js?v=a6a0eb73').then(({ EYES }) => { const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { set(e.target, 'on', true); seen.unobserve(e.target); } }, { threshold: .45 }); for (const n of $$('.eye')) { n.innerHTML = EYES[n.dataset.eye]; seen.observe(n); } });

/* ---------- the way into the walkthrough: change the link on the big button and the others follow ---------- */
const door = $('#walk-link'); $$('[data-walk]').forEach((a) => { a.href = door.href; });

/* ---------- music: off until the visitor turns it on, then every part of the page plays its own layers ---------- */
const score = new Score(), dials = $$('[data-sound]');
function listen() {
  if (!score.on) return; const mid = scrollY + vh * .5; let id = tones[0].id; for (const s of tones) if (box[s.id].top <= mid) id = s.id;
  score.follow(mixFor(id, id === 'home' ? hero_ ?? 0 : id === 'products' ? good : id === 'factory' || id === 'ai' ? line_ ?? 0 : id === 'build' ? site.t : 0));
  const v = score.hear(); if (!paused) dials.forEach((b) => b.offsetParent && $$('i', b).forEach((n, i) => { n.style.transform = `scaleY(${(.16 + .84 * v[i]).toFixed(3)})`; }));
}
function sound(on) { dials.forEach((b) => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Turn music off' : 'Turn music on'); if (!on) $$('i', b).forEach((n) => { n.style.transform = ''; }); }); if (on) score.play().catch(() => sound(false)); else score.stop(); }
dials.forEach((b) => b.addEventListener('click', () => sound(!score.on))); document.addEventListener('visibilitychange', () => { if (score.on) document.hidden ? score.C?.suspend() : score.C?.resume(); });

/* ---------- buttons and dialogs ---------- */
function motion(v) {
  paused = v; if (!v) { if (calm) { calm = false; root.classList.replace('calm', 'motion-ok'); measure(); y = scrollY; if (scrollY < vh * .5) { intro = 0; born = performance.now(); } } note.hidden = true; }
  set(root, 'still', v); $$('[data-motion]').forEach((b) => { b.setAttribute('aria-pressed', v); const t = v ? (calm ? 'Turn on motion' : 'Play motion') : 'Pause motion'; if (b.classList.contains('motion')) b.setAttribute('aria-label', t); else b.textContent = t; }); const hall = scenes?.films.hall?.vid; if (hall && v) hall.pause(); loops.forEach((l) => l.near && l.src && !v ? l.play().catch(() => {}) : l.pause());
}
$$('[data-motion]').forEach((b) => b.addEventListener('click', () => { motion(!paused); memory.set(paused ? null : 'on'); })); if (calm) motion(true);
if (calm && !choice) note.hidden = false; $('.btn', note).addEventListener('click', () => { motion(false); memory.set('on'); }); $('.close', note).addEventListener('click', () => { note.hidden = true; memory.set('still'); });
const contact = $('#contact'), film = $('#film'), video = $('video', film), open = (d) => { close(); d.showModal(); modal = d === film; if (modal) score.quiet(0); };
const line = navigator.connection || {}, thin = !!line.saveData || /2g|3g/.test(line.effectiveType || ''), { best, src, light } = video.dataset, sharp = !small && !thin && innerWidth * (devicePixelRatio || 1) > 1950 && video.canPlayType('video/mp4; codecs="av01.0.12M.08, mp4a.40.2"') === 'probably';
const show = reel(film, thin ? [light, src] : [...(sharp ? [best] : []), src, light]);
$$('[data-contact]').forEach((b) => b.addEventListener('click', () => open(contact))); $$('[data-film]').forEach((b) => { for (const e of ['pointerenter', 'focus', 'touchstart']) b.addEventListener(e, () => show.warm(true), { passive: true }); b.addEventListener('click', () => { open(film); show.play(); }); });
const early = () => setTimeout(() => { if (!thin && !test && !document.hidden) show.warm(!small); }, 2500); document.readyState === 'complete' ? early() : addEventListener('load', early, { once: true }); // the first seconds are here before anyone presses play
film.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.preventDefault(); }, { passive: false }); // the page stays where it was while the film plays
for (const d of [contact, film]) { $('[data-close]', d).addEventListener('click', () => d.close()); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); d.addEventListener('close', () => { modal = false; show.stop(); score.quiet(1); }); }
$('#copy').addEventListener('click', async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText('info@sequent.com'); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('.mail')); b.textContent = 'Selected, press copy'; } setTimeout(() => { b.textContent = 'Copy address'; }, 2200); });

/* ---------- start ---------- */
function start() {
  try { scenes = new Scenes(canvas, density(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight) < 1.6); born = performance.now(); } catch (e) { root.classList.add('no-gl'); for (const [k, id] of [['hero', 'home'], ['goods', 'products'], ['line', 'factory'], ['inspect', 'ai'], ['network', 'network'], ['tool', 'people'], ['mark', 'connection']]) { const i = Object.assign(new Image(), { src: `media/still-${k}.jpg`, alt: '', className: 'fallback', loading: 'lazy' }); ($('.pin', el[id]) || el[id]).prepend(i); } $$('.tag,.focus').forEach((n) => n.remove()); }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); scenes = null; }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  measure(); y = scrollY; if (scenes && !test) (globalThis.requestIdleCallback || ((f) => setTimeout(f, 900)))(() => { scenes?.stock(); setTimeout(() => scenes?.bench(), 600); setTimeout(() => scenes?.relief(), 1400); }, { timeout: 4000 }); if (scenes) new IntersectionObserver((e, me) => { if (e.some((x) => x.isIntersecting)) { me.disconnect(); footage(); } }, { rootMargin: '160% 0px' }).observe(el.build);
  new ResizeObserver(measure).observe(document.body); addEventListener('resize', measure); document.fonts?.ready.then(measure); if (test) test({ frame, scenes, site, WORK, SHELF, measure, score, mixFor, set(o) { if ('T' in o) T = o.T; if ('intro' in o) intro = o.intro; if ('mouse' in o) { Object.assign(mouse, o.mouse); } if ('turn' in o) { turn[0] = turnTo[0] = o.turn; } if ('bench' in o) bench = o.bench; }, box, footage }); else requestAnimationFrame(loop);
}
requestAnimationFrame(() => setTimeout(start));
