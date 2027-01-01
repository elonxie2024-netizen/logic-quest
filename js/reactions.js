// Reactions: walk up to any ordinary thing and press E, and something small happens. It's all shown, never explained:
// no prompt, no reward. Puzzles, X, Puff and the boat come first; Game only calls look() when none of them is in reach.
//  - KINDS says what each type of object does, so a new region only needs a row for each new kind of thing in it
//  - two things hide a second one: a palm lets go of a coconut after a few shakes, and one rock has a crab under it
// Only the crab and X's remark are remembered in a save (progress.seen); everything else is over in a few seconds.
const Reactions = (() => {
  const REACH = 5;                       // how close your feet must be to the edge of a thing
  const NUT_AFTER = 4, REMARK_AT = 5;    // shakes until the coconut falls; tries in a row until X says something
  const LEAF = { palm: ['#5ac25a', '#2f9e44', '#1f7a35'], tree: ['#b4f09a', '#dcea7c', '#1b5e2e'], bush: ['#b4f09a', '#dcea7c', '#1c5a2c'] };   // light and dark enough to show against the grass
  // crown: how high the leaves hang and how far they spread; hold: how long you stand there doing it
  const KINDS = {
    bush: { act: rustle },
    tree: { act: shake, crown: [22, 8] },
    palm: { act: shake, crown: [29, 11] },
    rock: { act: push },
    water: { act: splash },
    // at the dock
    crate: { act: knock, tone: 190 }, barrel: { act: knock, tone: 140 }, sacks: { act: knock, tone: 90, dusty: true },
    pots: { act: (o) => { shakes.set(o, { t: 0, dur: 0.4 }); Sound.clink(); } },
    laundry: { act: (o) => { shakes.set(o, { t: 0, dur: 0.9 }); Sound.rustle(); } },
    bell: { act: (o) => { act = { kind: 'shake', t: 0, dur: 0.3 }; shakes.set(o, { t: 0, dur: 1.1 }); Sound.bell(2.2); } },
    gull: { act: (o) => Birds.flee(o), reach: 24 },
  };
  const REMARK = [155, 'normal', "That's five times now. I was counting."];

  let shakes = new Map();                // object -> { t, dur }: what is moving right now
  let bits = [], nuts = [], dropped = new Set(), crab = null;
  let act = null;                        // what you are doing: { kind, t, dur, ... }
  let last = null, tries = 0, remark = false, inside = new Set();

  function reset() { shakes = new Map(); bits = []; nuts = []; dropped = new Set(); crab = null; act = null; last = null; tries = 0; remark = false; inside = new Set(); }

  const rnd = (a, b) => a + Math.random() * (b - a);
  const any = (l) => l[Math.floor(Math.random() * l.length)];
  function bit(o) { bits.push(Object.assign({ h: 0, vx: 0, vy: 0, vh: 0, fall: 0, age: 0, life: 1, s: 1, sway: 0 }, o)); }

  // ---- finding what's in front of you ----
  // the gap between your feet and the edge of an object
  function gap(p, i) {
    const o = World.objects[i], c = o.span ? { x: o.x, y: o.y - 2, w: o.span, h: 2 } : World.colliders[i];      // span: something hanging between two poles
    return Math.hypot(Math.max(0, c.x - (p.x + 4), p.x - 4 - (c.x + c.w)), Math.max(0, c.y - p.y, p.y - 4 - (c.y + c.h)));
  }
  // the nearest water within a few steps, or null
  function sea(p) {
    if (World.distToWater(Math.round(p.x), Math.round(p.y)) > 9) return null;
    for (let r = 2; r <= 12; r++) for (let a = 0; a < 16; a++) {
      const x = Math.round(p.x + Math.cos(a * Math.PI / 8) * r), y = Math.round(p.y + Math.sin(a * Math.PI / 8) * r);
      if (World.isWater(x, y)) return { type: 'water', x, y };
    }
    return null;
  }
  function find(p) {
    let best = null, bd = 1e9;
    World.objects.forEach((o, i) => {
      if (o.special || !KINDS[o.type] || o.fly || Math.abs(o.x + (o.span || 0) / 2 - p.x) > 30 + (o.span || 0) / 2 || Math.abs(o.y - p.y) > 30) return;
      const d = gap(p, i);
      if (d > (KINDS[o.type].reach || REACH)) return;
      const score = d + (Game.dirToward(p.x, p.y, o.x, o.y) === p.dir ? 0 : 3);      // between two, the one you're facing
      if (score < bd) { bd = score; best = o; }
    });
    return best || sea(p);
  }

  // E, with nothing more important around. Returns the kind of thing that reacted, or null
  function look() {
    const p = Game.p;
    if (act) return null;
    const o = find(p);
    if (!o) return null;
    const same = last && (o.type === 'water' ? last.type === 'water' && Math.hypot(o.x - last.x, o.y - last.y) < 30 : o === last);
    tries = same ? tries + 1 : 1; last = o;
    p.dir = Game.dirToward(p.x, p.y, o.x, o.y);
    KINDS[o.type].act(o, p);
    if (tries === REMARK_AT && !Game.progress.seen.remark && xWatching()) remark = true;
    return o.type;
  }
  const xWatching = () => { const x = Game.actors.x; return !!x && Game.flags.introDone && !x.moving && Math.hypot(x.x - Game.p.x, x.y - Game.p.y) < 75; };

  // ---- what they do ----
  function leaves(o, n) {
    const [up, wide] = KINDS[o.type].crown || [7, 6];
    for (let i = 0; i < n; i++) bit({ x: o.x + rnd(-wide, wide), y: o.y + rnd(0, 3), h: up + rnd(-3, 3), vh: -rnd(13, 20), sway: rnd(4, 9), phase: rnd(0, 6), life: up / 16 + 1, s: 2, c: any(LEAF[o.type]) });
  }
  function knock(o) { const k = KINDS[o.type]; act = { kind: 'shake', t: 0, dur: 0.22 }; shakes.set(o, { t: 0, dur: 0.25 }); Sound.knock(k.tone); for (let i = 0; i < (k.dusty ? 6 : 2); i++) puff(o.x + rnd(-5, 5), o.y + 1); }
  function rustle(o) { shakes.set(o, { t: 0, dur: 0.45 }); leaves(o, 3); Sound.rustle(); }
  function shake(o, p) {
    act = { kind: 'shake', t: 0, dur: 0.35 };
    shakes.set(o, { t: 0, dur: 0.55 }); leaves(o, 6); Sound.rustle();
    // the puzzle's own palms keep every coconut they have
    if (o.type === 'palm' && !o.coco && tries >= NUT_AFTER && !dropped.has(o)) { dropped.add(o); dropNut(o, p); }
  }
  function push(o, p) {
    act = { kind: 'push', t: 0, dur: 0.95, o };
    if (o === crabRock() && !Game.progress.seen.crab) { Game.progress.seen.crab = true; act.dur = 0.6; act.crab = true; }
  }
  function splash(o, p) {
    act = { kind: 'splash', t: 0, dur: 0.95 };
    const l = Math.hypot(o.x - p.x, o.y - p.y) || 1, x = o.x + (o.x - p.x) / l * 3, y = o.y + (o.y - p.y) / l * 3;
    for (let i = 0; i < 14; i++) bit({ x: x + rnd(-4, 4), y: y + rnd(-1, 2), vx: rnd(-26, 26), h: 1, vh: rnd(34, 66), fall: 170, life: 0.7, s: i % 3 ? 1 : 2, c: any(['#e8f6ff', '#bfe3ff', '#7fd8f7']) });
    Fx.ring(x, y, 1); Fx.ring(x, y, 1.5, 0.16); Fx.ring(x + rnd(-6, 6), y + 2, 0.5, 0.45);
    Sound.splash();
  }

  // ---- the coconut that comes down: it lands beside you, sits a moment, then rolls down the beach and floats away ----
  function dropNut(o, p) {
    const side = p.x < o.x ? -1 : 1, to = Game.findStand(p.x + side * 12, p.y + 1);
    nuts.push({ x0: o.x, y0: o.y, x: o.x, y: o.y, to, h: 27, t: 0, stage: 'fall', turn: 0, v: 0, fade: 1 });
  }
  const hits = (x, y) => World.colliders.some((c) => !c.soft && x + 2 > c.x && x - 2 < c.x + c.w && y > c.y && y - 2 < c.y + c.h);
  function updateNut(n, dt) {
    n.t += dt;
    if (n.stage === 'fall') {
      const u = Math.min(1, n.t / 0.5);
      n.x = n.x0 + (n.to.x - n.x0) * u; n.y = n.y0 + (n.to.y - n.y0) * u; n.h = 27 * (1 - u * u);
      if (u >= 1) { n.stage = 'rest'; n.t = 0; Sound.thud(); for (let i = 0; i < 4; i++) puff(n.x, n.y); }
    } else if (n.stage === 'rest') {
      n.h = n.t < 0.24 ? Math.sin(n.t / 0.24 * Math.PI) * 4 : 0;
      if (n.t > 1.1) { n.stage = 'roll'; n.t = 0; }
    } else if (n.stage === 'roll') {
      n.v = Math.min(34, n.v + 30 * dt);
      let best = null, bd = 1e9;                          // downhill is toward the water, round anything in the way
      for (let a = 0; a < 16; a++) {
        const cx = Math.cos(a * Math.PI / 8), cy = Math.sin(a * Math.PI / 8), x = n.x + cx * 7, y = n.y + cy * 7;
        const d = World.distToWater(Math.round(x), Math.round(y)) + (hits(x, y) || hits(n.x + cx * 3, n.y + cy * 3) ? 50 : 0) - (n.dx === undefined ? 0 : (cx * n.dx + cy * n.dy) * 1.5);
        if (d < bd) { bd = d; best = [cx, cy]; }
      }
      [n.dx, n.dy] = best;
      n.x += n.dx * n.v * dt; n.y += n.dy * n.v * dt; n.turn += n.v * dt / 4;
      if (World.isWater(Math.round(n.x), Math.round(n.y))) { n.stage = 'float'; n.t = 0; for (let i = 0; i < 5; i++) bit({ x: n.x, y: n.y, vx: rnd(-14, 14), h: 1, vh: rnd(18, 34), fall: 150, life: 0.45, c: '#e8f6ff' }); Fx.ring(n.x, n.y, 1); Fx.ring(n.x + n.dx * 3, n.y + n.dy * 3, 1.5, 0.2); Sound.splash(0.6); }
      else if (n.t > 6) n.stage = 'gone';
    } else if (n.stage === 'float') {
      n.x += n.dx * 7 * dt; n.y += n.dy * 7 * dt;
      n.fade = Math.min(1, (3 - n.t) / 0.8);
      if (n.t >= 3) n.stage = 'gone';
    }
  }
  function puff(x, y) { bit({ x: x + rnd(-3, 3), y, vx: rnd(-12, 12), h: 1, vh: rnd(4, 12), life: 0.45, s: 2, c: World.surfaceAt(x, y) === 'grass' ? '#a98a55' : '#f7ecc4' }); }

  // ---- the crab: one ordinary rock, the one furthest from everything that matters ----
  let rock;
  function crabRock() {
    if (rock && World.objects.includes(rock)) return rock;
    const spots = World.objects.filter((o) => o.special).concat(World.spawn);
    let bd = -1; rock = null;
    for (const o of World.objects) {
      if (o.type !== 'rock' || o.special) continue;
      const d = Math.min(...spots.map((s) => Math.hypot(s.x - o.x, s.y - o.y)));
      if (d > bd) { bd = d; rock = o; }
    }
    return rock;
  }
  function crabOut(o) {
    const p = Game.p, side = p.x < o.x ? 1 : -1, at = Game.findStand(o.x + side * 13, o.y + 2);
    crab = { x: o.x + side * 5, y: o.y, at, way: null, t: 0, stage: 'out', side };
    shakes.set(o, { t: 0, dur: 0.4 });
    for (let i = 0; i < 5; i++) puff(o.x + side * 6, o.y);
    Sound.clack();
  }
  function crabWay(at) {                                  // to the closest bit of beach by the water
    let shore = null, bd = 1e9;
    for (let y = 4; y < World.H; y += 4) for (let x = 4; x < World.W; x += 4) {
      const d = Math.hypot(x - at.x, y - at.y);
      if (d < bd && World.distToWater(x, y) < 8 && Game.canStandAt(x, y)) { bd = d; shore = { x, y }; }
    }
    return shore ? Game.route(at, shore) : [];
  }
  const toward = (q, to, d) => { const dx = to.x - q.x, dy = to.y - q.y, l = Math.hypot(dx, dy); if (l <= d) { q.x = to.x; q.y = to.y; return true; } q.x += dx / l * d; q.y += dy / l * d; return false; };
  function updateCrab(dt) {
    const c = crab; c.t += dt;
    if (c.stage === 'out') { if (toward(c, c.at, 40 * dt)) { c.stage = 'glare'; c.t = 0; Sound.clack(); } }
    else if (c.stage === 'glare') { if (!c.way) c.way = crabWay(c.at); if (c.t > 1.1) { c.stage = 'walk'; c.t = 0; } }
    else if (c.stage === 'walk') {
      if (c.way.length) { if (toward(c, c.way[0], 32 * dt)) c.way.shift(); }
      else {                                              // off the sand and under
        const w = c.sea || (c.sea = nearWater(c));
        if (!w || toward(c, w, 32 * dt)) { for (let i = 0; i < 4; i++) bit({ x: c.x, y: c.y, vx: rnd(-10, 10), h: 1, vh: rnd(14, 26), fall: 150, life: 0.4, c: '#e8f6ff' }); Fx.ring(c.x, c.y, 1); crab = null; }
      }
    }
  }
  function nearWater(c) {
    for (let r = 4; r <= 24; r++) for (let a = 0; a < 16; a++) {
      const x = Math.round(c.x + Math.cos(a * Math.PI / 8) * r), y = Math.round(c.y + Math.sin(a * Math.PI / 8) * r);
      if (World.isWater(x, y)) return { x: c.x + (x - c.x) * (r + 4) / r, y: c.y + (y - c.y) * (r + 4) / r };
    }
    return null;
  }

  // ---- every frame. scene: a scene is running, so whatever you were doing stops ----
  function update(dt, scene) {
    const p = Game.p;
    for (const [o, s] of shakes) { s.t += dt; if (s.t >= s.dur) shakes.delete(o); }
    for (const b of bits) {
      b.age += dt;
      const up = b.h > 0;
      if (up) { b.vh -= b.fall * dt; b.h = Math.max(0, b.h + b.vh * dt); b.x += (b.vx + (b.sway ? Math.sin(b.age * 5 + b.phase) * b.sway : 0)) * dt; }
      if (up && b.h <= 0 && b.fall) b.age = Math.max(b.age, b.life - 0.1);            // a drop is gone where it lands
    }
    bits = bits.filter((b) => b.age < b.life);
    for (const n of nuts) updateNut(n, dt);
    nuts = nuts.filter((n) => n.stage !== 'gone');
    if (crab) updateCrab(dt);
    if (scene) { act = null; remark = false; inside.clear(); return; }

    if (act) {
      const was = act.t; act.t += dt;
      const passed = (t) => was < t && act.t >= t;
      if (act.kind === 'push') {
        for (const t of [0.05, 0.2, 0.35, 0.5]) if (passed(t)) { Sound.step('sand'); puff(p.x, p.y); }
        if (!act.crab && passed(0.6)) for (let i = 0; i < 4; i++) puff(p.x, p.y);                                    // your feet go out from under you
        if (!act.crab && passed(0.68)) { p.dir = 0; for (const s of [-1, 1]) bit({ x: p.x + s * 5, y: p.y, vx: s * 9, h: 15, vh: 12, fall: 50, life: 0.5, c: '#bfe3ff' }); }
      }
      if (act.kind === 'splash' && passed(0.35)) p.dir = 0;
      if (act.kind === 'splash') for (const t of [0.45, 0.6, 0.75]) if (passed(t)) bit({ x: p.x + rnd(-4, 4), y: p.y + 1, h: 3, vh: 0, fall: 60, life: 0.4, c: '#7fd8f7' });
      if (act.t >= act.dur) { const a = act; act = null; if (a.crab) crabOut(a.o); }
    }
    if (remark && !act) {
      remark = false;
      if (xWatching()) {
        Game.progress.seen.remark = true;
        const x = Game.actors.x; x.dir = Game.dirToward(x.x, x.y, p.x, p.y);
        Cutscene.play({ run: function* (D) { yield D.say(REMARK[0], 'X', REMARK[1], REMARK[2]); yield D.hide(); } });
        return;
      }
    }
    // brushing past a bush: once each time you come up against it
    for (const o of World.objects) {
      if (o.type !== 'bush') continue;
      const touching = Math.abs(o.x - p.x) < 12 && p.y - o.y > -9 && p.y - o.y < 8;
      if (!touching) inside.delete(o);
      else if (p.moving && !inside.has(o)) { inside.add(o); if (!shakes.has(o)) rustle(o); }
    }
    if (last && Math.hypot(last.x - p.x, last.y - p.y) > 40) { last = null; tries = 0; }
  }

  // ---- drawing ----
  // a tree or palm being shaken runs through its sway quickly: which of its four frames, or null
  function frame(o) { const s = shakes.get(o); return s ? [0, 1, 2, 1][Math.floor(s.t * 22) % 4] : null; }
  function nudge(o) { const s = shakes.get(o); return s ? [-1, 0, 1, 0][Math.floor(s.t * 22) % 4] : 0; }
  // how you're drawn while doing it: walking frame, a pixel or two of lean, and whether you look down at your feet
  function pose() {
    if (!act) return null;
    const p = Game.p, [vx, vy] = [[0, 1], [-1, 0], [1, 0], [0, -1]][p.dir], t = act.t;
    if (act.kind === 'shake') return { frame: Math.floor(t * 14) % 2 ? 1 : 3, dx: 0, dy: 0 };
    if (act.kind === 'push') {
      if (t < 0.6) return { frame: Math.floor(t * 16) % 4, dx: vx, dy: vy };
      return t < 0.68 ? { frame: 1, dx: -vx * 2, dy: -vy * 2 } : { frame: 0, dx: 0, dy: 0 };
    }
    return t < 0.35 ? { frame: t < 0.2 ? 1 : 0, dx: 0, dy: 0 } : { frame: 0, dx: 0, dy: 0, bow: true };
  }
  function drawPlayer(g, frames, x, y) {
    const a = pose(), p = Game.p;
    if (!a) return false;
    const img = frames[p.dir][a.frame];
    x += a.dx; y += a.dy;
    if (!a.bow) { g.drawImage(img, x, y); return true; }
    g.drawImage(img, 0, 9, 16, 11, x, y + 9, 16, 11);                    // head down, wet shoes
    g.drawImage(img, 0, 0, 16, 9, x, y + 2, 16, 9);
    g.fillStyle = '#7fd8f7'; g.fillRect(x + 5, y + 17, 2, 1); g.fillRect(x + 9, y + 17, 2, 1);
    return true;
  }

  // what lies or walks on the ground, sorted in with everything else by its feet
  function things() {
    const out = nuts.map((n) => ({ type: 'react', x: n.x, y: n.y, draw: (g, x, y) => drawNut(g, x, y, n) }));
    if (crab) out.push({ type: 'react', x: crab.x, y: crab.y, draw: drawCrab });
    return out;
  }
  function drawNut(g, x, y, n) {
    const wet = n.stage === 'float', h = Math.round(n.h) - (wet ? Math.round(Math.sin(n.t * 5)) - 1 : 0);
    g.globalAlpha = Math.max(0, n.fade);
    if (!wet) { g.fillStyle = 'rgba(90,60,20,0.3)'; g.fillRect(x - 2, y - 1, 5, 2); }
    y -= h;
    g.fillStyle = '#3a220d'; g.fillRect(x - 2, y - 5, 5, 5); g.fillRect(x - 3, y - 4, 7, wet ? 2 : 3);
    g.fillStyle = '#8a5a2b'; g.fillRect(x - 2, y - 4, 5, wet ? 2 : 3); g.fillRect(x - 1, y - 5, 3, 1);
    const k = Math.floor(n.turn * 2) % 4;                                  // a light patch goes round as it rolls
    g.fillStyle = '#c98d4e'; g.fillRect(x + [-1, 0, 1, 0][k], y + [-4, -5, -4, -3][k], 1, 1);
    if (wet) { g.fillStyle = '#bfe3ff'; g.fillRect(x - 4, y - 1 + h, 9, 1); }
    g.globalAlpha = 1;
  }
  function drawCrab(g, x, y) {
    const c = crab, glare = c.stage === 'glare', step = Math.floor(c.t * 10) % 2, R = (a, b, w, h, col) => { g.fillStyle = col; g.fillRect(x + a, y + b, w, h); };
    const dk = '#5a1410', red = '#e0503a', lit = '#ff8a6a', up = glare ? 3 + Math.floor(c.t * 7) % 2 : 0;
    R(-5, -1, 11, 1, 'rgba(90,60,20,0.3)');
    for (const s of [-1, 1]) {                                             // legs, then claws: raised at you while it glares
      const L = (a, w) => (s < 0 ? -a - w + 1 : a);
      R(L(4, 1), -2 + (step ? 0 : 1), 1, 1, dk); R(L(5, 1), -3 + (step ? 1 : 0), 1, 2, dk);
      R(L(4, 3), -7 - up, 3, 3, dk); R(L(4, 2), -6 - up, 2, 1, red);
      if (glare && step) R(L(5, 1), -7 - up, 1, 1, lit);
    }
    R(-4, -6, 9, 5, dk); R(-3, -5, 7, 3, red); R(-3, -5, 6, 1, lit);
    R(-2, -8, 1, 2, dk); R(2, -8, 1, 2, dk); R(-2, -8, 1, 1, '#ffffff'); R(2, -8, 1, 1, '#ffffff');
    if (glare) { R(-3, -9, 2, 1, dk); R(-1, -8, 1, 1, dk); R(2, -9, 2, 1, dk); R(1, -8, 1, 1, dk); }      // eyebrows
  }
  function drawBits(g, cx, cy) {
    for (const b of bits) {
      g.globalAlpha = b.fall || b.sway ? Math.min(1, Math.ceil((b.life - b.age) / 0.1) / 3) : Math.min(1, (b.life - b.age) / 0.3);
      g.fillStyle = b.c;
      const flat = b.sway && Math.sin(b.age * 5 + b.phase) > 0.3;            // leaves turn over as they fall
      g.fillRect(Math.round(b.x) - cx, Math.round(b.y - b.h) - cy, b.s, flat ? 1 : b.s);
    }
    g.globalAlpha = 1;
  }

  return {
    KINDS, reset, look, update, busy: () => !!act, frame, nudge, drawPlayer, things, drawBits,
    _test: { find, crabRock, state: () => ({ act, bits, nuts, crab, tries, shakes }) },
  };
})();
