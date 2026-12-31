// Fx: the small things that make a place move. Rings and foam on water, glints, blinks and wind.
// Everything here is only looked at: it never decides anything and is never saved. All of it moves in whole pixels and in
// drawn steps (a ring has three pictures), never by fading smoothly.
//  - Game calls update, under (on the ground, below everyone) and over (above them)
//  - wind(x, y, t): 0 to 1, slow gusts that cross the place, so neighbouring trees don't move in time
const Fx = (() => {
  const MOST = 70;                                       // never more bits than this at once; the oldest go first
  let bits = [], now = 0;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const hash = (a, b) => { const v = Math.sin(a * 12.9898 + (b || 0) * 78.233) * 43758.5453; return v - Math.floor(v); };
  function add(o) { bits.push(o); if (bits.length > MOST) bits.shift(); }

  function ring(x, y, size, wait) { add({ kind: 'ring', x, y, size: size || 1, age: -(wait || 0), life: 0.5 }); }
  function foam(x, y, w) { add({ kind: 'foam', x, y, w, age: 0, life: rnd(0.8, 1.2) }); }
  function glint(x, y, wait) { add({ kind: 'glint', x, y, age: -(wait || 0), life: 0.36 }); }
  // a few glints round a spot, one after the other
  function glints(x, y, r) { for (let i = 0; i < 5; i++) { const a = i * 2.51 + 0.6; glint(x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r * 0.8), i * 0.1); } }

  // what a moving boat leaves on the water
  let was = null;
  function wake() {
    const b = Voyage.boat();
    if (!b || !was || was.b !== b) { was = b ? { b, y: b.y } : null; return; }
    const d = b.y - was.y;
    if (Math.abs(d) < 5) return;
    was.y = b.y;
    if (Math.abs(d) > 12) return;                          // it was put somewhere, it didn't sail there
    const back = d > 0 ? -5 : 3;
    foam(b.x - 17 + rnd(-2, 2), b.y + back, 7); foam(b.x + 11 + rnd(-2, 2), b.y + back, 7);
    if (Math.random() < 0.6) foam(b.x + rnd(-9, 3), b.y + back - Math.sign(d) * 2, 5);
  }

  function update(dt) {
    now += dt;
    for (const b of bits) b.age += dt;
    bits = bits.filter((b) => b.age < b.life);
    wake();
  }

  // the pictures of a glint: a dot, a small cross, a larger one, a dot
  function star(g, x, y, u) {
    const R = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
    if (u < 0.25 || u >= 0.8) { R(0, 0, 1, 1, '#ffe27a'); return; }
    if (u >= 0.45 && u < 0.65) { R(-2, 0, 5, 1, '#ffe27a'); R(0, -2, 1, 5, '#ffe27a'); }
    R(-1, 0, 3, 1, '#fff6d8'); R(0, -1, 1, 3, '#fff6d8');
  }
  const RINGS = [[2, 1], [4, 1], [6, 2]];
  function under(g, cx, cy) {
    for (const b of bits) {
      if (b.age < 0) continue;
      const x = Math.round(b.x) - cx, y = Math.round(b.y) - cy, u = b.age / b.life;
      if (b.kind === 'foam') { const w = u < 0.4 ? b.w : u < 0.7 ? b.w - 3 : 2; g.fillStyle = u < 0.4 ? '#e8f6ff' : u < 0.7 ? '#bfe3ff' : '#8fd6f4'; g.fillRect(x + ((b.w - w) >> 1), y, w, 1); }
      else if (b.kind === 'ring') {
        const k = Math.floor(u * 3), [rx, ry] = RINGS[k], w = rx * b.size;
        g.fillStyle = ['#ffffff', '#d6efff', '#a8def6'][k];
        const l = k === 2 ? w - 2 : w;                                  // the last one is breaking up
        g.fillRect(x - (l >> 1), y - ry, l, 1); g.fillRect(x - (l >> 1) + (k === 2 ? 1 : 0), y + ry, l, 1);
        g.fillRect(x - w, y - ry + 1, 1, ry * 2 - 1); g.fillRect(x + w, y - ry + 1, 1, ry * 2 - 1);
      }
    }
  }
  function over(g, cx, cy) {
    for (const b of bits) if (b.kind === 'glint' && b.age >= 0) star(g, Math.round(b.x) - cx, Math.round(b.y) - cy, b.age / b.life);
  }
  // glints along the edge of something on the screen, for a moment. age: seconds since it began
  function sparkle(g, x, y, w, h, age) {
    if (age < 0 || age > 1) return;
    for (let i = 0; i < 9; i++) {
      const u = (age - hash(i, 3) * 0.55) / 0.36; if (u < 0 || u >= 1) continue;
      const p = (i + hash(i, 5) * 0.6) / 9 * (w + h * 2);                 // up the left side, along the top, down the right
      star(g, Math.round(p < h ? x : p < h + w ? x + p - h : x + w), Math.round(p < h ? y + h - p : p < h + w ? y : y + p - h - w), u);
    }
  }

  // are these eyes shut right now? who: any number; everyone keeps their own time, and now and then it's twice
  function blink(who, t) {
    const every = 2.8 + hash(who, 1) * 2.6, u = t + hash(who, 2) * every, v = u % every;
    return v < 0.13 || (hash(who, Math.floor(u / every)) > 0.75 && v > 0.27 && v < 0.38);
  }
  function wind(x, y, t) { return Math.max(0, Math.min(1, 0.55 + 0.32 * Math.sin(t * 0.55 - x * 0.013 + y * 0.004) + 0.22 * Math.sin(t * 0.23 - x * 0.005 + y * 0.02))); }
  // which way something leans: -1, 0 or 1. It stands still in a lull, and each thing swings at its own pace
  function lean(x, y, t, speed) {
    if (wind(x, y, t) < 0.32) return 0;
    const h = hash(x, y);
    return [-1, 0, 1, 0][Math.floor(t * speed * (0.8 + h * 0.4) + h * 4) % 4];
  }

  return { ring, foam, glint, glints, sparkle, update, under, over, blink, wind, lean, now: () => now, clear() { bits = []; was = null; }, _test: { bits: () => bits } };
})();
