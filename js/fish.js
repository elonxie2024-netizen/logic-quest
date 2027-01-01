// Fish: now and then a dark shape passes under the water. Only there to look at; nothing touches them and nothing is saved.
//  - update(dt, locked, cam), draw(g, cx, cy): in the world, drawn right after the ground so foam, ripples and boats lie over them
//  - ride(g, clock, horizon): the two that pass while you row away from the island
const Fish = (() => {
  // len, wide: in pixels. slim: where along it it's thickest; v: speed; tail: how wide the fin is
  const KINDS = {
    small: { len: 7, wide: 1.2, v: 13, tail: 1.5 }, mid: { len: 11, wide: 1.9, v: 11, tail: 2.3 },
    long: { len: 16, wide: 1.3, v: 15, tail: 1.8 }, big: { len: 24, wide: 3.7, v: 6, tail: 4.4 },
  };
  const DIRS = 16, BEND = [0, 1, 0, -1], TONES = [0, 0.09, 0.17, 0.25], DARK = '16,52,112';
  let seed = 31;
  const rnd = (a, b) => a + (b - a) * ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const shapes = {};
  // the rows of pixels a fish covers, for each of 16 directions (0 = right, going round clockwise) and 4 moments of its tail
  function shape(kind, dir, beat) {
    const key = kind + dir + '.' + beat; if (shapes[key]) return shapes[key];
    const K = KINDS[kind], a = dir / DIRS * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), on = {}, bend = BEND[beat] * Math.max(1.2, K.len * 0.13);
    for (let u = 0; u <= 1; u += 0.02) {                                                          // from the nose to the tip of the tail
      const w = u < 0.8 ? K.wide * Math.max(0.3, Math.sin(Math.PI * Math.pow(Math.min(1, u * 1.02 + 0.06), 0.72))) : u < 0.86 ? 0.4 : K.tail * (u - 0.8) / 0.2;
      const x = K.len * (0.5 - u), y = bend * Math.pow(Math.max(0, u - 0.25) / 0.75, 1.6);
      for (let v = -w; v <= w; v += 0.4) { const px = Math.round(x * c - (y + v) * s), py = Math.round(x * s + (y + v) * c); (on[py] = on[py] || new Set()).add(px); }
    }
    const rows = [];
    for (const y in on) { const xs = [...on[y]].sort((p, q) => p - q); let x0 = xs[0], x1 = x0; for (const x of xs.slice(1)) { if (x > x1 + 1) { rows.push([x0, +y, x1 - x0 + 1]); x0 = x; } x1 = x; } rows.push([x0, +y, x1 - x0 + 1]); }
    return (shapes[key] = rows);
  }

  // where they can swim, and where the water shows. At the dock they pass under the pier
  const port = () => World.place === 'port';
  const free = (x, y) => (port() ? x > 24 && x < 614 && y > 201 && y < 246 : x > 8 && y > 8 && x < World.W - 8 && y < World.H - 8 && World.distToLand(Math.round(x), Math.round(y)) > 13);
  const seen = (x, y) => (port() ? y > 192 && (y > 203 || (x > 14 && x < 628)) && !(x >= Port.PIER.x0 - 1 && x <= Port.PIER.x1 && y < Port.PIER.y1 + 7) : World.isWater(x, y));

  let shoal = null, wait = 14;                                 // one visit at a time: { list, x, y, h, want, ... }
  function reset() { shoal = null; wait = rnd(6, 16); }
  function arrive(cam) {
    for (let i = 0; i < 40; i++) {
      const x = cam.x + rnd(24, 296), y = cam.y + rnd(20, 172), h = Math.floor(rnd(0, 8)) * 2;
      if (!free(x, y) || !free(x + Math.cos(h * Math.PI / 8) * 30, y + Math.sin(h * Math.PI / 8) * 30)) continue;
      const r = rnd(0, 1), kind = r < 0.34 ? 'mid' : r < 0.54 ? 'long' : r < 0.66 ? 'big' : 'small', n = kind === 'small' ? 1 + Math.floor(rnd(0, 5)) : kind === 'mid' && r < 0.1 ? 2 : 1, list = [];
      for (let k = 0; k < n; k++) list.push({ late: k * rnd(0.35, 0.6), ox: k ? rnd(-4, 4) : 0, oy: k ? rnd(-6, 6) : 0, beat: rnd(0, 4) });
      shoal = { kind, list, x, y, h, want: h, turn: 0, think: rnd(2, 4), t: 0, life: rnd(9, 15) + (kind === 'big' ? 5 : 0), path: [], go: rnd(0, 6) };
      return true;
    }
    return false;
  }
  const FADE = 0.3;                                            // how long each step of coming up or going down takes
  function update(dt, locked, cam) {
    if (!shoal) { if (!locked && (wait -= dt) < 0 && !arrive(cam)) wait = 3; return; }
    const q = shoal, K = KINDS[q.kind];
    if (locked && !port()) q.life = Math.min(q.life, q.t + 1);     // while something is going on at the beach they stay down
    q.t += dt; q.go += dt;
    const glide = 0.55 + 0.45 * Math.max(0, Math.sin(q.go * 1.5)), v = K.v * glide;       // a few strokes, then drifting
    if ((q.think -= dt) < 0) { q.think = rnd(1.5, 4); q.want = q.h + Math.round(rnd(-2.4, 2.4)); }
    if ((q.turn -= dt) < 0) {
      q.turn = q.kind === 'big' ? 0.36 : 0.18;
      const clear = (h) => { const c = Math.cos(h * Math.PI / 8), s = Math.sin(h * Math.PI / 8); return free(q.x + c * 12, q.y + s * 12) && free(q.x + c * 24, q.y + s * 24); };
      if (!clear(q.want)) for (let d = 1; d <= 8; d++) { const a = q.want >= q.h ? 1 : -1; if (clear(q.h + a * d)) { q.want = q.h + a * d; break; } if (clear(q.h - a * d)) { q.want = q.h - a * d; break; } }
      q.h += Math.sign(q.want - q.h);
    }
    const a = q.h * Math.PI / 8; q.x += Math.cos(a) * v * dt; q.y += Math.sin(a) * v * dt;
    q.path.push([q.x, q.y, ((q.h % 16) + 16) % 16, q.t]); if (q.path.length > 240) q.path.shift();
    for (const f of q.list) f.beat += dt * (2 + 5 * glide) * (q.kind === 'big' ? 0.6 : 1);
    if (!free(q.x, q.y)) q.life = Math.min(q.life, q.t + 0.9);
    if (q.t > q.life + 3) { shoal = null; wait = rnd(16, 38); }
  }
  // tone for tone darker as it comes up, and back
  const tone = (t, life) => TONES[Math.max(0, Math.min(3, Math.floor(t / FADE), Math.floor((life - t) / FADE) + 1))];
  function draw(g, cx, cy) {
    const q = shoal; if (!q) return;
    for (const f of q.list) {
      const late = q.t - f.late, a = tone(late, q.life); if (!a || late < 0) continue;
      let p = null; for (let i = q.path.length - 1; i >= 0; i--) if (q.path[i][3] <= late) { p = q.path[i]; break; }
      if (!p) continue;
      const x = Math.round(p[0] + f.ox), y = Math.round(p[1] + f.oy); if (x < cx - 20 || x > cx + 340 || y < cy - 20 || y > cy + 200) continue;
      g.fillStyle = `rgba(${DARK},${a})`;
      for (const [dx, dy, w] of shape(q.kind, p[2], Math.floor(f.beat) % 4)) for (let i = 0, from = -1; i <= w; i++) {
        const on = i < w && seen(x + dx + i, y + dy);
        if (on && from < 0) from = i; else if (!on && from >= 0) { g.fillRect(x + dx + from - cx, y + dy - cy, i - from, 1); from = -1; }
      }
    }
  }

  // rowing out: a few small ones beside the boat, later a big one on the other side. [from, to, kind, x, y, dir, dx, dy]
  const RIDE = [[1.4, 4.4, 'small', 26, 142, 15, 9, -4], [1.7, 4.6, 'small', 15, 148, 15, 9, -4], [1.9, 4.3, 'small', 33, 151, 15, 9, -4], [4.8, 8, 'big', 290, 128, 8, -7, 0]];
  function ride(g, clock) {
    for (const [t0, t1, kind, x, y, dir, vx, vy] of RIDE) {
      const u = clock - t0, a = u > 0 && clock < t1 ? tone(u, t1 - t0) : 0; if (!a) continue;
      g.fillStyle = `rgba(${DARK},${a * 1.4})`;
      for (const [dx, dy, w] of shape(kind, dir, Math.floor(clock * (kind === 'big' ? 3 : 6) + x) % 4)) g.fillRect(Math.round(x + vx * u) + dx, Math.round(y + vy * u) + dy, w, 1);
    }
  }
  return { update, draw, ride, reset, _test: { shoal: () => shoal, shape, KINDS, arrive, tone } };
})();
