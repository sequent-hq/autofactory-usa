// The film. It gets ready before anyone presses play, and it never waits long on one connection: a request that brings nothing is dropped and asked again.
const now = () => performance.now(), WAIT = [3500, 4500, 6000, 9000];
export function reel(dialog, copies) { // copies: the sharpest this screen can use first, then lighter ones
  const video = dialog.querySelector('video'); let at = -1, again = 0, want = false, end = 0, moved = 0, dry = 0, place = 0, timer = 0, soon = 0, slips = 0; const bad = new Set(), last = copies.length - 1;
  const ahead = () => { const b = video.buffered; let e = 0; for (let i = 0; i < b.length; i++) if (b.start(i) <= video.currentTime + .5) e = Math.max(e, b.end(i)); return e; }, show = (v) => dialog.classList.toggle('wait', v);
  const next = (n) => { for (let i = n; i <= last; i++) if (!bad.has(i)) return i; for (let i = last; i >= 0; i--) if (!bad.has(i)) return i; bad.clear(); return Math.min(n, last); };
  function ask(n) { clearTimeout(soon); place = video.currentTime || place; at = n; end = 0; moved = now(); video.src = copies[n]; const t = place; if (t > .1) video.addEventListener('loadedmetadata', () => { video.currentTime = t; }, { once: true }); if (want) video.play().catch(() => {}); }
  function look() {
    const t = now(), e = ahead(); if (e > end + .02) { end = e; moved = t; } if (video.readyState > 2 || video.ended || video.paused) { dry = moved = t; if (video.readyState > 2) { again = slips = 0; place = video.currentTime; } return show(false); }
    show(t - dry > 300);
    if (t - moved > WAIT[Math.min(again, 3)]) { again++; ask(next(again % 2 ? at + 1 : at)); } else if (t - dry > 12000 && at < last) { dry = t; ask(next(at + 1)); } // nothing arrives: ask again. Too little arrives: a lighter copy
  }
  video.addEventListener('progress', () => { moved = now(); }); // a sign of life, even before there is a picture
  video.addEventListener('error', () => { if (at < 0 || !video.error) return; bad.add(at); clearTimeout(soon); if (want || slips < 3) soon = setTimeout(() => ask(next(at + 1)), slips++ < 2 ? 100 : 1500); }); // a copy that can't be opened gives way to the next one
  addEventListener('online', () => { if (want && video.readyState < 3) { bad.clear(); ask(at); } });
  const warm = (all) => { if (at >= 0) { if (all) video.preload = 'auto'; return; } video.preload = all ? 'auto' : 'metadata'; ask(0); let left = 3; const t = setInterval(() => { if (want || video.readyState > 0 || !left) clearInterval(t); else if (now() - moved > 6000) { left--; ask(at); } }, 1000); };
  return { warm, play() { want = true; again = 0; warm(true); if (video.error) ask(next(at)); dry = moved = now(); end = ahead(); clearInterval(timer); timer = setInterval(look, 250); video.play().catch(() => {}); look(); }, stop() { want = false; clearInterval(timer); clearTimeout(soon); video.pause(); show(false); } };
}
// the same care for the silent clips: one that brings no picture is asked for again
export const steady = (v) => { let left = 3; const t = setInterval(() => { if (v.readyState > 1 || !left) clearInterval(t); else if (v.near !== false) { left--; const on = !v.paused; v.load(); if (on) v.play().catch(() => {}); } }, 9000); return v; };
