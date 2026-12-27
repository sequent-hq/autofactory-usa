// The page's own music, silent until the visitor turns it on. Five loops of eight bars run on one clock (128 beats a minute, G minor, the film's tune and instruments).
// Each part of the page brings its own layers up and lets the others go, so the piece follows the visitor and never has to start again.
const LAYERS = ['bed', 'glass', 'motor', 'steel', 'lights'], LOOP = 15, LEAD = .1, BANDS = [[1, 3], [4, 10], [12, 30], [60, 170]];

export class Score {
  constructor(folder = 'media/') { this.folder = folder; this.on = false; this.part = {}; this.want = null; this.hush = 1; this.bands = [0, 0, 0, 0]; this.range = [[.45, .64], [.36, .47], [.22, .36], [.03, .10]]; }

  // must be called from a click: browsers only let a visitor start sound
  async play() {
    this.on = true; if (!this.C) this.build(); const { C } = this; this.ready ??= this.load(); if (C.state !== 'running') await C.resume(); this.level(1.1); await this.ready;
  }
  stop() { this.on = false; this.level(.25); clearTimeout(this.nap); this.nap = setTimeout(() => { if (!this.on) this.C?.suspend(); }, 1600); }

  build() {
    const C = this.C = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ latencyHint: 'playback' }), gain = (v, to) => { const g = C.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.ear = C.createAnalyser(); this.ear.fftSize = 1024; this.ear.smoothingTimeConstant = .35; this.ear.minDecibels = -78; this.ear.maxDecibels = -16; this.ear.connect(C.destination); this.bins = new Uint8Array(this.ear.frequencyBinCount);
    this.safe = C.createDynamicsCompressor(); Object.assign(this.safe.threshold, { value: -9 }); this.safe.knee.value = 8; this.safe.ratio.value = 6; this.safe.attack.value = .004; this.safe.release.value = .16; this.safe.connect(this.ear);
    this.out = gain(0, this.safe);
    this.wall = C.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.Q.value = .5; this.wall.frequency.value = 18000; this.wall.connect(this.out); // what you hear through a wall: only the plant's own layers pass through it
    this.start = C.currentTime + .12; for (const k of LAYERS) this.part[k] = { g: gain(0, k === 'bed' || k === 'glass' ? this.out : this.wall), v: 0 };
  }
  load() {
    return Promise.all(LAYERS.map(async (k) => {
      const r = await fetch(`${this.folder}score-${k}.mp3`); if (!r.ok) throw new Error(`${k} ${r.status}`); const { C } = this, sound = await C.decodeAudioData(await r.arrayBuffer());
      const s = C.createBufferSource(), now = Math.max(C.currentTime + .03, this.start); s.buffer = sound; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + LOOP; s.connect(this.part[k].g); s.start(now, LEAD + (now - this.start) % LOOP); this.part[k].on = true;
    }));
  }
  level(slow = .3) { if (this.C) this.out.gain.setTargetAtTime(this.on ? this.hush : 0, this.C.currentTime, slow); }
  quiet(v) { if (this.hush !== v) { this.hush = v; if (this.on) this.level(v ? .5 : .12); } } // steps back for the film

  // mix: how loud each layer should be (0 to 1) and how open the wall is (0 to 1). Called every frame, passes on only what changed.
  follow(mix) {
    if (!this.on || !this.C) return; const t = this.C.currentTime;
    for (const k of LAYERS) { const p = this.part[k], v = mix[k] || 0; if (Math.abs(v - p.v) > .015 || !v && p.v) { p.v = v; p.g.gain.setTargetAtTime(v * v, t, .42); } }
    if (this.was === undefined || Math.abs(mix.open - this.was) > .01) { this.was = mix.open; this.wall.frequency.setTargetAtTime(260 * 70 ** mix.open, t, .14); }
  }
  // four numbers from 0 to 1 for the little bars on the button: bass, body, tune, sparkle. Each finds its own range, so they move in quiet parts too.
  hear() {
    const b = this.bins, B = this.bands; if (!this.on || !this.C) return B.fill(0); this.ear.getByteFrequencyData(b);
    BANDS.forEach(([a, z], i) => { let s = 0; for (let j = a; j < z; j++) s += b[j]; const x = s / (z - a) / 255, r = this.range[i]; r[0] += (x - r[0]) * (x < r[0] ? .25 : .006); r[1] += (x - r[1]) * (x > r[1] ? .4 : .006); const v = Math.min(1, Math.max(0, (x - r[0]) / Math.max(.05, r[1] - r[0]))) * Math.min(1, x * 12); B[i] += (v - B[i]) * (v > B[i] ? .55 : .2); }); return B;
  }
}

const mix3 = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
// [place in the story, bed, glass, motor, steel, lights, wall]
const at = (list, u) => { let i = 0; while (i < list.length - 2 && u > list[i + 1][0]) i++; const [a, b] = [list[i], list[i + 1]], t = Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))), m = ([, bed, glass, motor, steel, lights, open]) => ({ bed, glass, motor, steel, lights, open }); return mix3(m(a), m(b), t); };
// the building goes up: steel, then machines, then walls that shut the sound in; the camera flies through the door and it opens up; the lights go out; the walk
const PLANT = [[0, 1, .45, .30, 0, 0, .55], [1.2, .85, .4, .45, .62, 0, .80], [3.6, .7, .5, .80, .85, .2, 1], [5.4, .7, .5, .85, .86, .45, 1], [6.4, .8, .5, .86, .86, .55, .46], [7.5, .85, .5, .88, .82, .7, .34], [8.1, .8, .6, .88, .85, .82, .46], [8.75, .7, .8, .88, .82, .86, 1], [9.6, .65, .75, .88, .86, .86, 1], [10.35, .65, .75, .88, .86, .86, 1], [10.6, .9, .9, .80, .25, .62, .55], [11.2, .9, .95, .7, 0, .5, .5], [12.2, 1, .9, .55, 0, .35, .62]];
const HOME = [[0, 1, .5, 0, 0, 0, 1], [.35, .95, .8, .35, 0, 0, .55], [1, .85, 1, .5, 0, 0, .6]], GOODS = [[0, .85, 1, .5, 0, 0, .6], [7.2, .8, 1, .62, 0, 0, .72], [8.1, .9, 1, .55, 0, .75, .9], [9, .9, 1, .6, 0, .75, .9]], LINE = [[0, .6, .7, .85, 0, 0, .85], [3.6, .6, .7, .95, .45, 0, 1], [4.6, .8, 1, .7, .15, .2, .72], [8, .8, 1, .72, .15, .35, .8]];
const STILL = { results: [.85, .95, .6, 0, .3, .75], proof: [.9, .9, .62, .3, .3, .8], network: [.75, 1, .7, 0, .72, .9], people: [.85, .9, .7, .4, .3, .85], connection: [.85, .95, .8, .45, .85, 1] };
export const mixFor = (id, v) => id === 'home' ? at(HOME, v) : id === 'products' ? at(GOODS, v) : id === 'factory' || id === 'ai' ? at(LINE, v) : id === 'build' ? at(PLANT, v) : at([[0, ...(STILL[id] || STILL.people)], [1, ...(STILL[id] || STILL.people)]], 0);
